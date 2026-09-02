const CACHE_NAME = 'stefane-pwa-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/logo.png',
  '/favicon.png',
  '/template_limpo.pdf'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      // Retorna do cache se existir, senão baixa da internet e salva para a próxima vez
      return cachedResponse || fetch(e.request).then((fetchResponse) => {
        return caches.open(CACHE_NAME).then((cache) => {
           if (e.request.url.startsWith('http')) {
               cache.put(e.request, fetchResponse.clone());
           }
           return fetchResponse;
        });
      });
    }).catch(() => console.log('Você está offline.'))
  );
});