const CACHE = "bookkeeping-lab-v25-exam-visual1";
const FILES = ["./daily-steps.js?v=2",
  "./",
  "./index.html",
  "./style.css?v=17",
  "./app.mjs?v=18",
  "./exam.js?v=1",
  "./calculation.js?v=1",
  "./model.mjs",
  "./material-index.mjs",
  "./advanced.mjs",
  "./advanced-ui.mjs",
  "./cloud.mjs?v=16",
  "./r2-config.mjs",
  "./r2-policy.mjs",
  "./pdf-cache.mjs",
  "./pdf-cloud.mjs",
  "./pdf-engine.mjs",
  "./vendor/pdf.min.mjs",
  "./vendor/pdf.worker.min.mjs",
  "./vendor/cmaps.json",
  "./vendor/standard_fonts.json",
  "./manifest.json",
  "./icon.png",
  "./icon512.png",
  "./icon180.png",
];
const assets = new Set(
  FILES.map((path) => new URL(path, self.registration.scope).href),
);
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(
        FILES.map((path) => new Request(path, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("bookkeeping-lab-") && k !== CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
// Only static assets. Never cache requests to Firebase or the PDF API in the service worker.
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (
    r.method !== "GET" ||
    !assets.has(r.url) ||
    r.headers.has("Authorization")
  )
    return;
  e.respondWith(
    caches.open(CACHE).then(async (c) => (await c.match(r)) || fetch(r)),
  );
});
