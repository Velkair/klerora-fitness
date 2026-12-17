// Base locale (IndexedDB) : tout reste sur l'iPhone et fonctionne hors connexion.
import { openDB, type IDBPDatabase } from 'idb';

export const COLLECTIONS = ['sessions', 'programs', 'plans', 'recipes', 'foodlog', 'dayplans', 'weights', 'chat'] as const;
export type Collection = (typeof COLLECTIONS)[number];
type Store = Collection | 'kv' | 'outbox';

let dbp: Promise<IDBPDatabase> | null = null;
function db() {
  if (!dbp) {
    dbp = openDB('klerora-fitness', 1, {
      upgrade(d) {
        for (const c of COLLECTIONS) if (!d.objectStoreNames.contains(c)) d.createObjectStore(c, { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox', { keyPath: 'key' });
      },
    });
  }
  return dbp;
}

export async function getAll<T>(s: Store): Promise<T[]> {
  return (await db()).getAll(s) as Promise<T[]>;
}
export async function getKv<T>(id: string): Promise<T | undefined> {
  const v = await (await db()).get('kv', id);
  return v?.value as T | undefined;
}
export async function setKv(id: string, value: unknown) {
  await (await db()).put('kv', { id, value });
}
export async function put(s: Store, value: unknown) {
  await (await db()).put(s, value);
}
export async function putMany(s: Store, values: unknown[]) {
  if (!values.length) return;
  const tx = (await db()).transaction(s, 'readwrite');
  await Promise.all([...values.map((v) => tx.store.put(v)), tx.done]);
}
export async function del(s: Store, id: string) {
  await (await db()).delete(s, id);
}
export async function clearAll() {
  const d = await db();
  await Promise.all([...COLLECTIONS, 'kv', 'outbox'].map((s) => d.clear(s)));
}
export async function persist() {
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch { /* non bloquant */ }
}
