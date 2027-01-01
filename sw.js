const CACHE_NAME = 'stefane-pwa-v9';
const STATIC_ASSETS = [
  '/manifest.json',
  '/logo.png',
  '/qrcode_pix.jpg',
  '/favicon.png',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/template_limpo.pdf'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ignora requisições que não sejam GET (ex.: POST /login-auth)
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Ignora rotas de login e dados dinâmicos da planilha do Google
  if (
    url.pathname === '/login-auth' ||
    url.hostname === 'docs.google.com'
  ) {
    return;
  }

  // Navegação HTML: Network-first para respeitar autenticação/sessão e atualizações
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Arquivos estáticos e CDN: Cache-first com fallback na rede
  if (url.protocol.startsWith('http')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((fetchResponse) => {
          if (fetchResponse && fetchResponse.status === 200) {
            const copy = fetchResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return fetchResponse;
        });
      })
    );
  }
});
