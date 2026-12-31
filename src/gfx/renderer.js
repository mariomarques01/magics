import * as SH from './shaders.js';
import { LIGHT_ONLY } from './fx3d.js';

const TILE = 192, COLS = 8;
const PCELL = 128;
const FLOATS = 14;

// Tiles do atlas: [shader, S, V, animado]
export const TILES = {};
{
  const els = ['fire', 'water', 'earth', 'air'];
  els.forEach((e, t) => {
    for (let v = 0; v < 3; v++) TILES[`${t}_${v}`] = [e, 0, v * 0.37, true];
    TILES[`${t}h`] = [e, 1, 0.2, true];
    TILES[`${t}v`] = [e, 2, 0.5, true];
    TILES[`${t}b`] = [e, 3, 0.7, true];
    TILES[`${t}s`] = [e, 4, 0.3, true];
    TILES[`${t}x`] = ['suprema', 0, t, true];
  });
  Object.assign(TILES, {
    seal0: ['seal', 0, 0, true], seal1: ['seal', 0, 1, true], seal2: ['seal', 0, 2, true], seal3: ['seal', 0, 3, true],
    prism: ['prism', 0, 0, true], relic: ['relic', 0, 0, true], fog: ['fog', 0, 0, true],
    lava1: ['lava', 0, 1, true], lava2: ['lava', 0, 2, true],
    rune1: ['rune', 0, 1, true], rune2: ['rune', 0, 2, true],
    ice1: ['ice', 0, 1, false], ice2: ['ice', 0, 2, false], ice3: ['ice', 0, 3, false],
    hammer: ['hammer', 0, 0, false], medal0: ['medal', 0, 0, false], medal1: ['medal', 0, 1, false], medal2: ['medal', 0, 2, false], medal3: ['medal', 0, 3, false], medal4: ['medal', 0, 4, false],
    stone1: ['stone', 0, 1, false], stone2: ['stone', 0, 2, false], stone3: ['stone', 0, 3, false],
  });
}
// pedras e gelos vizinhos não podem ser iguais: mais dois desenhos de cada (a fração só muda o relevo)
for (const k of ['ice', 'stone']) for (const n of [1, 2, 3]) { TILES[k + n + 'b'] = [k, 0, n + 0.17, false]; TILES[k + n + 'c'] = [k, 0, n + 0.34, false]; }
TILES.cell = ['cell', 0, 0, false];
const NAMES = Object.keys(TILES);
const ROWS = Math.ceil(NAMES.length / COLS);

class Batch {
  constructor(r, max) {
    const gl = (this.gl = r.gl);
    this.max = max; this.n = 0;
    this.data = new Float32Array(max * FLOATS);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    let off = 0;
    [4, 4, 4, 2].forEach((s, k) => { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, s, gl.FLOAT, false, FLOATS * 4, off * 4); gl.vertexAttribDivisor(k + 1, 1); off += s; });
    gl.bindVertexArray(null);
  }
  // cor já premultiplicada
  add(x, y, w, h, uv, r, g, b, a, rot = 0, flash = 0) {
    if (this.n >= this.max) return;
    const d = this.data; let o = this.n++ * FLOATS;
    d[o++] = x; d[o++] = y; d[o++] = w; d[o++] = h; d[o++] = uv[0]; d[o++] = uv[1]; d[o++] = uv[2]; d[o++] = uv[3];
    d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a; d[o++] = rot; d[o++] = flash;
  }
  flush() {
    if (!this.n) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * FLOATS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
    this.n = 0;
  }
}

const PLATES = Array.from({ length: 29 }, (_, w) => [new URL(`../assets/w${w}.webp`, import.meta.url).href, new URL(`../assets/w${w}d.webp`, import.meta.url).href]);
// bioma de cada cenário (4 = abertura; 5 em diante na ordem de scripts/cenarios/lugares.js) e de onde sai a fumaça, se houver: [x, y, tamanho]
const BIOME = (w) => (w < 5 ? w : w < 12 ? 0 : w < 17 ? 1 : w < 23 ? 2 : 3), SMOKE = { 3: [0.05, 0.635, 1], 23: [-0.244, 0.58, 0.9], 24: [0.326, 0.6, 0.55], 28: [0, 0.42, 0.5] }, KEEP = 5;

export class Renderer {
  // peso das etapas de init, para a barra de carregamento
  static STEPS = Object.keys(SH.TILE_FS).length + (Object.keys(SH.BEAM_FS).length + Object.keys(SH.BURST_FS).length + 1) * 1.5 + 9 + 4 + NAMES.length * 0.5;
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('WebGL2 indisponível');
    this.quality = 1; this.light = false; this.need = new Set(); this.time = 0; this.frame = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.waves = []; this.fx = []; this.forms = [0, 0, 0, 0]; this.zoom = 0; this.edge = [1, 1, 1, 0];
    this.flash = [1, 1, 1, 0]; this.dim = 0; this.chroma = 0;
    this.bg = { a: 0, b: 0, m: 0, na: 0, nb: 0, scroll: 0 }; // cenário e hora do dia, de → para
    this.memo = new Map(); this.lost = false;
  }
  // depois que o aparelho desligou a parte gráfica: esquece tudo o que morreu com ela; devolve os cenários a recarregar
  reset() {
    const w = Object.keys(this.plates ?? {}).map(Number); this.plates = []; this.scene = this.vol = this.back = this.bgT = this.b1 = this.b1t = this.b2 = this.b2t = this.bigT = this.trayTex = null;
    this.bgBig = undefined; this.bgFresh = false; this.turn = 0; this.fx = []; this.waves = []; this.need.clear(); return w;
  }

  // prepara tudo em etapas curtas; quem carrega decide quando continuar ({ n }: etapas feitas, { wait }: ms de espera)
  *init() {
    const gl = this.gl, par = gl.getExtension('KHR_parallel_shader_compile');
    // cena em ponto flutuante quando o aparelho permite (evita estourar as cores)
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.qvao = gl.createVertexArray(); gl.bindVertexArray(this.qvao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    // compila tudo de uma vez e só depois confere: o driver paraleliza
    const pend = [];
    const mk = (fs, vs = SH.QUAD_VS) => { const p = this.compile(vs, fs); pend.push(p); return p; };
    const all = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, mk(v)]));
    this.tileP = all(SH.TILE_FS); this.beamP = all(SH.BEAM_FS); this.burstP = all(SH.BURST_FS); this.boltP = mk(SH.BOLT_FS); this.noiseP = mk(SH.NOISE_FS); this.partP = mk(SH.PART_FS);
    this.bgP = mk(SH.BG_FS); this.copyP = mk(SH.COPY_FS); this.layP = mk(SH.LAYER_FS); this.brightP = mk(SH.BRIGHT_FS); this.blurP = mk(SH.BLUR_FS); this.postP = mk(SH.POST_FS);
    this.batchP = mk(SH.BATCH_FS, SH.BATCH_VS);
    yield { n: 2 };
    for (const p of pend) { if (par) for (let k = 0; k < 900 && !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR); k++) yield { wait: 16 }; this.link(p); yield { n: 1 }; }

    this.sprites = new Batch(this, 1800);
    this.partA = new Batch(this, 2600);
    this.partG = new Batch(this, 2600);
    this.atlas = this.target(TILE * COLS, TILE * ROWS);
    this.uv = {};
    const e = 1 / TILE;
    NAMES.forEach((n, i) => {
      const x = i % COLS, y = Math.floor(i / COLS);
      // v invertido: o mundo tem y para baixo e o atlas y para cima
      this.uv[n] = [(x + e) / COLS, (y + 1 - e) / ROWS, (x + 1 - e) / COLS, (y + e) / ROWS];
    });
    this.noise = this.bakeNoise();
    this.partTex = this.bakeParticles();
    this.puv = Array.from({ length: 32 }, (_, i) => { const x = i % 8, y = i >> 3, m = 0.5 / PCELL; return [(x + m) / 8, (y + m) / 4, (x + 1 - m) / 8, (y + 1 - m) / 4]; });
    this.trayTex = null; yield { n: 2 };
    for (const n of NAMES) { this.drawTile(n); yield { n: 0.5 }; }
    // cada efeito é desenhado uma vez: o primeiro uso de um desenho sempre engasga, melhor que seja aqui
    this.resize(); const t = this.target(8, 8, this.hdr), f = { x: this.W / 2, y: this.H / 2, w: this.W, h: this.H, t: 0.5, dur: 1, rot: 0, seed: 1, e0: 1, e1: 1, color: [1, 1, 1] };
    for (const [kind, P] of [['beam', this.beamP], ['burst', this.burstP], ['bolt', { 0: this.boltP }]]) for (const k in P) { gl.enable(gl.BLEND); this.to(t); this.drawFx({ ...f, kind, el: +k }, t); gl.disable(gl.BLEND); yield { n: 0.5 }; }
    this.free(t);
  }

  // placa do cenário: carrega uma vez; até lá (ou se falhar) fica uma cor lisa
  plate(w) {
    const P = (this.plates ??= []); if (P[w]) { P[w].used = this.time; return P[w]; }
    const gl = this.gl, flat = (c) => { const t = this.tex(1, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...c, 255])); return t; };
    const e = (P[w] = { c: flat([[96, 120, 130], [8, 70, 95], [150, 125, 150], [50, 22, 18], [14, 13, 38]][w === 4 ? 4 : BIOME(w)]), d: flat([204, 204, 204]), used: this.time, ok: false });
    // memória: solta os que não aparecem há mais tempo (a abertura fica)
    const old = Object.keys(P).map(Number).filter((k) => k !== w && k !== 4 && k !== this.bg.a && k !== this.bg.b && P[k].ok).sort((a, b) => P[a].used - P[b].used); while (old.length > KEEP - 3) { const k = old.shift(); gl.deleteTexture(P[k].c); gl.deleteTexture(P[k].d); delete P[k]; }
    const load = (url, k) => new Promise((ok) => { const im = new Image(); im.onerror = ok; im.onload = () => { const t = this.tex(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.deleteTexture(e[k]); e[k] = t; ok(); }; im.src = url; });
    e.ready = Promise.all([load(PLATES[w][0], 'c'), load(PLATES[w][1], 'd')]).then(() => { e.ok = true; }); return e;
  }

  // ruído 3D usado por todos os volumes (64³, ladrilhável)
  bakeNoise() {
    const gl = this.gl, N = 64, tx = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_3D, tx);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, N, N); const u = this.use(this.noiseP);
    for (let z = 0; z < N; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tx, 0, z); gl.uniform1f(u.Z, (z + 0.5) / N); this.full(u); }
    gl.deleteFramebuffer(fb); return tx;
  }
  bakeParticles() {
    const gl = this.gl, t = this.target(PCELL * 8, PCELL * 4), u = this.use(this.partP); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.bindFx(u, null);
    SHEET.forEach((k, i) => { gl.viewport((i % 8) * PCELL, (i >> 3) * PCELL, PCELL, PCELL); gl.uniform1i(u.K, k); gl.uniform1f(u.seed, 1.7 + i * 2.3); this.full(u); });
    gl.deleteFramebuffer(t.fb); return t.tex;
  }
  // texturas comuns aos efeitos: cena atrás (refração) e ruído 3D
  bindFx(u, scene) {
    const gl = this.gl;
    if (u.S !== undefined) { this.bind(scene ?? null, 1); gl.uniform1i(u.S, 1); }
    if (u.N3 !== undefined) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.noise); gl.uniform1i(u.N3, 2); }
    gl.activeTexture(gl.TEXTURE0);
  }

  compile(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    p.sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; });
    ['a', 'i0', 'i1', 'i2', 'i3'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    return p;
  }
  link(p) {
    const gl = this.gl;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.sh.map((h) => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p));
    p.u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; p.u[n] = gl.getUniformLocation(p, n); }
  }
  tex(w, h, hdr) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  target(w, h, hdr = false) {
    const gl = this.gl; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const tex = this.tex(w, h, hdr), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (hdr && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.hdr = false; this.free({ tex, fb }); return this.target(w, h); }
    return { tex, fb, w, h };
  }
  free(t) { if (t) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); } }
  texFromCanvas(c) {
    const gl = this.gl, t = this.tex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    return t;
  }
  setTray(canvas, x, y, w, h) {
    if (this.trayTex) this.gl.deleteTexture(this.trayTex);
    this.trayTex = canvas ? this.texFromCanvas(canvas) : null; this.tray = [x, y, w, h];
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.quality;
    this.W = w; this.H = h; this.dpr = dpr;
    const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
    if (this.scene?.w === cw && this.scene?.h === ch) return;
    this.canvas.width = cw; this.canvas.height = ch;
    [this.scene, this.vol, this.back, this.bgT, this.b1, this.b1t, this.b2, this.b2t].forEach((t) => this.free(t));
    this.scene = this.target(cw, ch, this.hdr);
    const soft = this.light || this.quality < 0.85 ? 3 : 2; // volumes: ainda menores em aparelho lento
    this.vol = this.target(cw / soft, ch / soft, this.hdr); this.back = this.target(cw / 2, ch / 2);
    const k = Math.min(dpr, 1300 / Math.max(w, h)) * Math.min(1, this.quality + 0.15);
    this.bgT = this.target(w * k, h * k); this.bgFresh = this.bgBig = false;
    this.b1 = this.target(cw / 4, ch / 4); this.b1t = this.target(cw / 4, ch / 4);
    this.b2 = this.target(cw / 12, ch / 12); this.b2t = this.target(cw / 12, ch / 12);
  }

  use(p) { this.gl.useProgram(p); return p.u; }
  bind(tex, unit = 0) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
  to(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height); }
  full(u) { const gl = this.gl; gl.uniform4f(u.R, -1, -1, 1, 1); gl.bindVertexArray(this.qvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  // Cada elemento é desenhado uma vez no atlas e reutilizado por todas as peças:
  // o custo da arte animada não depende da quantidade de peças em tela.
  drawTiles(all = false) {
    const gl = this.gl; gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.atlas.fb); gl.bindVertexArray(this.qvao);
    // só o que está em tela é redesenhado, um pouco por quadro
    let list = NAMES;
    if (!all) {
      const live = [...this.need].filter((n) => TILES[n][3]), k = Math.min(Math.ceil(live.length / 3), this.light || this.quality < 0.85 ? 3 : 4), at = this.turn ?? 0;
      list = Array.from({ length: k }, (_, i) => live[(at + i) % live.length]); this.turn = live.length ? (at + k) % live.length : 0; this.need.clear();
    }
    list.forEach((n) => this.drawTile(n));
  }
  drawTile(n) {
    const gl = this.gl; gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.atlas.fb); gl.bindVertexArray(this.qvao);
    const [sh, S, V] = TILES[n], i = NAMES.indexOf(n);
    const u = this.use(this.tileP[/^\d[^x]/.test(n) ? sh + this.forms[+n[0]] : sh]);
    gl.viewport((i % COLS) * TILE, Math.floor(i / COLS) * TILE, TILE, TILE);
    this.bindFx(u, null); gl.uniform4f(u.R, -1, -1, 1, 1); gl.uniform1f(u.T, this.time % 600); gl.uniform1f(u.V, V); gl.uniform1i(u.S, S);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // peças grandes e animadas da abertura: folha própria, uma parte por quadro
  drawBig() {
    const L = ['prism', '0_0', '1_0', '2_0', '3_0'], F = [0, 0, 0, 1, 1], Z = 320, gl = this.gl, first = !this.bigT;
    if (first) { this.bigT = this.target(Z * 5, Z); this.big = L.map((_, i) => [(i + 1 / Z) / 5, 1 - 1 / Z, (i + 1 - 1 / Z) / 5, 1 / Z]); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bigT.fb);
    L.forEach((n, i) => { if (!first && i !== (this.frame * 2) % 5 && i !== (this.frame * 2 + 1) % 5) return; const [sh, s, V] = TILES[n], u = this.use(this.tileP[i ? sh + F[i] : sh]); gl.viewport(i * Z, 0, Z, Z); this.bindFx(u, null); gl.uniform1f(u.T, this.time % 600); gl.uniform1f(u.V, V); gl.uniform1i(u.S, s); this.full(u); });
  }
  // desenha uma peça avulsa em tamanho grande (mapa, telas)
  still(name, size = 320, forms = this.forms) {
    const key = [name, size, /^\d[^x]/.test(name) ? forms[+name[0]] : 0].join(); if (!this.memo.has(key)) this.memo.set(key, this.shoot(name, size, forms)); return this.memo.get(key);
  }
  shoot(name, size, forms) {
    const gl = this.gl, [sh, S, V] = TILES[name], t = this.target(size, size), u = this.use(this.tileP[/^\d[^x]/.test(name) ? sh + forms[+name[0]] : sh]), px = new Uint8Array(size * size * 4);
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, size, size); this.bindFx(u, null); gl.uniform1f(u.T, 3.2); gl.uniform1f(u.V, V); gl.uniform1i(u.S, S); this.full(u);
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px); this.free(t);
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const s = ((size - 1 - y) * size + x) * 4, d = (y * size + x) * 4, a = px[s + 3]; if (a) { for (let k = 0; k < 3; k++) im.data[d + k] = Math.min(255, (px[s + k] * 255) / a); im.data[d + 3] = a; } }
    g.putImageData(im, 0, 0); return c.toDataURL();
  }
  setForms(f) { if (this.lost || f.join() === this.forms.join()) { this.forms = f; return; } this.forms = f; this.drawTiles(true); }

  // Extrai um tile como imagem para usar na interface (HTML)
  // ícone de um ladrilho; com `over`, a segunda figura vai por cima, menor
  icon(name, over) {
    const key = ['i', name, over, this.forms].join(); if (!this.memo.has(key)) this.memo.set(key, this.snap(name, over)); return this.memo.get(key);
  }
  snap(name, over) {
    const c = this.tileCanvas(name);
    if (over) c.getContext('2d').drawImage(this.tileCanvas(over), TILE * 0.14, TILE * 0.1, TILE * 0.72, TILE * 0.72);
    return c.toDataURL();
  }
  tileCanvas(name) {
    const gl = this.gl, i = NAMES.indexOf(name), px = new Uint8ClampedArray(TILE * TILE * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.atlas.fb);
    gl.readPixels((i % COLS) * TILE, Math.floor(i / COLS) * TILE, TILE, TILE, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const c = document.createElement('canvas'); c.width = c.height = TILE; const g = c.getContext('2d'), im = g.createImageData(TILE, TILE);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const s = ((TILE - 1 - y) * TILE + x) * 4, d = (y * TILE + x) * 4, a = px[s + 3];
      if (a) for (let k = 0; k < 3; k++) im.data[d + k] = (px[s + k] * 255) / a;
      im.data[d + 3] = a;
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  wave(x, y, strength = 26, speed = 620, dur = 0.7) { if (this.waves.length < 8) this.waves.push({ x, y, s: strength, v: speed, t: 0, dur }); }
  addFx(f) { if (this.fx.length < 60) this.fx.push({ t: 0, seed: Math.random() * 50, ...f }); }

  soft(f) { return f.kind !== 'bolt' && SH.SOFT[f.kind].has(f.el); }
  drawFx(f, tgt) {
    const gl = this.gl, k = f.t / f.dur; if (k < 0) return;
    const P = f.kind === 'beam' ? this.beamP[f.el] : f.kind === 'burst' ? this.burstP[f.el] : this.boltP;
    if (!P.u) this.link(P);
    const u = this.use(P); this.bindFx(u, this.back.tex);
    if (u.ir) gl.uniform2f(u.ir, 1 / tgt.w, 1 / tgt.h); if (u.U) gl.uniform1f(u.U, (Math.min(f.w, f.h) / 2) * (tgt.w / this.W)); if (u.D) gl.uniform3fv(u.D, f.color2 ?? f.color);
    gl.uniform1f(u.T, this.time % 600); gl.uniform1f(u.t, k); gl.uniform1f(u.seed, f.seed);
    if (u.E) gl.uniform2f(u.E, f.e0, f.e1 ?? 0);
    if (u.C) gl.uniform3fv(u.C, f.color);
    // vértices já girados na CPU (feixes verticais e raios em qualquer ângulo)
    const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0), hw = f.w / 2, hh = f.h / 2;
    const v = this.fxData ??= new Float32Array(16); let o = 0;
    for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const lx = (ax * 2 - 1) * hw, ly = (1 - ay * 2) * hh;
      v[o++] = (f.x + this.shakeX + lx * c - ly * s) / this.W; v[o++] = 1 - (f.y + this.shakeY + lx * s + ly * c) / this.H; v[o++] = ax; v[o++] = ay;
    }
    if (!this.fxVao) {
      this.fxVao = gl.createVertexArray(); gl.bindVertexArray(this.fxVao); this.fxBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuf); gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(this.fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v);
    gl.uniform4f(u.R, 9, 0, 0, 0); // sinaliza vértices prontos
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  render(dt, fill) {
    if (this.lost) return;
    const gl = this.gl; this.time += dt; this.frame++;
    if (this.showBig) this.drawBig(); this.drawTiles();
    // cenário (30 fps bastam)
    const big = this.bg.a === 4 && this.bg.b === 4; // abertura: sem tabuleiro para desenhar, sobra folga para um fundo mais nítido
    if (big !== this.bgBig) { const k = Math.min(this.dpr, (big ? 1900 : 1300) / Math.max(this.W, this.H)) * (big ? 1 : Math.min(1, this.quality + 0.15)); this.free(this.bgT); this.bgT = this.target(this.W * k, this.H * k); this.bgBig = big; this.bgFresh = false; }
    if (this.frame % 2 || !this.bgFresh) {
      this.to(this.bgT); const u = this.use(this.bgP); const b = this.bg;
      gl.uniform1f(u.T, this.time); gl.uniform1i(u.A, BIOME(b.a)); gl.uniform1i(u.B, BIOME(b.b)); gl.uniform3f(u.VA, ...(SMOKE[b.a] ?? [0, 0, 0])); gl.uniform3f(u.VB, ...(SMOKE[b.b] ?? [0, 0, 0])); gl.uniform1f(u.M, b.m); gl.uniform1f(u.N, b.na + (b.nb - b.na) * Math.min(1, b.m)); gl.uniform1f(u.asp, this.W / this.H); gl.uniform1f(u.scroll, b.scroll); this.bindFx(u, null);
      const A = this.plate(b.a), B = this.plate(b.b); [['PA', A.c], ['PB', B.c], ['DA', A.d], ['DB', B.d]].forEach(([n, t], i) => { this.bind(t, 3 + i); gl.uniform1i(u[n], 3 + i); }); gl.activeTexture(gl.TEXTURE0); this.full(u); this.bgFresh = true;
    }
    this.to(this.scene); this.bind(this.bgT.tex); this.full(this.use(this.copyP));

    gl.enable(gl.BLEND);
    const P = [2 / this.W, -2 / this.H, -1 + (2 * this.shakeX) / this.W, 1 - (2 * this.shakeY) / this.H];
    const batch = (b, tex, mode) => {
      if (!b.n) return;
      const u = this.use(this.batchP); gl.uniform4f(u.P, ...P); this.bind(tex);
      // o canal alfa da cena guarda "emissão", usada só pelo bloom
      if (mode === 'glow') gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE);
      else { gl.blendColor(0, 0, 0, mode === 'sprite' ? 0.1 : 0); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
      b.flush();
    };
    if (this.trayTex) { const [x, y, w, h] = this.tray; this.sprites.add(x + w / 2, y + h / 2, w, h, [0, 0, 1, 1], 1, 1, 1, 1); batch(this.sprites, this.trayTex, 'flat'); }
    const comp = () => { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.3); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE); };
    const floor = this.fx.filter((f) => f.floor); if (floor.length) { comp(); for (const f of floor) this.drawFx(f, this.scene); } // marcas no chão, sob as peças
    fill(this.sprites, this.partA, this.partG, (name) => batch(this.sprites, name === 'big' ? this.bigT.tex : this.atlas.tex, !name || name === 'big' ? 'sprite' : name));
    batch(this.sprites, this.atlas.tex, 'sprite');
    batch(this.partA, this.partTex, 'flat');
    if (this.fx.length > floor.length) {
      const soft = this.fx.filter((f) => this.soft(f)), under = (f) => f.kind === 'burst' && f.el === 6; // feixes de luz por baixo
      if (soft.length) { // volumes em meia resolução: são macios por natureza e custam 1/4
        this.to(this.vol); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const f of soft) this.drawFx(f, this.vol);
        this.to(this.scene); comp(); const u = this.use(this.layP); this.bind(this.vol.tex); gl.uniform1i(u.X, 0); this.full(u);
      }
      const crisp = this.fx.filter((f) => !f.floor && !soft.includes(f));
      if (crisp.some((f) => f.kind !== 'bolt' && !(f.kind === 'burst' && LIGHT_ONLY.has(f.el)))) { gl.disable(gl.BLEND); this.to(this.back); const u = this.use(this.copyP); this.bind(this.scene.tex); gl.uniform1i(u.X, 0); this.full(u); this.to(this.scene); }
      comp(); for (const f of crisp) if (under(f)) this.drawFx(f, this.scene);
      for (const f of crisp) if (!under(f)) this.drawFx(f, this.scene);
    }
    batch(this.partG, this.partTex, 'glow');
    gl.disable(gl.BLEND);

    // bloom
    const blur = (src, tmp, dst) => {
      let u = this.use(this.blurP); this.to(tmp); this.bind(src.tex); gl.uniform2f(u.px, 1 / src.w, 0); this.full(u);
      this.to(dst); this.bind(tmp.tex); gl.uniform2f(u.px, 0, 1 / tmp.h); this.full(u);
    };
    let u = this.use(this.brightP); this.to(this.b1); this.bind(this.scene.tex); gl.uniform2f(u.px, 1 / this.scene.w, 1 / this.scene.h); this.full(u);
    blur(this.b1, this.b1t, this.b1); blur(this.b1, this.b2t, this.b2); blur(this.b2, this.b2t, this.b2);

    // composição final
    u = this.use(this.postP); this.to(null);
    this.bind(this.scene.tex, 0); this.bind(this.b1.tex, 1); this.bind(this.b2.tex, 2); gl.uniform1i(u.X, 0); gl.uniform1i(u.B1, 1); gl.uniform1i(u.B2, 2);
    const W = this.waveData ??= new Float32Array(32); W.fill(0);
    this.waves.forEach((w, i) => { const k = 1 - w.t / w.dur; W.set([w.x * this.dpr, (this.H - w.y) * this.dpr, w.t * w.v * this.dpr, w.s * k * k * this.dpr], i * 4); });
    gl.uniform4fv(u['W[0]'], W); gl.uniform2f(u.res, this.canvas.width, this.canvas.height); gl.uniform4fv(u.F, this.flash); gl.uniform1f(u.dim, this.dim); gl.uniform4fv(u.G, this.edge); gl.uniform1f(u.zoom, 1 - this.zoom); gl.uniform1f(u.chroma, this.chroma * this.dpr);
    this.full(u); gl.activeTexture(gl.TEXTURE0);

    for (const f of this.fx) { f.t += dt; if (f.vx || f.vy) { f.x += f.vx * dt; f.y += f.vy * dt; } } this.fx = this.fx.filter((f) => f.t < f.dur);
    for (const w of this.waves) w.t += dt; this.waves = this.waves.filter((w) => w.t < w.dur);
    this.flash[3] *= Math.exp(-dt * 7); this.zoom *= Math.exp(-dt * 6); this.edge[3] *= Math.exp(-dt * 1.8); this.chroma *= Math.exp(-dt * 4);
  }
}

// Folha 8x4 de partículas em tons de cinza (coloridas por instância)
export const PT = { glow: 0, spark: 1, flame: 2, drop: 3, bubble: 4, shard: 5, shard2: 6, leaf: 7, wisp: 8, ring: 9, smoke: 10, star: 11, feather: 12, paper: 13, dot: 14, ice: 15 };
const SHEET = [0, 1, 2, 3, 4, 5, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 10, 10, 10, 2, 2, 5, 5, 5, 7, 12, 15, 15];
// variações sorteadas para que duas partículas iguais quase nunca apareçam juntas
export const VARIANTS = { 2: [2, 19, 20], 5: [5, 6, 21, 22, 23], 6: [5, 6, 21, 22, 23], 7: [7, 24], 10: [10, 16, 17, 18], 12: [12, 25], 15: [15, 26, 27] };
