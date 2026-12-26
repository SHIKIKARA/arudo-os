import { el } from "./dom";
import * as cloud from "./cloud";
import { syncNow, syncStatus } from "./sync";
import { makeBackup, restoreText } from "./settings";

export function mountAccount(root: HTMLElement) {
  if (!cloud.cloudReady) {
    root.append(el("p", { textContent: "Cloud belum diatur. Isi .env.local sesuai .env.example, lalu jalankan ulang." }));
    return;
  }
  const status = el("p", { role: "status" });
  const box = el("div");
  const act = (fn: () => Promise<unknown>) => async () => {
    status.textContent = "Memproses…";
    try { await fn(); }
    catch (e) { status.textContent = `Gagal: ${(e as { message?: string }).message ?? "periksa koneksi"}`; }
  };
  const draw = async () => {
    const email = await cloud.currentEmail();
    if (email) {
      const sync = el("p", { textContent: syncStatus });
      addEventListener("arudo:status", () => { sync.textContent = syncStatus; });
      box.replaceChildren(el("p", { textContent: `Masuk sebagai ${email}` }), sync,
        el("button", { textContent: "Sinkronkan sekarang", onclick: () => syncNow() }),
        el("button", { className: "primary", textContent: "Cadangkan ke cloud", onclick: act(async () => {
          await cloud.upload(makeBackup());
          status.textContent = "Cadangan tersimpan.";
        }) }),
        el("button", { textContent: "Pulihkan cadangan terbaru", onclick: act(async () => {
          const last = await cloud.latest();
          if (!last) { status.textContent = "Belum ada cadangan di cloud."; return; }
          status.textContent = `Cadangan dari ${new Date(last.created_at).toLocaleString("id-ID")}`;
          await restoreText(last.data);
        }) }),
        el("button", { textContent: "Keluar", onclick: act(async () => { await cloud.signOut(); status.textContent = ""; await draw(); }) }));
      return;
    }
    const mail = el("input", { type: "email", placeholder: "Email", required: true, autocomplete: "email" });
    const pass = el("input", { type: "password", placeholder: "Kata sandi", required: true, minLength: 8 });
    const login = act(async () => { await cloud.signIn(mail.value, pass.value); status.textContent = ""; await draw(); syncNow(); });
    const form = el("form", { onsubmit: e => { e.preventDefault(); login(); } }, mail, pass,
      el("button", { className: "primary", textContent: "Masuk" }));
    box.replaceChildren(form, el("button", { textContent: "Daftar", onclick: act(async () => {
      if (!form.reportValidity()) { status.textContent = ""; return; }
      await cloud.signUp(mail.value, pass.value);
      await draw();
      status.textContent = "Pendaftaran diproses. Cek email untuk konfirmasi.";
    }) }));
  };
  root.append(box, status);
  act(draw)().then(() => { if (status.textContent === "Memproses…") status.textContent = ""; });
}
