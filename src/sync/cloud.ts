// Synchronisation en ligne (Supabase, même serveur que Klerora - Projets et Klerora - Repas)
// 1) Espace Fitness personnel : tes données suivent sur iPhone, Mac… avec un code d'espace.
// 2) Liaison Klerora - Repas : lecture des recettes et du planning du foyer, envoi des jours d'entraînement.
// Principe : local d'abord, file d'attente hors ligne, curseur de réception, temps réel, « le plus récent gagne ».
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import * as db from '../data/db';

export interface Space { id: string; code: string; name?: string }
export interface Meta {
  space: Space | null;
  cursor: string | null;
  lastSync: string | null;
  repas: Space | null;
  repasCursor: string | null;
  repasSync: string | null;
  pushWorkouts: boolean;
  pushedWorkouts: string[];
}
export type Status = 'off' | 'syncing' | 'ok' | 'offline' | 'error';
export interface CloudState { meta: Meta; status: Status; error: string | null; pending: number }
export interface RemoteItem { kind: string; id: string; data: unknown; deleted: boolean; updated_at?: string }

const DEFAULT_META: Meta = { space: null, cursor: null, lastSync: null, repas: null, repasCursor: null, repasSync: null, pushWorkouts: true, pushedWorkouts: [] };
let client: SupabaseClient | null = null;
let state: CloudState = { meta: DEFAULT_META, status: 'off', error: null, pending: 0 };
const listeners = new Set<(s: CloudState) => void>();
let channel: RealtimeChannel | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let running = false, again = false;
let apply: ((items: RemoteItem[]) => Promise<void>) | null = null;
let applyRepas: ((items: RemoteItem[]) => Promise<void>) | null = null;
let outbox: Map<string, { kind: string; id: string; data: unknown; deleted: boolean; updated_at: string }> = new Map();

function set(p: Partial<CloudState>) { state = { ...state, ...p }; listeners.forEach((l) => l(state)); }
export const getState = () => state;
export function subscribe(l: (s: CloudState) => void) { listeners.add(l); l(state); return () => { listeners.delete(l); }; }

export function sb() {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'klerora-fitness-auth' }, realtime: { params: { eventsPerSecond: 5 } } });
  return client;
}
async function saveMeta(m: Partial<Meta>) { const meta = { ...state.meta, ...m }; set({ meta }); await db.setKv('cloud', meta); }
async function saveOutbox() { await db.setKv('outbox', [...outbox.values()]); set({ pending: outbox.size }); }

export function french(msg?: string): string {
  const m = (msg ?? '').toLowerCase();
  if (m.includes('invalid_code')) return 'Ce code n’existe pas. Vérifie-le (format FOYER-XXXXXX).';
  if (m.includes('household_full')) return 'Cet espace est complet.';
  if (m.includes('not_member')) return 'Accès refusé à cet espace.';
  if (m.includes('fetch') || m.includes('network') || m.includes('failed')) return 'Pas de connexion Internet.';
  return msg ? `Erreur : ${msg}` : 'Erreur inconnue.';
}

async function ensureAuth() {
  const { data } = await sb().auth.getSession();
  if (data.session?.user) return data.session.user.id;
  const res = await sb().auth.signInAnonymously();
  if (res.error || !res.data.user) throw new Error(french(res.error?.message));
  return res.data.user.id;
}

/* ---------- Démarrage ---------- */
export async function start(applyFn: (items: RemoteItem[]) => Promise<void>, applyRepasFn: (items: RemoteItem[]) => Promise<void>) {
  apply = applyFn;
  applyRepas = applyRepasFn;
  const meta = (await db.getKv<Meta>('cloud')) ?? DEFAULT_META;
  const ob = (await db.getKv<RemoteItem[]>('outbox')) ?? [];
  outbox = new Map(ob.map((x) => [`${x.kind}:${x.id}`, x as never]));
  set({ meta: { ...DEFAULT_META, ...meta }, pending: outbox.size });
  if (!meta.space && !meta.repas) return;
  window.addEventListener('online', () => schedule(200));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(200); });
  listen();
  schedule(300);
}

function listen() {
  channel?.unsubscribe();
  const { space, repas } = state.meta;
  if (!space && !repas) return;
  let ch = sb().channel('klerora-fitness');
  if (space) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: 'fitness_items', filter: `household_id=eq.${space.id}` }, () => schedule(400));
  if (repas) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: 'repas_items', filter: `household_id=eq.${repas.id}` }, () => schedule(800));
  channel = ch.subscribe();
}

export function schedule(ms = 600) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), ms);
}

/** Écriture locale → file d'attente */
export function enqueue(kind: string, id: string, data: unknown, deleted = false) {
  if (!state.meta.space) return;
  outbox.set(`${kind}:${id}`, { kind, id, data: deleted ? null : data, deleted, updated_at: new Date().toISOString() });
  void saveOutbox();
  schedule(700);
}

export async function syncNow() {
  if (running) { again = true; return; }
  if (!state.meta.space && !state.meta.repas) return;
  if (!navigator.onLine) { set({ status: 'offline' }); return; }
  running = true;
  set({ status: 'syncing', error: null });
  try {
    await ensureAuth();
    if (state.meta.space) { await push(); await pull(); }
    if (state.meta.repas) await pullRepas();
    set({ status: 'ok' });
  } catch (e) {
    set({ status: navigator.onLine ? 'error' : 'offline', error: french((e as Error).message) });
  } finally {
    running = false;
    if (again) { again = false; schedule(300); }
  }
}

async function push() {
  const sp = state.meta.space!;
  const items = [...outbox.values()];
  for (let i = 0; i < items.length; i += 200) {
    const batch = items.slice(i, i + 200);
    const { error } = await sb().rpc('push_fitness_items', { p_household: sp.id, p_items: batch });
    if (error) throw new Error(error.message);
    for (const b of batch) { const k = `${b.kind}:${b.id}`; if (outbox.get(k)?.updated_at === b.updated_at) outbox.delete(k); }
  }
  await saveOutbox();
}

async function pull() {
  const sp = state.meta.space!;
  let cursor = state.meta.cursor;
  for (let guard = 0; guard < 50; guard++) {
    let q = sb().from('fitness_items').select('kind,id,data,deleted,updated_at,server_updated_at').eq('household_id', sp.id).order('server_updated_at', { ascending: true }).limit(500);
    if (cursor) q = q.gt('server_updated_at', cursor);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    // Ne jamais écraser une modification locale encore en attente
    const incoming = (data as (RemoteItem & { server_updated_at: string })[]).filter((x) => !outbox.has(`${x.kind}:${x.id}`));
    if (incoming.length) await apply?.(incoming);
    cursor = data[data.length - 1].server_updated_at as string;
    if (data.length < 500) break;
  }
  await saveMeta({ cursor, lastSync: new Date().toISOString() });
}

async function pullRepas() {
  const rp = state.meta.repas!;
  let cursor = state.meta.repasCursor;
  const all: RemoteItem[] = [];
  for (let guard = 0; guard < 50; guard++) {
    let q = sb().from('repas_items').select('kind,id,data,deleted,server_updated_at').eq('household_id', rp.id).in('kind', ['recipes', 'ingredients', 'plan', 'ratings']).order('server_updated_at', { ascending: true }).limit(1000);
    if (cursor) q = q.gt('server_updated_at', cursor);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    all.push(...(data as RemoteItem[]));
    cursor = (data[data.length - 1] as { server_updated_at: string }).server_updated_at;
    if (data.length < 1000) break;
  }
  if (all.length) await applyRepas?.(all);
  await saveMeta({ repasCursor: cursor, repasSync: new Date().toISOString() });
}

/* ---------- Espace Fitness ---------- */
export async function createSpace(name: string, snapshot: { kind: string; id: string; data: unknown }[]) {
  await ensureAuth();
  const { data, error } = await sb().rpc('create_household', { p_name: `Fitness · ${name}`, p_display_name: name });
  if (error) throw new Error(french(error.message));
  const sp = data as Space;
  await saveMeta({ space: { id: sp.id, code: sp.code, name: `Fitness · ${name}` }, cursor: null });
  const now = new Date().toISOString();
  for (const s of snapshot) outbox.set(`${s.kind}:${s.id}`, { ...s, deleted: false, updated_at: now });
  await saveOutbox();
  listen();
  await syncNow();
  return sp.code;
}

export async function joinSpace(code: string, name: string, snapshot: { kind: string; id: string; data: unknown }[]) {
  await ensureAuth();
  const { data, error } = await sb().rpc('join_household', { p_code: code.trim().toUpperCase(), p_display_name: name });
  if (error) throw new Error(french(error.message));
  const sp = data as Space;
  await saveMeta({ space: { id: sp.id, code: sp.code, name: sp.name }, cursor: null });
  // On envoie aussi ce qui existe déjà sur cet appareil (fusion, « le plus récent gagne »)
  const old = new Date(Date.now() - 86400000 * 3650).toISOString();
  // Plans, programmes, profil et réglages viennent de l'espace ; seules les activités de cet appareil sont fusionnées
  for (const s of snapshot) if (['sessions', 'foodlog', 'weights', 'recipes', 'chat', 'dayplans'].includes(s.kind)) outbox.set(`${s.kind}:${s.id}`, { ...s, deleted: false, updated_at: old });
  await saveOutbox();
  listen();
  await syncNow();
}

export async function leaveSpace() {
  outbox.clear();
  await saveOutbox();
  await saveMeta({ space: null, cursor: null, lastSync: null });
  listen();
}

/* ---------- Klerora - Repas ---------- */
export async function linkRepas(code: string, name: string) {
  await ensureAuth();
  const { data, error } = await sb().rpc('join_household', { p_code: code.trim().toUpperCase(), p_display_name: `${name} (Fitness)` });
  if (error) throw new Error(french(error.message));
  const sp = data as Space;
  await saveMeta({ repas: { id: sp.id, code: sp.code, name: sp.name }, repasCursor: null });
  listen();
  await syncNow();
}
export async function unlinkRepas() {
  await saveMeta({ repas: null, repasCursor: null, repasSync: null, pushedWorkouts: [] });
  listen();
}
export async function setPushWorkouts(v: boolean) { await saveMeta({ pushWorkouts: v }); }

/** Envoie les jours d'entraînement des 14 prochains jours à Klerora - Repas (portions et repas adaptés là-bas aussi) */
export async function pushWorkoutsToRepas(days: { date: string; type: string; minutes: number; long: boolean }[]) {
  const rp = state.meta.repas;
  if (!rp || !state.meta.pushWorkouts || !navigator.onLine) return;
  const now = Date.now();
  const iso = new Date().toISOString();
  const who = (state.meta.space?.code ?? 'local').slice(-6).toLowerCase();
  const key = (d: string) => `fit-${who}-${d}`;
  const ids = new Set(days.map((d) => key(d.date)));
  const items = days.map((d) => ({ kind: 'workouts', id: key(d.date), data: { id: key(d.date), ...d, updatedAt: now }, deleted: false, updated_at: iso }));
  for (const old of state.meta.pushedWorkouts) if (!ids.has(old)) items.push({ kind: 'workouts', id: old, data: null as never, deleted: true, updated_at: iso });
  const sig = JSON.stringify(days);
  if (sig === localStorage.getItem('kf-pushed-sig')) return;
  try {
    await ensureAuth();
    const { error } = await sb().rpc('push_repas_items', { p_household: rp.id, p_items: items });
    if (error) throw new Error(error.message);
    localStorage.setItem('kf-pushed-sig', sig);
    await saveMeta({ pushedWorkouts: [...ids] });
  } catch { /* nouvel essai à la prochaine ouverture */ }
}
