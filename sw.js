// Offline cache. Bump CACHE when any file changes so phones pick up the new version.
const PREFIX = "medretire-my-";
const CACHE = PREFIX + "v2.100.0";
const FILES = ["./", "index.html", "engine.js", "facilities.js", "tax.js", "sim.js", "gp.js", "private.js", "manifest.json", "st-32.png", "st-180.png", "st-192.png", "st-512.png", "st-512-mask.png",
  "fonts/plex-sans-118b75.woff2", "fonts/plex-mono-db14f4.woff2", "fonts/plex-mono-ed96d0.woff2"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))));
  self.skipWaiting();
});
// Remove only MedRetire's own older caches. Other apps on the same github.io address (e.g. Induction Card) keep theirs.
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith(PREFIX) && k !== CACHE) || k === "medretire-caltest").map(k => caches.delete(k)))));
  self.clients.claim();
});
// Answer from the stored copy straight away, refresh it in the background.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  // Calendar files are made on the phone and kept here for a moment. iPhones only open them from an address like this. Never sent to the network.
  if (/\/cal\/[^/]+\.ics$/.test(url.pathname)) {
    e.respondWith(caches.open("medretire-cal").then(c => c.match(url.pathname)).then(async r => r
      ? new Response(await r.text(), {headers: {"Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="medretire.ics"'}})
      : new Response("Not found", {status: 404})));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, {ignoreSearch: true}).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => c.match("index.html"));
  })));
});
