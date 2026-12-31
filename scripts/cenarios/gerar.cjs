// node scripts/cenarios/gerar.cjs [altura] [mundos, com vírgula] [pasta] [amostras]: pinta as placas dos cenários (4 = abertura; 5 em diante = lugares.js).
// Precisa do Playwright (npx playwright) e do vite rodando na porta 5199.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [H = 1200, worlds = '0,1,2,3', out = path.join(__dirname, '../../src/assets'), SS = 2] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const files = []; // grava só no fim: mexer em src/ faz o vite recarregar as páginas
  const one = async (w) => {
    const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 1200)));
    await p.goto('http://localhost:5199/scripts/cenarios/vazio.html');
    await p.evaluate(() => Promise.all([import('/src/gfx/shaders.js'), import('/scripts/cenarios/placa.js'), import('/scripts/cenarios/altar.js'), import('/scripts/cenarios/lugares.js')])).catch(() => {}); await p.waitForTimeout(1200); // o vite pode recarregar após uma edição
    const t0 = Date.now();
    const r = await p.evaluate(async ({ w, H, SS }) => {
      const { Renderer } = await import('/src/gfx/renderer.js'), { BAKE_FS } = await import('/scripts/cenarios/placa.js'), { ALTAR_FS } = await import('/scripts/cenarios/altar.js'), SH = await import('/src/gfx/shaders.js'), HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
      const { LUGARES } = await import('/scripts/cenarios/lugares.js'); let fs; if (w > 4) { const q = LUGARES[w - 5](); fs = BAKE_FS(HEAD, q.w, q.code); for (const [a, b] of q.tail) fs = fs.replace(a, b); } else fs = w === 4 ? ALTAR_FS(HEAD) : BAKE_FS(HEAD, w);
      const r = new Renderer(document.createElement('canvas')), gl = r.gl, W = H * 2, P = r.compile(SH.QUAD_VS, fs); r.link(P); gl.disable(gl.BLEND); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); r.qvao = gl.createVertexArray(); gl.bindVertexArray(r.qvao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const T = 200, t = r.target(T, T), acc = new Float32Array(W * H * 4), px = new Uint8Array(T * T * 4), u = r.use(P); gl.disable(gl.BLEND);
      for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) for (let k = 0; k < SS * SS; k++) {
        const ox = ((k % SS) + 0.5) / SS - 0.5, oy = (Math.floor(k / SS) + 0.5) / SS - 0.5;
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, T, T); gl.uniform1f(u.asp, 2); gl.uniform4f(u.V, (2 * (x + ox)) / W - 1, (2 * (y + oy)) / H - 1, (2 * (x + ox + T)) / W - 1, (2 * (y + oy + T)) / H - 1); r.full(u); gl.readPixels(0, 0, T, T, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let j = 0; j < T && y + j < H; j++) for (let i = 0; i < T && x + i < W; i++) { const a = ((H - 1 - y - j) * W + x + i) * 4, c = (j * T + i) * 4; for (let q = 0; q < 4; q++) acc[a + q] += px[c + q] / (SS * SS); }
        await new Promise((f) => setTimeout(f));
      }
      const put = (f, w2) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let i = 0; i < acc.length; i += 4) { for (let q = 0; q < 3; q++) im.data[i + q] = acc[i + (f ? 3 : q)]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); const d = document.createElement('canvas'); d.width = w2; d.height = w2 / 2; const h = d.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(c, 0, 0, d.width, d.height); return d.toDataURL('image/webp', f ? 0.9 : 0.84); };
      return [put(false, W), put(true, Math.min(W, 1000))];
    }, { w: +w, H: +H, SS: +SS });
    r.forEach((d, i) => files.push([path.join(out, `w${w}${i ? 'd' : ''}.webp`), Buffer.from(d.split(',')[1], 'base64')]));
    console.log('mundo', w, ((Date.now() - t0) / 1000).toFixed(0) + 's', Math.round(r[0].length * 0.75 / 1024) + ' KB'); await p.close();
  };
  const list = worlds.split(','); for (let i = 0; i < list.length; i += 2) await Promise.all(list.slice(i, i + 2).map(one));
  await b.close(); for (const [f, d] of files) fs.writeFileSync(f, d);
})().catch((e) => { console.log(e.message.slice(0, 1500)); process.exit(1); });
