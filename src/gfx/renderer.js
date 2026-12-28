import * as SH from './shaders.js';

const TILE = 160, COLS = 8;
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
  });
  Object.assign(TILES, {
    prism: ['prism', 0, 0, true], relic: ['relic', 0, 0, true], fog: ['fog', 0, 0, true],
    plant: ['plant', 0, 0, true], puddle: ['puddle', 0, 0, true], ember: ['ember', 0, 0, true],
    lava1: ['lava', 0, 1, true], lava2: ['lava', 0, 2, true],
    rune1: ['rune', 0, 1, true], rune2: ['rune', 0, 2, true],
    ice1: ['ice', 0, 1, false], ice2: ['ice', 0, 2, false], ice3: ['ice', 0, 3, false],
    stone1: ['stone', 0, 1, false], stone2: ['stone', 0, 2, false], stone3: ['stone', 0, 3, false],
  });
}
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

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('WebGL2 indisponível');
    this.quality = 1; this.time = 0; this.frame = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.waves = []; this.fx = []; this.forms = [0, 0, 0, 0]; this.zoom = 0; this.edge = [1, 1, 1, 0];
    this.flash = [1, 1, 1, 0]; this.dim = 0; this.chroma = 0;
    this.bg = { a: 0, b: 0, m: 0, scroll: 0 };
    this.init();
  }

  init() {
    const gl = this.gl;
    // cena em ponto flutuante quando o aparelho permite (evita estourar as cores)
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.qvao = gl.createVertexArray(); gl.bindVertexArray(this.qvao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    // compila tudo de uma vez e só depois confere: o driver paraleliza
    const pend = [];
    const mk = (fs, vs = SH.QUAD_VS) => { const p = this.compile(vs, fs); pend.push(p); return p; };
    const all = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, mk(v)]));
    this.tileP = all(SH.TILE_FS); this.beamP = all(SH.BEAM_FS); this.burstP = all(SH.BURST_FS); this.boltP = mk(SH.BOLT_FS);
    this.bgP = mk(SH.BG_FS); this.copyP = mk(SH.COPY_FS); this.brightP = mk(SH.BRIGHT_FS); this.blurP = mk(SH.BLUR_FS); this.postP = mk(SH.POST_FS);
    this.batchP = mk(SH.BATCH_FS, SH.BATCH_VS);
    pend.forEach((p) => this.link(p));

    this.sprites = new Batch(this, 900);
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
    this.partTex = this.texFromCanvas(particleSheet());
    this.puv = Array.from({ length: 16 }, (_, i) => { const x = i % 4, y = i >> 2; return [x / 4, y / 4, (x + 1) / 4, (y + 1) / 4]; });
    this.trayTex = null;
    this.drawTiles(0, true);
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
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.quality;
    this.W = w; this.H = h; this.dpr = dpr;
    const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
    if (this.scene?.w === cw && this.scene?.h === ch) return;
    this.canvas.width = cw; this.canvas.height = ch;
    [this.scene, this.bgT, this.b1, this.b1t, this.b2, this.b2t].forEach((t) => this.free(t));
    this.scene = this.target(cw, ch, this.hdr);
    const k = Math.min(1, 860 / Math.max(w, h)) * Math.min(1, this.quality + 0.15); // cenário em baixa: barato e com ar de profundidade
    this.bgT = this.target(w * k, h * k); this.bgFresh = false;
    this.b1 = this.target(cw / 4, ch / 4); this.b1t = this.target(cw / 4, ch / 4);
    this.b2 = this.target(cw / 12, ch / 12); this.b2t = this.target(cw / 12, ch / 12);
  }

  use(p) { this.gl.useProgram(p); return p.u; }
  bind(tex, unit = 0) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
  to(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height); }
  full(u) { const gl = this.gl; gl.uniform4f(u.R, -1, -1, 1, 1); gl.bindVertexArray(this.qvao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  // Cada elemento é desenhado uma vez no atlas e reutilizado por todas as peças:
  // o custo da arte animada não depende da quantidade de peças em tela.
  drawTiles(phase, all = false) {
    const gl = this.gl; gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.atlas.fb); gl.bindVertexArray(this.qvao);
    NAMES.forEach((n, i) => {
      const [sh, S, V, anim] = TILES[n];
      if (!all && (!anim || i % 2 !== phase)) return;
      const u = this.use(this.tileP[/^\d/.test(n) ? sh + this.forms[+n[0]] : sh]);
      gl.viewport((i % COLS) * TILE, Math.floor(i / COLS) * TILE, TILE, TILE);
      gl.uniform4f(u.R, -1, -1, 1, 1); gl.uniform1f(u.T, this.time % 600); gl.uniform1f(u.V, V); gl.uniform1i(u.S, S);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  }

  setForms(f) { this.forms = f; this.drawTiles(0, true); }

  // Extrai um tile como imagem para usar na interface (HTML)
  // ícone de um ladrilho; com `over`, a segunda figura vai por cima, menor
  icon(name, over) {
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

  drawFx(f) {
    const gl = this.gl, k = f.t / f.dur; if (k < 0) return;
    const P = f.kind === 'beam' ? this.beamP[f.el] : f.kind === 'burst' ? this.burstP[f.el] : this.boltP;
    const u = this.use(P);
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
    const gl = this.gl; this.time += dt; this.frame++;
    this.drawTiles(this.frame % 2);
    // cenário (30 fps bastam)
    if (this.frame % 2 || !this.bgFresh) {
      this.to(this.bgT); const u = this.use(this.bgP); const b = this.bg;
      gl.uniform1f(u.T, this.time); gl.uniform1i(u.A, b.a); gl.uniform1i(u.B, b.b); gl.uniform1f(u.M, b.m); gl.uniform1f(u.asp, this.W / this.H); gl.uniform1f(u.scroll, b.scroll); this.full(u); this.bgFresh = true;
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
    fill(this.sprites, this.partA, this.partG, (name) => batch(this.sprites, this.atlas.tex, name || 'sprite'));
    batch(this.sprites, this.atlas.tex, 'sprite');
    batch(this.partA, this.partTex, 'flat');
    if (this.fx.length) {
      gl.blendColor(0, 0, 0, 0.3); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE);
      const under = (f) => f.kind === 'burst' && f.el === 6; // raios de luz ficam por baixo das explosões
      for (const f of this.fx) if (under(f)) this.drawFx(f);
      for (const f of this.fx) if (!under(f)) this.drawFx(f);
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

    for (const f of this.fx) f.t += dt; this.fx = this.fx.filter((f) => f.t < f.dur);
    for (const w of this.waves) w.t += dt; this.waves = this.waves.filter((w) => w.t < w.dur);
    this.flash[3] *= Math.exp(-dt * 7); this.zoom *= Math.exp(-dt * 6); this.edge[3] *= Math.exp(-dt * 1.8); this.chroma *= Math.exp(-dt * 4);
  }
}

// Folha 4x4 de partículas brancas (coloridas por instância)
export const PT = { glow: 0, spark: 1, flame: 2, drop: 3, bubble: 4, shard: 5, shard2: 6, leaf: 7, wisp: 8, ring: 9, smoke: 10, star: 11, feather: 12, paper: 13, dot: 14, ice: 15 };
function particleSheet() {
  const c = document.createElement('canvas'); c.width = c.height = PCELL * 4; const g = c.getContext('2d');
  const at = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * PCELL, (i >> 2) * PCELL, PCELL, PCELL); g.clip(); g.translate(((i % 4) + 0.5) * PCELL, ((i >> 2) + 0.5) * PCELL); g.scale(PCELL / 2, PCELL / 2); fn(); g.restore(); };
  const rad = (r, stops) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, a]) => gr.addColorStop(o, `rgba(255,255,255,${a})`)); return gr; };
  const poly = (pts, f) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = f; g.fill(); };
  const soft = (r, stops) => { g.fillStyle = rad(r, stops); g.fillRect(-1, -1, 2, 2); };
  at(0, () => soft(1, [[0, 1], [0.25, 0.55], [0.6, 0.12], [1, 0]]));
  at(1, () => { g.scale(0.16, 0.95); soft(1, [[0, 1], [0.4, 0.8], [1, 0]]); });
  at(2, () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.32 * Math.sqrt(i / 9); g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.scale(0.55, 0.55); soft(1, [[0, 0.5], [0.5, 0.25], [1, 0]]); g.restore(); } });
  at(3, () => { g.beginPath(); g.moveTo(0, -0.85); g.bezierCurveTo(0.12, -0.3, 0.5, 0, 0.5, 0.35); g.arc(0, 0.35, 0.5, 0, Math.PI); g.bezierCurveTo(-0.5, 0, -0.12, -0.3, 0, -0.85); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); g.beginPath(); g.ellipse(-0.18, 0.3, 0.1, 0.2, 0.3, 0, 7); g.fillStyle = '#fff'; g.fill(); });
  at(4, () => { g.lineWidth = 0.07; g.strokeStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(0, 0, 0.75, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); g.beginPath(); g.ellipse(-0.35, -0.35, 0.2, 0.11, -0.8, 0, 7); g.fillStyle = '#fff'; g.fill(); });
  at(5, () => { poly([[-0.6, -0.3], [0.1, -0.75], [0.7, -0.1], [0.3, 0.7], [-0.5, 0.45]], '#999'); poly([[-0.6, -0.3], [0.1, -0.75], [0.7, -0.1], [0, 0]], '#fff'); poly([[0, 0], [0.7, -0.1], [0.3, 0.7]], '#666'); });
  at(6, () => { poly([[0, -0.85], [0.4, 0.2], [0, 0.8], [-0.4, 0.1]], '#fff'); poly([[0, -0.85], [0.4, 0.2], [0, 0.8]], '#888'); });
  at(7, () => { g.beginPath(); g.moveTo(0, -0.85); g.quadraticCurveTo(0.65, -0.1, 0, 0.85); g.quadraticCurveTo(-0.65, -0.1, 0, -0.85); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0, -0.8); g.lineTo(0, 0.8); g.stroke(); });
  at(8, () => { for (let i = 0; i < 26; i++) { const a = -2.4 + i * 0.13; g.save(); g.translate(Math.cos(a) * 0.62, Math.sin(a) * 0.62); g.scale(0.02 + 0.15 * Math.sin((i / 25) * Math.PI), 0.02 + 0.15 * Math.sin((i / 25) * Math.PI)); soft(1, [[0, 0.8], [1, 0]]); g.restore(); } });
  at(9, () => { g.fillStyle = rad(1, [[0, 0], [0.7, 0], [0.86, 0.9], [0.9, 1], [1, 0]]); g.fillRect(-1, -1, 2, 2); });
  at(10, () => { for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.45 * Math.sqrt(i / 14); g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.scale(0.5, 0.5); soft(1, [[0, 0.28], [0.6, 0.14], [1, 0]]); g.restore(); } });
  at(11, () => { g.save(); g.scale(0.09, 0.95); soft(1, [[0, 1], [1, 0]]); g.restore(); g.save(); g.scale(0.95, 0.09); soft(1, [[0, 1], [1, 0]]); g.restore(); g.scale(0.4, 0.4); soft(1, [[0, 0.9], [1, 0]]); });
  at(12, () => { g.rotate(0.5); g.beginPath(); g.moveTo(0, -0.85); g.quadraticCurveTo(0.42, -0.3, 0.12, 0.6); g.lineTo(0, 0.9); g.quadraticCurveTo(-0.38, 0, 0, -0.85); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill(); });
  at(13, () => { g.fillStyle = '#fff'; g.fillRect(-0.5, -0.32, 1, 0.64); });
  at(14, () => { g.beginPath(); g.arc(0, 0, 0.5, 0, 7); g.fillStyle = '#fff'; g.fill(); });
  at(15, () => { poly([[-0.3, -0.75], [0.35, -0.5], [0.5, 0.4], [-0.1, 0.8], [-0.5, 0.1]], 'rgba(255,255,255,.75)'); poly([[-0.3, -0.75], [0.35, -0.5], [0, 0.1]], '#fff'); });
  return c;
}
