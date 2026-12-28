// Gera os ícones e telas de abertura dos aplicativos com a arte do próprio jogo.
// Com o vite na porta 5199 e o Playwright instalado:  node scripts/icones.cjs  ("--web": só os do navegador)
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), RES = path.join(ROOT, 'android/app/src/main/res'), IOS = path.join(ROOT, 'ios/App/App/Assets.xcassets');
const size = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 300, height: 300 } });
  await p.addInitScript(() => { window.requestAnimationFrame = () => 1; });
  await p.goto('http://localhost:5199/'); await p.waitForFunction('window.__magics', null, { timeout: 40000 });
  await p.evaluate(async () => {
    const r = __magics.r, img = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
    const art = { prism: await img(r.still('prism', 900)), el: [] }; for (const [e, f] of [[0, 0], [1, 0], [2, 1], [3, 0]]) art.el.push(await img(r.still(e + '_0', 700, [f, f, f, f])));
    // k: tamanho do desenho dentro do quadro; bg: com fundo
    window.__make = (w, h, k, bg, round) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), s = Math.min(w, h) * k, x = w / 2, y = h / 2; g.imageSmoothingQuality = 'high';
      if (round) { g.beginPath(); g.arc(x, y, Math.min(w, h) / 2, 0, 7); g.clip(); }
      if (bg === 'splash') { g.fillStyle = '#0b0d1c'; g.fillRect(0, 0, w, h); } else if (bg) { const q = g.createRadialGradient(x, y * 0.9, 0, x, y, Math.max(w, h) * 0.72); q.addColorStop(0, '#4a3f9a'); q.addColorStop(0.55, '#1d1c52'); q.addColorStop(1, '#0b0d1c'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
      const put = (i, cx, cy, z) => g.drawImage(i, x + (cx - z / 2) * s, y + (cy - z / 2) * s, z * s, z * s);
      put(art.el[0], -0.27, -0.25, 0.56); put(art.el[3], 0.27, -0.25, 0.56); put(art.el[2], -0.27, 0.27, 0.54); put(art.el[1], 0.27, 0.27, 0.54); put(art.prism, 0, 0, 0.5);
      return c.toDataURL('image/png').split(',')[1];
    };
  });
  const out = async (f, w, h, k, bg, round) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await p.evaluate((a) => __make(...a), [w, h, k, bg, round]), 'base64')); };
  if (!process.argv.includes('--web')) {
  for (const d of fs.readdirSync(RES)) for (const f of fs.readdirSync(path.join(RES, d)).filter((n) => n.endsWith('.png'))) {
    const file = path.join(RES, d, f), [w, h] = size(file);
    if (f === 'splash.png') await out(file, w, h, 0.42, 'splash'); else if (f.includes('foreground')) await out(file, w, h, 0.58, null); else await out(file, w, h, f.includes('round') ? 0.76 : 0.94, 'icon', f.includes('round'));
  }
  await out(path.join(IOS, 'AppIcon.appiconset/AppIcon-512@2x.png'), 1024, 1024, 0.96, 'icon');
  for (const n of ['', '-1', '-2']) await out(path.join(IOS, `Splash.imageset/splash-2732x2732${n}.png`), 1366, 1366, 0.2, 'splash');
  await out(path.join(ROOT, 'desktop/build/icon.png'), 1024, 1024, 0.96, 'icon');
  }
  await out(path.join(ROOT, 'public/icone-512.png'), 512, 512, 0.94, 'icon');
  await out(path.join(ROOT, 'public/icone-192.png'), 192, 192, 0.94, 'icon');
  await out(path.join(ROOT, 'public/icone-180.png'), 180, 180, 0.94, 'icon');
  // mascarável: o sistema recorta as bordas, então a arte fica no círculo central
  for (const n of [192, 512]) await out(path.join(ROOT, `public/icone-mascara-${n}.png`), n, n, 0.56, 'icon');
  await b.close();
})();
