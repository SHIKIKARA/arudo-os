import * as cloud from "./cloud";
import { getData, setData } from "./db";
import { merge, type Item, type Meta } from "./merge";

const KINDS = ["arudo.notes", "arudo.tasks", "arudo.shortcuts"];
const read = (k: string): Item[] => JSON.parse(getData(k) ?? "[]");
let running = false;
export let syncStatus = "Belum disinkronkan.";
const report = (text: string) => { syncStatus = text; dispatchEvent(new Event("arudo:status")); };

async function run() {
  const uid = await cloud.userId();
  if (!uid) return report("Masuk untuk menyinkronkan.");
  const owner = localStorage.getItem("sync.owner");
  if (owner && owner !== uid) return report("Sinkronisasi ditahan: data perangkat ini milik akun lain.");
  localStorage.setItem("sync.owner", uid);
  const remote = await cloud.pull();
  // Tahap gabung berjalan sinkron agar ketikan tidak tersela.
  const metaKey = `arudo.sync.${uid}`;
  const meta: Meta = JSON.parse(getData(metaKey) ?? "{}");
  let changed = false, conflicts = 0;
  for (const kind of KINDS) {
    const result = merge(read(kind), remote.filter(r => r.kind === kind), meta, () => crypto.randomUUID());
    if (result.changed) { setData(kind, JSON.stringify(result.items)); changed = true; }
    conflicts += result.conflicts;
  }
  setData(metaKey, JSON.stringify(meta));
  if (changed) dispatchEvent(new Event("arudo:synced"));

  let pending = 0;
  for (const kind of KINDS) for (const item of read(kind)) {
    const m = meta[item.id];
    if (m?.v === item.version) continue;
    if (await cloud.push(kind, item, m?.rev ?? 0)) {
      meta[item.id] = { rev: (m?.rev ?? 0) + 1, v: item.version };
      setData(metaKey, JSON.stringify(meta));
    } else pending++;
  }
  report(conflicts ? `${conflicts} konflik: versi perangkat ini disimpan sebagai salinan.`
    : pending ? `${pending} perubahan menunggu putaran berikutnya.`
    : `Tersinkron ${new Date().toLocaleTimeString("id-ID")}.`);
}

export async function syncNow() {
  if (running || !cloud.cloudReady) return;
  if (!navigator.onLine) return report("Offline. Perubahan tersimpan di perangkat.");
  running = true;
  const task = () => run().catch(() => report("Sinkronisasi gagal, akan dicoba lagi. Data lokal aman."));
  try { await (navigator.locks ? navigator.locks.request("arudo-sync", task) : task()); }
  finally { running = false; }
}

export function startSync() {
  syncNow();
  setInterval(() => { if (!document.hidden) syncNow(); }, 15000);
  addEventListener("online", syncNow);
  document.addEventListener("visibilitychange", syncNow);
}
