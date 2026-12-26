import { el } from "./dom";
import { repo, type Shortcut } from "./store";

const shortcuts = repo<Shortcut>("arudo.shortcuts");
const safe = (url: string) => {
  try { return ["http:", "https:", "mailto:"].includes(new URL(url).protocol); }
  catch { return false; }
};

export function mountShortcuts(root: HTMLElement) {
  const title = el("input", { placeholder: "Nama", required: true });
  const url = el("input", { placeholder: "https://…", type: "url", required: true });
  const list = el("ul", { className: "list" });
  const draw = () => {
    const all = shortcuts.list();
    list.replaceChildren(...(all.length ? all.map(s => el("li", { className: "task" },
      safe(s.url)
        ? el("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", textContent: s.title })
        : el("span", { textContent: s.title }),
      el("button", { textContent: "Hapus", onclick: () => { shortcuts.remove(s.id); draw(); } })))
      : [el("li", { textContent: "Belum ada pintasan. Tambahkan tautan di atas." })]));
  };
  const form = el("form", { onsubmit: e => {
    e.preventDefault();
    if (!safe(url.value)) return alert("Gunakan alamat http, https, atau mailto.");
    shortcuts.add({ title: title.value.trim() || url.value, url: url.value });
    form.reset();
    draw();
  } }, title, url, el("button", { className: "primary", textContent: "Tambah" }));
  root.append(form, list);
  addEventListener("arudo:synced", draw);
  draw();
}
