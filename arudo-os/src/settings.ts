import { el } from "./dom";
import { isAndroid, isTauri, saveTextFile, shareTextFile } from "./native";
import { freeze, save } from "./dims";
import { DATA_KEYS, dataEntries, replaceData } from "./db";

const accents: Record<string, string> = { Amber: "#d9a441", Mint: "#5fc9a8", Langit: "#6db3f2", Mawar: "#e8899a" };
const get = (k: string, fallback: string) => localStorage.getItem(`arudo.${k}`) ?? fallback;

export function applyTheme() {
  document.documentElement.dataset.theme = get("theme", "gelap");
  document.documentElement.style.setProperty("--amber", accents[get("accent", "Amber")] ?? accents.Amber);
}

function choice(label: string, key: string, options: string[]) {
  const select = el("select", { onchange: () => { localStorage.setItem(`arudo.${key}`, select.value); applyTheme(); } },
    ...options.map(o => el("option", { value: o, textContent: o })));
  select.value = get(key, options[0]);
  return el("label", { className: "task" }, label, select);
}

const keys = () => Object.keys(localStorage).filter(k => k.startsWith("arudo."));

export function makeBackup() {
  save();
  const data = Object.fromEntries([...keys().map(k => [k, localStorage.getItem(k)!]), ...dataEntries()]);
  return JSON.stringify({ app: "arudo-os", data });
}

function backup() {
  const name = `arudo-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (isAndroid) return void shareTextFile(name, makeBackup()).catch(() => alert("Cadangan tidak dibagikan."));
  if (isTauri) return void saveTextFile(name, makeBackup()).catch(() => alert("Gagal menyimpan cadangan."));
  const href = URL.createObjectURL(new Blob([makeBackup()], { type: "application/json" }));
  el("a", { href, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export async function restoreText(text: string) {
  let entries: [string, string][];
  try {
    const parsed = JSON.parse(text);
    entries = Object.entries(parsed.data) as [string, string][];
    const valid = parsed.app === "arudo-os" && entries.every(([k, v]) => {
      if (!k.startsWith("arudo.") || typeof v !== "string") return false;
      if (/\.(notes|tasks|shortcuts)$/.test(k)) return Array.isArray(JSON.parse(v));
      if (k === "arudo.dims") JSON.parse(v);
      return true;
    });
    if (!valid) throw new Error();
  } catch { return alert("Data ini bukan cadangan ARUDO OS yang valid."); }
  if (!(await confirm("Ganti semua data saat ini dengan isi cadangan?"))) return;
  try { await replaceData(entries.filter(([k]) => DATA_KEYS.includes(k))); }
  catch { return alert("Pemulihan gagal. Data lama tidak diubah."); }
  freeze();
  keys().forEach(k => localStorage.removeItem(k));
  entries.filter(([k]) => !DATA_KEYS.includes(k)).forEach(([k, v]) => localStorage.setItem(k, v));
  location.reload();
}

export function mountSettings(root: HTMLElement) {
  const file = el("input", { type: "file", accept: ".json", onchange: () => { const f = file.files?.[0]; if (f) f.text().then(restoreText); file.value = ""; } });
  root.append(
    choice("Tema", "theme", ["gelap", "terang"]),
    choice("Warna aksen", "accent", Object.keys(accents)),
    el("p", {}, el("button", { textContent: "Unduh cadangan", onclick: backup })),
    el("label", {}, "Pulihkan dari cadangan ", file));
}
