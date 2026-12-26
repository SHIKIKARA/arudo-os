export interface Base { id: string; version: number; updatedAt: string; deletedAt: string | null }
export interface Note extends Base { title: string; body: string }
export interface Task extends Base { title: string; done: boolean }

export interface Shortcut extends Base { title: string; url: string }

import { getData, setData } from "./db";

/** Repository di atas IndexedDB (lihat db.ts). */
export function repo<T extends Base>(key: string) {
  const read = (): T[] => {
    const raw = getData(key);
    if (!raw) return [];
    try { return JSON.parse(raw) as T[]; }
    catch { setData(`${key}.rusak`, raw); return []; }
  };
  const write = (items: T[]) => setData(key, JSON.stringify(items));
  const update = (id: string, patch: Partial<T>) =>
    write(read().map(i => i.id === id
      ? { ...i, ...patch, version: i.version + 1, updatedAt: new Date().toISOString() } : i));
  return {
    list: () => read().filter(i => !i.deletedAt),
    add(data: Omit<T, keyof Base>): T {
      const item = { ...data, id: crypto.randomUUID(), version: 1,
        updatedAt: new Date().toISOString(), deletedAt: null } as T;
      write([item, ...read()]);
      return item;
    },
    update,
    remove: (id: string) => update(id, { deletedAt: new Date().toISOString() } as Partial<T>),
  };
}
