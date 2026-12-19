const cacheName = "arcade-__VERSION__",
  assets = __ASSETS__;
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          assets.map(
            (path) =>
              new Request(path, { credentials: "omit", cache: "reload" }),
          ),
        ),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("arcade-") && name !== cacheName)
          await caches.delete(name);
      await clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    u.origin === location.origin &&
    !u.search &&
    !e.request.headers.has("authorization") &&
    assets.includes(u.pathname)
  ) {
    e.respondWith(
      caches
        .open(cacheName)
        .then(
          async (cache) => (await cache.match(u.pathname)) || fetch(e.request),
        ),
    );
  }
});
self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("Devlop Arcade", {
      body: "Your test notification arrived!",
      icon: "/icon-192.png",
      tag: "arcade-test",
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
});
