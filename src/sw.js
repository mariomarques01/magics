// Service worker: deixa o jogo inteiro no aparelho, para abrir sem internet.
// O vite.config.js preenche FILES ([arquivo, sha256]) e VERSION e grava em dist/sw.js.
const FILES = __FILES__, VERSION = '__VERSION__';
// O site principal e as prévias dividem a mesma origem: cada um só mexe no próprio cache.
const ROOT = new URL('./', self.location).href, PREFIX = `magics:${new URL(ROOT).pathname}:`, CACHE = PREFIX + VERSION;
const KNOWN = new Set(FILES.map(([f]) => new URL(f, ROOT).href));

// integrity: se o servidor ainda entrega arquivos da versão antiga, a instalação falha e é refeita na próxima visita
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map(async ([f, integrity]) => {
  const url = new URL(f, ROOT).href, res = await fetch(url, { integrity, cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${f}`);
  await c.put(url, res);
})))));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data === 'atualizar') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url); u.search = u.hash = ''; if (u.href === ROOT) u.pathname += 'index.html';
  if (!KNOWN.has(u.href)) return; // nuvem, prévias e o resto seguem direto para a rede
  e.respondWith(caches.open(CACHE).then((c) => c.match(u.href, { ignoreVary: true })).then((r) => r || fetch(e.request)));
});
