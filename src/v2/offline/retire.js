// Served at the former /v2/sw.js. Only retire the old app shell, never user data.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.registration.unregister(),
      caches.delete('tarkov-companion.app2.files'),
    ]),
  );
});
