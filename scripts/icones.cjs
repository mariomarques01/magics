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
    // o portal da abertura (scripts/cenarios/altar.js), pintado em alta resolução; o centro do aro é o centro do quadro
    const { ALTAR_FS } = await import('/scripts/cenarios/altar.js'), SH = await import('/src/gfx/shaders.js'), r = __magics.r, gl = r.gl, N = 2000, T = 200, SS = 2, K = 0.7;
    const P = r.compile(SH.QUAD_VS, ALTAR_FS('#version 300 es\nprecision highp float;\nprecision highp int;\n')); r.link(P); const t = r.target(T, T), px = new Uint8Array(T * T * 4), sum = new Float32Array(T * T * 4);
    const scene = document.createElement('canvas'); scene.width = scene.height = N; const G = scene.getContext('2d'), u = r.use(P), cl = (v) => ((2 * v) / N - 1) * K; gl.disable(gl.BLEND);
    for (let y = 0; y < N; y += T) for (let x = 0; x < N; x += T) {
      sum.fill(0);
      for (let k = 0; k < SS * SS; k++) {
        const ox = ((k % SS) + 0.5) / SS - 0.5, oy = (Math.floor(k / SS) + 0.5) / SS - 0.5;
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, T, T); gl.uniform1f(u.asp, 1); gl.uniform4f(u.V, cl(x + ox), cl(y + oy), cl(x + ox + T), cl(y + oy + T)); r.full(u); gl.readPixels(0, 0, T, T, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let q = 0; q < px.length; q++) sum[q] += px[q] / (SS * SS);
      }
      const im = G.createImageData(T, T); for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) { const c = (b * T + a) * 4, d = ((T - 1 - b) * T + a) * 4; for (let q = 0; q < 3; q++) im.data[d + q] = sum[c + q]; im.data[d + 3] = 255; } G.putImageData(im, x, N - T - y);
      await new Promise((ok) => setTimeout(ok));
    }
    gl.enable(gl.BLEND); const img = (v) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = v; }), prism = await img(r.still('prism', 900));
    // k: quanto do quadro o aro ocupa; mode: 'icon' (cena até a borda) ou 'splash' (o portal some no fundo escuro)
    window.__make = (w, h, k, mode, round) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), s = Math.min(w, h), x = w / 2, y = h / 2, R = (s * k) / 2, D = (R / 0.375) * K * 2; g.imageSmoothingQuality = 'high';
      if (round) { g.beginPath(); g.arc(x, y, s / 2, 0, 7); g.clip(); }
      // reduz aos poucos: de 2000 para 180 de uma vez serrilha o ouro
      let q = scene; while (q.width > D * 2) { const e = document.createElement('canvas'); e.width = e.height = q.width / 2; const m = e.getContext('2d'); m.imageSmoothingQuality = 'high'; m.drawImage(q, 0, 0, e.width, e.height); q = e; }
      g.filter = 'brightness(1.12) contrast(1.08) saturate(1.15)'; g.drawImage(q, x - D / 2, y - D / 2, D, D); g.filter = 'none';
      const fill = (a, b, l) => { const v = g.createRadialGradient(x, y, a, x, y, b); l.forEach(([p, z]) => v.addColorStop(p, z)); return v; };
      g.globalCompositeOperation = 'screen'; g.fillStyle = fill(0, R * 0.8, [[0, '#8fb4ffd0'], [0.55, '#3a55d870'], [1, '#0000']]); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
      if (mode === 'splash') { g.fillStyle = fill(R * 0.98, R * 1.22, [[0, '#0b0d1c00'], [1, '#0b0d1c']]); g.fillRect(0, 0, w, h); }
      else { g.fillStyle = fill(R, R * 1.75, [[0, '#0b0d1c00'], [1, '#0b0d1cb0']]); g.fillRect(0, 0, w, h); }
      const z = R * 1.36; g.drawImage(prism, x - z / 2, y - z / 2, z, z);
      return c.toDataURL('image/png').split(',')[1];
    };
  });
  const TO = process.env.SAIDA; // prévia: grava tudo em outra pasta
  const out = async (f, w, h, k, bg, round) => { if (TO) f = path.join(TO, path.basename(f)); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await p.evaluate((a) => __make(...a), [w, h, k, bg, round]), 'base64')); };
  if (!process.argv.includes('--web')) {
  for (const d of fs.readdirSync(RES)) for (const f of fs.readdirSync(path.join(RES, d)).filter((n) => n.endsWith('.png'))) {
    const file = path.join(RES, d, f), [w, h] = size(file);
    if (f === 'splash.png') await out(file, w, h, 0.5, 'splash'); else if (f.includes('foreground')) await out(file, w, h, 0.56, 'icon'); else await out(file, w, h, f.includes('round') ? 0.86 : 0.9, 'icon', f.includes('round'));
  }
  await out(path.join(IOS, 'AppIcon.appiconset/AppIcon-512@2x.png'), 1024, 1024, 0.9, 'icon');
  for (const n of ['', '-1', '-2']) await out(path.join(IOS, `Splash.imageset/splash-2732x2732${n}.png`), 1366, 1366, 0.24, 'splash');
  await out(path.join(ROOT, 'desktop/build/icon.png'), 1024, 1024, 0.9, 'icon');
  }
  await out(path.join(ROOT, 'public/icone-512.png'), 512, 512, 0.9, 'icon');
  await out(path.join(ROOT, 'public/icone-192.png'), 192, 192, 0.9, 'icon');
  await out(path.join(ROOT, 'public/icone-180.png'), 180, 180, 0.9, 'icon');
  // mascarável: o sistema recorta as bordas, então a arte fica no círculo central
  for (const n of [192, 512]) await out(path.join(ROOT, `public/icone-mascara-${n}.png`), n, n, 0.7, 'icon');
  await b.close();
})();
