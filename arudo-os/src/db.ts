export const DATA_KEYS = ["arudo.notes", "arudo.tasks", "arudo.shortcuts", "arudo.notes.rusak", "arudo.tasks.rusak", "arudo.shortcuts.rusak"];

const cache = new Map<string, string>();
let db: IDBDatabase;
let channel: BroadcastChannel;

const done = (tx: IDBTransaction) => new Promise<void>((ok, fail) => {
  tx.oncomplete = () => ok();
  tx.onabort = () => fail(tx.error);
});

export async function initDb() {
  db = await new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open("arudo", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
  const tx = db.transaction("kv", "readwrite");
  const store = tx.objectStore("kv");
  const moved: string[] = [];
  const keys = store.getAllKeys();
  const values = store.getAll();
  values.onsuccess = () => {
    keys.result.forEach((k, i) => cache.set(String(k), values.result[i]));
    for (const k of DATA_KEYS) {
      const old = localStorage.getItem(k);
      if (old === null || cache.has(k)) continue;
      store.put(old, k);
      cache.set(k, old);
      moved.push(k);
    }
  };
  await done(tx);
  // Hanya setelah tersimpan: salinan lama dipindah ke "lama.*" sebagai jaring pengaman.
  for (const k of moved) {
    try { localStorage.setItem(`lama.${k}`, localStorage.getItem(k)!); localStorage.removeItem(k); }
    catch { /* salinan asli dibiarkan */ }
  }
  channel = new BroadcastChannel("arudo");
  channel.onmessage = e => { for (const [k, v] of e.data) v === null ? cache.delete(k) : cache.set(k, v); dispatchEvent(new Event("arudo:synced")); };
}

export const getData = (key: string) => cache.get(key) ?? null;
export const dataEntries = () => [...cache];

export function setData(key: string, value: string) {
  const tx = db.transaction("kv", "readwrite");
  tx.objectStore("kv").put(value, key);
  cache.set(key, value);
  channel.postMessage([[key, value]]);
  done(tx).catch(() => alert("Gagal menyimpan: penyimpanan penuh atau diblokir."));
}

/** Ganti semua data dalam satu transaksi: berhasil seluruhnya atau tidak sama sekali. */
export async function replaceData(entries: [string, string][]) {
  const tx = db.transaction("kv", "readwrite");
  const store = tx.objectStore("kv");
  store.clear();
  entries.forEach(([k, v]) => store.put(v, k));
  await done(tx);
  const next = new Map(entries);
  channel.postMessage([...new Set([...cache.keys(), ...next.keys()])].map(k => [k, next.get(k) ?? null]));
  cache.clear();
  next.forEach((v, k) => cache.set(k, v));
}
