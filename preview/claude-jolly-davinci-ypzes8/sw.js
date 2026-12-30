// Service worker: deixa o jogo inteiro no aparelho, para abrir sem internet.
// O vite.config.js preenche FILES ([arquivo, sha256]) e VERSION e grava em dist/sw.js.
const FILES = [["assets/cinzel-latin-700-normal-T8u2Zdor.woff2","sha256-YsGGa5pl8AaY0LzoKGEuq4/X+z3mvo0/9DGImHPSMcE="],["assets/cinzel-latin-900-normal-BZv-1tDH.woff2","sha256-dr+TvUjzOhE2/fAUIoYNA32JMHUmHBpA4/HhJWnmCjc="],["assets/dist-BISranZd.js","sha256-FCB2MogwdU9dGp2wyGK4WgfamRsvntWXe6X2ieVoKtQ="],["assets/dm-serif-display-latin-400-normal-PZaWxF7G.woff2","sha256-40Xz2IectPxZwg4QOtoPJFTLdpGtnKTsLp2ORNI/6TY="],["assets/esm-BBcjL5JI.js","sha256-U+xayF2/a6fbQW9y+Ty7iK/jWEYEWCvnVSQJhB4tHjc="],["assets/esm-BVb-ek6y.js","sha256-usu/5a0N/ukH9s0MYFL5K0sh7J0jwipakNrmJMVL6GI="],["assets/esm-C-WmQlRh.js","sha256-6irsJVLumoL+eGSejQbXDQurD+pOJKt1tLj8JNjxxfI="],["assets/esm-CjN5V5Q-.js","sha256-6vGMNn6vnjmGxJkh74XEqqRXP+zqsMpns+6bz7wYp5w="],["assets/esm-aEtP5JMj.js","sha256-sS7xUjedw+pSLWv8XqUkTYHSQZc3Xbq/o1lJhOtX2gY="],["assets/figtree-latin-600-normal-QXK7HYAc.woff2","sha256-mhKcfbHi/qXLP+EKOj/7QhwIp1RHymkQ0VLtk0y0zIE="],["assets/figtree-latin-700-normal-BINckPnJ.woff2","sha256-Uaxu1B/FeF1F+dHiucUcxrt+UGlDXOjSts3f+SzDhrA="],["assets/index-5zLPVNF5.js","sha256-ijCb0HOlRnCBUQwCQuOCoYSrp07AXfeW4M7xPG0ysbU="],["assets/index-DNqUJ8Fr.css","sha256-6J3TVHUd0r08EXbPrjfcRc48mlrJd4sEhJoz+IpmXr0="],["assets/w0-BIRq605w.webp","sha256-2kpkwZfI2aKbyWwpURrbaidegZYr7YkS2vfl0xGmEa0="],["assets/w0d-DW6FsSvo.webp","sha256-cxWTd4Un+33C3iY9gJ2ucVnjABpvO3n+zmdM/kBU81o="],["assets/w1-BygVs3jS.webp","sha256-I4PpLrub+jFY1tE0sbOSeRPzYCS2pzQ/P6Nq1tR9hr4="],["assets/w1d-C-lWVetK.webp","sha256-LE6e6No7ViO3PaqRKUgndMTn5pCqgKiPjQL6ASKoozk="],["assets/w2-BPgw1_Oq.webp","sha256-wTWy9HHoEAANs7LcR/Ccd/I3G1+lTSjpMMPgLG42+Hc="],["assets/w2d-C3IAdDGd.webp","sha256-ChE9pJBeT5ct1d1VQHFebaTDFIv4+V40PSKCCo1sMLQ="],["assets/w3-DRaFN2HZ.webp","sha256-B56QsNGxK0VKa1y+dmtEazp1wL57P9BvxEo6ZcJg7ds="],["assets/w3d-DBnPVd-8.webp","sha256-Yfe1Cv1bYbbmq8mPLztb2PXtBJ8Nq4OTA/VWuZ95BvI="],["assets/w4-D2lyRz6y.webp","sha256-H4QpQU25ukCbVotz7LwtjwRdqC3SILlxQ069/u5nOeA="],["assets/w4d-_s80gqXW.webp","sha256-cJXqxABr1oWJD6iOF394pOjxjs6exu24RU5iAZbMgwE="],["assets/web--K9WvCDm.js","sha256-K0g3gu2nGA1RGRZT6gwEg+wGoAjPy2fk3hLB3ribPL0="],["assets/web-Bpj_j_H9.js","sha256-38aqfYjKhPhoYwEdg0GXp9l3z4MWF9MVEj01RsFE1Tw="],["assets/web-CSB6VEQV.js","sha256-4yU47TsO0q9XhFLUchwQe/C5NNdG8z0zigq9sCl4pdk="],["assets/web-DKps1HOR.js","sha256-kmwieM66ZxT5JwfSrED/socSkK0IPw6ag5Vb/4AAmjw="],["assets/web-DPoI1bIh.js","sha256-tyfv9zMnomeOYMn0Gvv2+LGTc/40zxMJ6vP7bMcok9Y="],["icone-180.png","sha256-jK2IlSY5b3P2LB9R0KyGq+wO00pR7tkJfA95Fo7K1a4="],["icone-192.png","sha256-VjNzNGf3MJku1OsVB2WSeuMeJC0Lqnq8i7BwUUjLoRU="],["icone-512.png","sha256-6aulEJpEOLWhJ+lMIOoOZEp00ktzV3arqzl6tpINZXQ="],["icone-mascara-192.png","sha256-c68VCf0V6iRF+s5H9sKIzaOzwTDqMlb0goe/oKAr/JI="],["icone-mascara-512.png","sha256-vsVWDR+v+FYq4PuNtaovBSvD/nOIahUDa4IKiWYMXL4="],["index.html","sha256-vNcf9eLCobd4ckbfGe7PHpYQJO/fbXEZSXF3rjCHmAk="],["manifest.webmanifest","sha256-gRARJsX6rJIv9nIX8sZcebiWlsCjFM0s53O9eI+2T3o="]], VERSION = '03640e36a2b8';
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
