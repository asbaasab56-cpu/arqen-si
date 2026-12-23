/* أركان — Service Worker: قشرة التطبيق والدروس تعمل دون اتصال. */
const CACHE = "arqen-v12";
const SHELL = [
  "./", "./index.html", "./offline.html", "./styles.css", "./config.js",
  "./app.js", "./voice.js", "./assets/rami.webp", "./assets/lian.webp", "./assets/rami-dark.webp", "./assets/lian-light.webp", "./assets/amsterdam.webp", "./assets/section-people.webp", "./assets/section-city-market.webp", "./assets/section-work.webp", "./assets/section-health.webp", "./manifest.webmanifest", "./content/lessons.json",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/maskable-512.png", "./icons/apple-touch-icon.png"
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("content/lessons.json")) {
    e.respondWith(fetch(request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(request, copy));
      return res;
    }).catch(() => caches.match(request)));
    return;
  }
  if (request.mode === "navigate") {
    e.respondWith(fetch(request).catch(() =>
      caches.match("./index.html").then((r) => r || caches.match("./offline.html"))));
    return;
  }
  e.respondWith(caches.match(request).then((hit) => {
    const net = fetch(request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
