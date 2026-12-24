// Test only: hands back a calendar file made on the phone, as if from a web address
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(!/\/caltest\/made\/[^/]+\.ics$/.test(u.pathname))return;
  e.respondWith(caches.open('medretire-caltest').then(c=>c.match(u.pathname)).then(async r=>r?new Response(await r.text(),{headers:{'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':'inline; filename="medretire-test.ics"'}}):new Response('Not found',{status:404})))});
