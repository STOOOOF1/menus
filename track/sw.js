/* متابعة قوائم zarraqai — service worker
   البيانات (menus.json وmenu.json كل محل) شبكة أولًا حتى لا تقدّم النسخة المخزنة،
   والصفحة نفسها شبكة أولًا مع رجوع للمخزن دون اتصال، والأصول الثابتة مخزن أولًا. */
const CACHE = 'zarraqai-track-v5';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  '../shared/fonts/tajawal.css',
  '../shared/fonts/Tajawal-Regular.woff2',
  '../shared/fonts/Tajawal-Medium.woff2',
  '../shared/fonts/Tajawal-Bold.woff2',
  '../shared/fonts/Tajawal-ExtraBold.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(CORE.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;

  const isData = url.pathname.endsWith('/menus.json') || url.pathname.endsWith('/menu.json');
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/track/') || url.pathname.endsWith('/track/index.html');

  if (isData || isPage) {
    // شبكة أولًا: بيانات وصفحة محدثة دائمًا، والمخزن بديل عند انقطاع الاتصال
    e.respondWith(
      fetch(e.request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true })
          .then(hit => hit || (isPage ? caches.match('./index.html') : Response.error())))
    );
    return;
  }

  // أصول ثابتة (خطوط، أيقونات، مانيفست): مخزن أولًا مع تحديث في الخلفية
  e.respondWith(
    caches.match(e.request).then(hit => {
      const net = fetch(e.request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
