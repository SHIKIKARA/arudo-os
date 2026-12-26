const CACHE = "arudo-v0.8";
self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const html = await (await fetch("./", { cache: "reload" })).text();
  const assets = [...html.matchAll(/(?:src|href)="(\.?\/[^"]+)"/g)].map(m => m[1]);
  await cache.addAll(["./", ...assets]);
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("arudo-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req)) ?? (await cache.match("./")) ?? Response.error();
    }
  })());
});
