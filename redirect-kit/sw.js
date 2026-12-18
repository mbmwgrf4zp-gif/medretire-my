// Replaces the old MedRetire MY service worker at /medretire-my/. Installed copies check this file, pick it up,
// clear the old caches, unregister and send every open window to Stethway.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('medretire-my-')) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate('https://mbmwgrf4zp-gif.github.io/stethway/');
})()));
