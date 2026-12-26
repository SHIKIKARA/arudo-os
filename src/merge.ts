export interface Item { id: string; version: number; deletedAt: string | null; title: string; [k: string]: unknown }
export interface Remote { id: string; kind: string; rev: number; data: Item }
export type Meta = Record<string, { rev: number; v: number }>; // rev server + versi lokal terakhir yang sinkron

const content = ({ version, updatedAt, ...rest }: Item) => JSON.stringify(Object.entries(rest).sort());

/** Gabungkan data server ke data lokal. Perubahan lokal yang bentrok disimpan sebagai salinan. */
export function merge(local: Item[], remote: Remote[], meta: Meta, newId: () => string) {
  const items = new Map(local.map(i => [i.id, i]));
  let changed = false, conflicts = 0;
  for (const r of remote) {
    const mine = items.get(r.id), m = meta[r.id];
    if (mine && m?.rev === r.rev) continue;
    if (mine && mine.version !== m?.v && !mine.deletedAt && content(mine) !== content(r.data)) {
      const id = newId();
      items.set(id, { ...mine, id, title: `${mine.title} (konflik)` });
      conflicts++;
    }
    items.set(r.id, r.data);
    meta[r.id] = { rev: r.rev, v: r.data.version };
    changed = true;
  }
  return { items: [...items.values()], changed, conflicts };
}
