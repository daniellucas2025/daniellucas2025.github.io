const CACHE_NAME = 'sua-aprovacao-v23';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
  );
  // IMPORTANTE: não chamamos skipWaiting() automaticamente aqui.
  // A nova versão aguarda o clique do aluno em "Atualizar agora"
  // para que o app salve tudo na nuvem antes de recarregar.
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        // Remove apenas caches antigos de arquivos do app (index/ícones).
        // NUNCA altera localStorage, sessão ou dados do aluno no Supabase.
        keys.filter(k => k !== CACHE_NAME && k.startsWith('sua-aprovacao-')).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Nunca faz cache do version.json (sempre checa novidades direto da rede)
  if (url.origin !== self.location.origin || url.pathname.endsWith('/version.json')) return;

  // Ignora landing.html da regra de fallback do app principal
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname === '/sua-aprovacao/') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then(m => m || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then(c => c.put(req, copy));
      return res;
    }))
  );
});
