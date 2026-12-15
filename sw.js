/* Decano · © 2026 Eduardo Alves Souza · service worker: deixa o app abrir sem internet */
const V = "decano-v1";
const BASE = ["./", "./mapa/", "./mapa/municipios.json", "./manifest.webmanifest", "./icons/icon-192.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  const fonte = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !fonte) return;
  if (r.mode === "navigate") {
    // páginas: tenta a rede e guarda; sem internet, usa a cópia guardada
    e.respondWith(fetch(r).then(x => { const c = x.clone(); caches.open(V).then(k => k.put(r, c)); return x; })
      .catch(() => caches.match(r).then(x => x || caches.match("./mapa/"))));
    return;
  }
  // arquivos: usa o guardado e atualiza em segundo plano
  e.respondWith(caches.match(r).then(hit => {
    const rede = fetch(r).then(x => { if (x && (x.ok || x.type === "opaque")) { const c = x.clone(); caches.open(V).then(k => k.put(r, c)); } return x; }).catch(() => hit);
    return hit || rede;
  }));
});
