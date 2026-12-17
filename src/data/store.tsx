// État global de l'appli : chargement local, écritures, dérivés, adaptation automatique du plan running
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BASE_RECIPES } from './recipes';
import { repasBaseRecipes, repasHouseholdRecipes, type RepasIngredient, type RepasRecipe } from '../repas/adapter';
import * as db from './db';
import type { Collection } from './db';
import type { ChatMessage, DayPlan, FoodLogEntry, Profile, Program, Recipe, Session, Settings, WeightEntry } from './types';
import { DEFAULT_SETTINGS } from './types';
import { adaptPlan, linkSessions, type FullPlan } from '../engine/running';
import { today } from '../engine/dates';

export interface State {
  ready: boolean;
  profile: Profile | null;
  settings: Settings;
  sessions: Session[];
  programs: Program[];
  plans: FullPlan[];
  recipes: Recipe[]; // recettes perso + importées (Klerora - Repas)
  foodlog: FoodLogEntry[];
  dayplans: DayPlan[];
  weights: WeightEntry[];
  chat: ChatMessage[];
  repas: RepasCache;
}

/** Données lues dans le foyer Klerora - Repas (lecture seule) */
export interface RepasCache {
  recipes: RepasRecipe[];
  ingredients: RepasIngredient[];
  plan: { id: string; date: string; slot: 'dejeuner' | 'diner'; recipeId?: string; free?: string; servings: number }[];
  ratings: { id: string; fav?: boolean; disliked?: boolean }[];
}
const EMPTY_REPAS: RepasCache = { recipes: [], ingredients: [], plan: [], ratings: [] };

type Item = { id: string };
interface Api extends State {
  allRecipes: Recipe[];
  recipeById: Record<string, Recipe>;
  activePlan?: FullPlan;
  activeProgram?: Program;
  saveProfile: (p: Profile) => Promise<void>;
  setSettings: (s: Partial<Settings>) => Promise<void>;
  upsert: <T extends Item>(c: Collection, item: T) => Promise<void>;
  upsertMany: <T extends Item>(c: Collection, items: T[]) => Promise<void>;
  remove: (c: Collection, id: string) => Promise<void>;
  toast: (text: string, kind?: 'ok' | 'info' | 'warn') => void;
  toasts: { id: number; text: string; kind: string }[];
  resetAll: () => Promise<void>;
  importAll: (data: Partial<State>) => Promise<void>;
  onWrite: (fn: ((c: Collection | 'kv', items: unknown[], deleted?: boolean) => void) | null) => void;
  applyRemote: (items: { kind: string; id: string; data: unknown; deleted: boolean }[]) => Promise<void>;
  setRepas: (r: RepasCache) => Promise<void>;
  snapshot: () => { kind: string; id: string; data: unknown }[];
}

const Ctx = createContext<Api | null>(null);
const EMPTY: State = { ready: false, profile: null, settings: DEFAULT_SETTINGS, sessions: [], programs: [], plans: [], recipes: [], foodlog: [], dayplans: [], weights: [], chat: [], repas: EMPTY_REPAS };
const REPAS_BASE = repasBaseRecipes();

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(EMPTY);
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: string }[]>([]);
  const hook = useRef<((c: Collection | 'kv', items: unknown[], deleted?: boolean) => void) | null>(null);
  const stateRef = useRef(s);
  stateRef.current = s;

  useEffect(() => {
    (async () => {
      await db.persist();
      const [repas, profile, settings, sessions, programs, plans, recipes, foodlog, dayplans, weights, chat] = await Promise.all([
        db.getKv<RepasCache>('repas'),
        db.getKv<Profile>('profile'),
        db.getKv<Settings>('settings'),
        db.getAll<Session>('sessions'),
        db.getAll<Program>('programs'),
        db.getAll<FullPlan>('plans'),
        db.getAll<Recipe>('recipes'),
        db.getAll<FoodLogEntry>('foodlog'),
        db.getAll<DayPlan>('dayplans'),
        db.getAll<WeightEntry>('weights'),
        db.getAll<ChatMessage>('chat'),
      ]);
      setS({
        ready: true,
        profile: profile ?? null,
        settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}) },
        sessions: sessions.sort((a, b) => b.date.localeCompare(a.date)),
        programs,
        plans,
        recipes,
        foodlog,
        dayplans,
        weights: weights.sort((a, b) => a.date.localeCompare(b.date)),
        chat: chat.sort((a, b) => a.date.localeCompare(b.date)),
        repas: { ...EMPTY_REPAS, ...(repas ?? {}) },
      });
    })();
  }, []);

  const toast = useCallback((text: string, kind: 'ok' | 'info' | 'warn' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'info' ? 6500 : 3200);
  }, []);

  const sortC = (c: Collection, arr: Item[]) => {
    if (c === 'sessions') return [...arr].sort((a, b) => (b as Session).date.localeCompare((a as Session).date));
    if (c === 'weights') return [...arr].sort((a, b) => (a as WeightEntry).date.localeCompare((b as WeightEntry).date));
    if (c === 'chat') return [...arr].sort((a, b) => (a as ChatMessage).date.localeCompare((b as ChatMessage).date));
    return arr;
  };

  const upsertMany = useCallback(async <T extends Item>(c: Collection, items: T[]) => {
    if (!items.length) return;
    await db.putMany(c, items);
    setS((prev) => {
      const list = [...(prev[c] as unknown as Item[])];
      for (const it of items) {
        const i = list.findIndex((x) => x.id === it.id);
        if (i >= 0) list[i] = it;
        else list.push(it);
      }
      return { ...prev, [c]: sortC(c, list) };
    });
    hook.current?.(c, items);
  }, []);
  const upsert = useCallback(<T extends Item>(c: Collection, item: T) => upsertMany(c, [item]), [upsertMany]);

  const remove = useCallback(async (c: Collection, id: string) => {
    await db.del(c, id);
    setS((prev) => ({ ...prev, [c]: (prev[c] as unknown as Item[]).filter((x) => x.id !== id) }));
    hook.current?.(c, [{ id }], true);
  }, []);

  const saveProfile = useCallback(async (p: Profile) => {
    await db.setKv('profile', p);
    setS((prev) => ({ ...prev, profile: p }));
    hook.current?.('kv', [{ id: 'profile', value: p }]);
  }, []);
  const setSettings = useCallback(async (patch: Partial<Settings>) => {
    const next = { ...stateRef.current.settings, ...patch };
    await db.setKv('settings', next);
    setS((prev) => ({ ...prev, settings: next }));
    hook.current?.('kv', [{ id: 'settings', value: { ...next, coachApiKey: '' } }]);
  }, []);

  // Adaptation automatique du plan running quand de nouvelles séances arrivent
  const lastSessions = useRef(0);
  useEffect(() => {
    if (!s.ready) return;
    const plan = s.plans.find((p) => p.active);
    if (!plan || lastSessions.current === s.sessions.length) return;
    lastSessions.current = s.sessions.length;
    const linked = linkSessions(plan, s.sessions);
    const { plan: adapted, messages } = adaptPlan(linked, s.sessions, today());
    const changed = JSON.stringify(adapted.weeks.map((w) => w.runs.map((r) => [r.doneSessionId, r.distanceKm, r.pace.min]))) !== JSON.stringify(plan.weeks.map((w) => w.runs.map((r) => [r.doneSessionId, r.distanceKm, r.pace.min])));
    if (changed || messages.length) {
      upsert('plans', adapted);
      if (messages.length) toast(`Plan ajusté : ${messages[0]}`, 'info');
    }
  }, [s.ready, s.sessions, s.plans, upsert, toast]);

  const allRecipes = useMemo(() => {
    const { add, hidden } = repasHouseholdRecipes(s.repas.recipes, s.repas.ingredients);
    const disliked = new Set(s.repas.ratings.filter((r) => r.disliked).map((r) => `repas:${r.id}`));
    const repasFav = new Set(s.repas.ratings.filter((r) => r.fav).map((r) => `repas:${r.id}`));
    const repas = [...REPAS_BASE.filter((r) => !hidden.has(r.id) && !add.some((a) => a.id === r.id)), ...add].filter((r) => !disliked.has(r.id)).map((r) => (repasFav.has(r.id) ? { ...r, favorite: true } : r));
    const custom = s.recipes;
    const ids = new Set(custom.map((r) => r.id));
    return [...BASE_RECIPES.filter((r) => !ids.has(r.id)), ...repas.filter((r) => !ids.has(r.id)), ...custom];
  }, [s.recipes, s.repas]);
  const recipeById = useMemo(() => Object.fromEntries(allRecipes.map((r) => [r.id, r])), [allRecipes]);
  const favorites = useMemo(() => new Set(s.settings.favorites ?? []), [s.settings]);

  const api: Api = {
    ...s,
    allRecipes: allRecipes.map((r) => (favorites.has(r.id) ? { ...r, favorite: true } : r)),
    recipeById,
    activePlan: s.plans.filter((p) => p.active).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0],
    activeProgram: s.programs.find((p) => p.active && !p.custom) ?? s.programs.find((p) => p.active),
    saveProfile,
    setSettings,
    upsert,
    upsertMany,
    remove,
    toast,
    toasts,
    resetAll: async () => {
      await db.clearAll();
      setS({ ...EMPTY, ready: true });
    },
    importAll: async (data) => {
      for (const c of db.COLLECTIONS) {
        const arr = (data[c] as unknown as Item[] | undefined) ?? [];
        if (arr.length) await db.putMany(c, arr);
      }
      if (data.profile) await db.setKv('profile', data.profile);
      if (data.settings) await db.setKv('settings', data.settings);
      location.reload();
    },
    onWrite: (fn) => {
      hook.current = fn;
    },
    applyRemote: async (items) => {
      const groups: Record<string, typeof items> = {};
      for (const it of items) (groups[it.kind] ??= []).push(it);
      const patch: Partial<State> = {};
      for (const [kind, list] of Object.entries(groups)) {
        if (kind === 'kv') {
          for (const it of list) {
            if (it.deleted || !it.data) continue;
            if (it.id === 'profile') { await db.setKv('profile', it.data); patch.profile = it.data as Profile; }
            if (it.id === 'settings') {
              const next = { ...stateRef.current.settings, ...(it.data as Settings), coachApiKey: stateRef.current.settings.coachApiKey };
              await db.setKv('settings', next);
              patch.settings = next;
            }
          }
          continue;
        }
        const c = kind as Collection;
        if (!db.COLLECTIONS.includes(c)) continue;
        const live = list.filter((x) => !x.deleted && x.data) as { id: string; data: Item }[];
        const dead = list.filter((x) => x.deleted).map((x) => x.id);
        await db.putMany(c, live.map((x) => x.data));
        for (const id of dead) await db.del(c, id);
        const base = [...((patch[c] as unknown as Item[] | undefined) ?? (stateRef.current[c] as unknown as Item[]))];
        const map = new Map(base.map((x) => [x.id, x]));
        for (const x of live) map.set(x.data.id, x.data);
        for (const id of dead) map.delete(id);
        (patch as Record<string, unknown>)[c] = sortC(c, [...map.values()]);
      }
      setS((prev) => ({ ...prev, ...patch }));
    },
    setRepas: async (r) => {
      await db.setKv('repas', r);
      setS((prev) => ({ ...prev, repas: r }));
    },
    snapshot: () => {
      const cur = stateRef.current;
      const out: { kind: string; id: string; data: unknown }[] = [];
      if (cur.profile) out.push({ kind: 'kv', id: 'profile', data: cur.profile });
      out.push({ kind: 'kv', id: 'settings', data: { ...cur.settings, coachApiKey: '' } });
      for (const c of db.COLLECTIONS) for (const it of cur[c] as unknown as Item[]) out.push({ kind: c, id: it.id, data: it });
      return out;
    },
  };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('StoreProvider manquant');
  return c;
}
