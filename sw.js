// Emotio – service worker: rende l'app installabile e la apre anche senza rete.
// Pagina e codice vengono presi aggiornati dalla rete quando possibile; avatar e librerie dalla cache (sono grandi e cambiano di rado).
// Le chiamate allo script Google (altro dominio) non passano mai da qui.
const CACHE = "emotio-v1.0.1";
const BASE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "js/config.js", "js/backend-google.js", "js/dati.js", "js/corpo3d.js", "js/app.js", "vendor/three.min.js",
  "avatar/avatar.js", "avatar/uomo-corpo.jpg", "avatar/uomo-capelli.png", "avatar/donna-corpo.jpg", "avatar/donna-capelli.png"];
const PESANTI = /\/(vendor|avatar)\//;
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (PESANTI.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; })));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then(m => m || caches.match("index.html"))));
});
