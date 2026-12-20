/* متابعة قوائم zarraqai — انتقلت الصفحة إلى النسخة السحابية على Netlify.
   هذا الـservice worker يلغي نفسه ويمسح كاش النسخة القديمة،
   فلا يقدّم التطبيق المثبّت الصفحة القديمة من المخزن. */
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('zarraqai-track')).map(k => caches.delete(k)));
    await self.clients.claim();
    const clients = await self.clients.matchAll({ type: 'window' });
    await Promise.all(clients.map(c => c.navigate('https://zarraqai-track.netlify.app/').catch(() => {})));
    await self.registration.unregister();
  })());
});
