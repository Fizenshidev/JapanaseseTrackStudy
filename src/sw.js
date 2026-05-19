const CACHE_NAME = "kanji-kotoba-cache-v1";
const ASSETS = [
  "/",
  "/index.html",
  "/src/styles/styles.css",
  "/src/app.js",
  "/src/utils/db.js",
  "/src/utils/helpers.js",
  "/src/manifest.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cacheResponse) => {
      return cacheResponse || fetch(event.request);
    })
  );
});
