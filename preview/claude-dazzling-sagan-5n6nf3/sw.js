// Service worker: deixa o jogo inteiro no aparelho, para abrir sem internet.
// O vite.config.js preenche FILES ([arquivo, sha256]) e VERSION e grava em dist/sw.js.
const FILES = [["assets/cinzel-latin-700-normal-T8u2Zdor.woff2","sha256-YsGGa5pl8AaY0LzoKGEuq4/X+z3mvo0/9DGImHPSMcE="],["assets/cinzel-latin-900-normal-BZv-1tDH.woff2","sha256-dr+TvUjzOhE2/fAUIoYNA32JMHUmHBpA4/HhJWnmCjc="],["assets/dist-BISranZd.js","sha256-FCB2MogwdU9dGp2wyGK4WgfamRsvntWXe6X2ieVoKtQ="],["assets/dm-serif-display-latin-400-normal-PZaWxF7G.woff2","sha256-40Xz2IectPxZwg4QOtoPJFTLdpGtnKTsLp2ORNI/6TY="],["assets/esm-CvA2fB0d.js","sha256-k7hR8SGTG4/2JuyFYHl+RKi+Will76u4/cH0mZr1WX8="],["assets/esm-DsHsaFYP.js","sha256-QdrLZKX+LZMjYVkoDFGoo9uahuHUVCHe+7VGU1B9/CQ="],["assets/esm-NpzuPU2v.js","sha256-VNVGyOKv2vD7TvROZEMoFA+V2RF8RlgTpwkLuMI0OAM="],["assets/esm-gunDWCYf.js","sha256-teaZN8ULi2P9K/dINY7P9F1mL7RR3ZES4GoJxaf+AAc="],["assets/esm-svx-m819.js","sha256-moLXWc0e78MnIqRhp5d03AAWP3L9k0tVeXN4dsaUVP8="],["assets/figtree-latin-600-normal-QXK7HYAc.woff2","sha256-mhKcfbHi/qXLP+EKOj/7QhwIp1RHymkQ0VLtk0y0zIE="],["assets/figtree-latin-700-normal-BINckPnJ.woff2","sha256-Uaxu1B/FeF1F+dHiucUcxrt+UGlDXOjSts3f+SzDhrA="],["assets/index-Blk-xJIo.css","sha256-UITCYlQjLMPxQO2M/qrNmi7s6SOojL7sAJqDC4lbM2A="],["assets/index-Dhh6064Q.js","sha256-+CyLR9goV47oFlKCrR/EojtqmIu+sBRs1VL1cRb9Uuo="],["assets/w0-BIRq605w.webp","sha256-2kpkwZfI2aKbyWwpURrbaidegZYr7YkS2vfl0xGmEa0="],["assets/w0d-DW6FsSvo.webp","sha256-cxWTd4Un+33C3iY9gJ2ucVnjABpvO3n+zmdM/kBU81o="],["assets/w1-BygVs3jS.webp","sha256-I4PpLrub+jFY1tE0sbOSeRPzYCS2pzQ/P6Nq1tR9hr4="],["assets/w1d-C-lWVetK.webp","sha256-LE6e6No7ViO3PaqRKUgndMTn5pCqgKiPjQL6ASKoozk="],["assets/w2-BPgw1_Oq.webp","sha256-wTWy9HHoEAANs7LcR/Ccd/I3G1+lTSjpMMPgLG42+Hc="],["assets/w2d-C3IAdDGd.webp","sha256-ChE9pJBeT5ct1d1VQHFebaTDFIv4+V40PSKCCo1sMLQ="],["assets/w3-DRaFN2HZ.webp","sha256-B56QsNGxK0VKa1y+dmtEazp1wL57P9BvxEo6ZcJg7ds="],["assets/w3d-DBnPVd-8.webp","sha256-Yfe1Cv1bYbbmq8mPLztb2PXtBJ8Nq4OTA/VWuZ95BvI="],["assets/web--K9WvCDm.js","sha256-K0g3gu2nGA1RGRZT6gwEg+wGoAjPy2fk3hLB3ribPL0="],["assets/web-Bpj_j_H9.js","sha256-38aqfYjKhPhoYwEdg0GXp9l3z4MWF9MVEj01RsFE1Tw="],["assets/web-CA2vO2C2.js","sha256-clBXV35+hJBiMGEf+Jw6Hz+Zh1bD623QGcFVdU9OmQo="],["assets/web-CSB6VEQV.js","sha256-4yU47TsO0q9XhFLUchwQe/C5NNdG8z0zigq9sCl4pdk="],["assets/web-DKps1HOR.js","sha256-kmwieM66ZxT5JwfSrED/socSkK0IPw6ag5Vb/4AAmjw="],["icone-180.png","sha256-YI26GgI3WKJ5bdIm4Medk50PQwNuEuaDhZnk96jQ0Vo="],["icone-192.png","sha256-zr0HZK/4bDj5rlJgBzN97Yg8uocQORN4dSTFxw6923U="],["icone-512.png","sha256-DUQG9um9I2CGM0WZLysGCeDKOuxQY1ui9AvIrJ30U9g="],["icone-mascara-192.png","sha256-BmqB01rNqoqK1Gt503f2u4G6kAjRq9O3Cec10tj14xA="],["icone-mascara-512.png","sha256-aFh0YtU6huWZszjGkGLevIe4E+kJvX7uZcFV5EMOPZg="],["index.html","sha256-bFd15DlnfAdMR7CeQVnwkIId2G32pa+uK5Gq7vY4RJA="],["manifest.webmanifest","sha256-ri8azFU+zw1OLVp9caCEiCrcVeTBLU+6GlM2fUCCFQI="]], VERSION = '1497d04c14c0';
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
