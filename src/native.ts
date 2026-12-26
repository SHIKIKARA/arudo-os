import { Capacitor } from "@capacitor/core";

export const isTauri = "__TAURI_INTERNALS__" in window;

/** Tautan luar dibuka di browser bawaan Windows. */
export function setupNative() {
  if (!isTauri) return;
  addEventListener("click", e => {
    const a = (e.target as Element).closest("a");
    if (!a?.href || a.hasAttribute("download")) return;
    e.preventDefault();
    import("@tauri-apps/plugin-opener").then(m => m.openUrl(a.href)).catch(() => alert("Tautan tidak bisa dibuka."));
  });
}

export async function saveTextFile(name: string, text: string) {
  const { save } = await import("@tauri-apps/plugin-dialog");
  const path = await save({ defaultPath: name, filters: [{ name: "JSON", extensions: ["json"] }] });
  if (path) await (await import("@tauri-apps/plugin-fs")).writeTextFile(path, text);
}

export const isAndroid = Capacitor.isNativePlatform();

/** Android: tulis ke cache lalu buka lembar "Bagikan" agar bisa disimpan ke Drive atau Files. */
export async function shareTextFile(name: string, text: string) {
  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  const { Share } = await import("@capacitor/share");
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: name, files: [uri] });
}
