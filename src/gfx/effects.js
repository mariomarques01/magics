// Partículas e composição dos efeitos especiais de cada elemento.
import { PT, VARIANTS } from './renderer.js';

const R = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const COLORS = [[1, 0.42, 0.1], [0.2, 0.65, 1], [0.45, 0.88, 0.28], [0.84, 0.78, 1], [1, 0.9, 0.6], [1, 0.8, 0.3]];
const PAL = [
  [[1, 0.9, 0.5], [1, 0.55, 0.1], [1, 0.25, 0.05]],
  [[0.75, 0.96, 1], [0.25, 0.7, 1], [0.05, 0.4, 1]],
  [[0.6, 0.42, 0.26], [0.45, 0.3, 0.2], [0.4, 0.85, 0.25]],
  [[1, 1, 1], [0.85, 0.8, 1], [0.66, 0.58, 1]],
  [[1, 0.42, 0.1], [0.2, 0.65, 1], [0.45, 0.88, 0.28], [0.84, 0.78, 1]],
];
// gemas (Rubi e Esmeralda): luz e estilhaços da própria cor, sem fogo, fumaça nem terra
const GEM = { 0: 2, 2: 1 }, GEM_C = { 0: [1, 0.05, 0.13], 2: [0.03, 0.8, 0.34] };
const GEM_P = { 0: [[1, 0.1, 0.2], [0.75, 0.02, 0.12], [1, 0.45, 0.5]], 2: [[0.08, 0.85, 0.4], [0.02, 0.55, 0.26], [0.5, 1, 0.7]] };
// materiais: brasa, aço, madeira e ametista
const MAT_C = [[1, 0.42, 0.08], [0.5, 0.76, 1], [0.62, 0.9, 0.3], [0.6, 0.3, 1]], MAT_SIG = [40, 41, 42, 17], MAT_BEAM = [0, 6, 7, 5];
const MAX = 2400;

export class Effects {
  constructor(r) { this.r = r; this.p = []; this.density = 1; this.shakeAmt = 0; this.amb = 0; this.forms = [0, 0, 0, 0]; this.mat = []; this.comets = []; this.lights = []; this.frags = []; this.shade = 0; this.queue = []; this.kx = this.ky = this.st = 0; this.eventT = 5; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; }

  emit(o) {
    if (this.p.length >= MAX) return;
    this.p.push({ x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1.5, t: 0, life: 0.6, s0: 10, s1: 0, rot: 0, vr: 0, k: PT.glow, c: [1, 1, 1], c1: null, a: 1, glow: false, swirl: 0, align: false, delay: 0, fadeIn: 0, ...o });
    const q = this.p[this.p.length - 1], v = VARIANTS[q.k]; q.img = v ? pick(v) : q.k;
  }
  // agenda no relógio dos efeitos (não no real): câmera lenta e aparelho lento não desencontram os tempos de um golpe
  later(fn, ms) { this.queue.push({ t: ms / 1000, fn }); }
  // clarão que ilumina as peças em volta
  // troca de tela ou de partida: nada da anterior continua no ar, nem o que ainda ia sair
  clear() {
    this.p = []; this.comets = []; this.lights = []; this.frags = []; this.queue = []; this.shade = this.shakeAmt = this.kx = this.ky = 0;
    const r = this.r; r.fx = []; r.waves = []; r.zoom = r.chroma = 0; r.flash = [1, 1, 1, 0]; r.edge = [1, 1, 1, 0];
  }
  light(x, y, c, r, a = 1, life = 0.45) { if (this.lights.length < 24) this.lights.push({ x, y, c, r, a, t: 0, life }); }
  // luz recebida num ponto do tabuleiro (r, g, b); com `shade` o resto escurece e o golpe se destaca
  lit(x, y) {
    let r = 1 - this.shade, g = r, b = r;
    for (const l of this.lights) { const d = ((x - l.x) ** 2 + (y - l.y) ** 2) / (l.r * l.r); if (d > 1) continue; const k = (1 - d) ** 2 * l.a * 0.5 * (1 - l.t / l.life); r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; }
    const w = 1.45 / Math.max(1.45, r, g, b); return [r * w, g * w, b * w];
  }
  // luz que cai no chão do tabuleiro, só o que os clarões somam
  spill(x, y) {
    let r = 0, g = 0, b = 0;
    for (const l of this.lights) { const d = ((x - l.x) ** 2 + (y - l.y) ** 2) / (l.r * l.r); if (d > 1) continue; const k = (1 - d) ** 2 * l.a * 0.16 * (1 - l.t / l.life); r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; }
    const w = 0.2 / Math.max(0.2, r, g, b); return [r * w, g * w, b * w];
  }
  dim(a) { this.shade = Math.max(this.shade, this.calm ? a * 0.4 : a); }
  // a peça se parte em cacos com a própria textura; (vx, vy) é o empurrão do golpe
  shatter(uv, x, y, s, n, vx = 0, vy = 0) {
    n = Math.max(2, Math.round(n * this.density)); if (this.frags.length > 420) return;
    const W = uv[2] - uv[0], H = uv[3] - uv[1], cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), w = 1 / cols, h = 1 / rows;
    for (let i = 0; i < n; i++) {
      const u = ((i % cols) + 0.5) * w * 0.72 + 0.14, v = (Math.floor(i / cols) + 0.5) * h * 0.72 + 0.14, z = 0.27 * R(0.75, 1.25), ax = u - 0.5, ay = v - 0.5;
      this.frags.push({ uv: [uv[0] + W * (u - z), uv[1] + H * (v - z), uv[0] + W * (u + z), uv[1] + H * (v + z)], x: x + ax * s * 1.3, y: y + ay * s * 1.3, vx: ax * R(7, 13) * s + vx * R(0.6, 1.2) + R(-1, 1) * s, vy: ay * R(6, 11) * s + vy * R(0.6, 1.2) - R(1.5, 5) * s, s: s * z * 2.6, rot: 0, vr: R(-11, 11), id: 2 + Math.floor(R(0, 60)), t: 0, life: R(0.65, 1.1), g: 24 * s });
    }
  }
  drawFrags(S) { for (const f of this.frags) { const k = f.t / f.life, a = Math.min(1, (1 - k) * 3), s = f.s * (1 + 0.35 * Math.sin(k * 3.1)), L = this.lit(f.x, f.y); S.add(f.x, f.y, s, s, f.uv, a * L[0], a * L[1], a * L[2], a, f.rot, f.id); } }
  many(n, fn) { n = Math.max(1, Math.round(n * this.density)); for (let i = 0; i < n; i++) this.emit(fn(i, n)); }
  shake(a) { if (!this.calm) this.shakeAmt = Math.min(22, Math.max(this.shakeAmt, a)); }
  // empurrão da câmera numa direção, que volta como mola
  kick(dx, dy) { if (!this.calm) { this.kx += dx; this.ky += dy; } }
  flash(c, a) { this.r.flash = [...c, this.calm ? a * 0.3 : a]; }
  ring(x, y, c, s0, s1, life = 0.45, a = 0.9) { this.emit({ x, y, k: PT.ring, c, s0, s1, life, a, glow: true, drag: 0 }); }
  glow(x, y, c, s, life = 0.35, a = 0.9) { this.emit({ x, y, c, s0: s, s1: s * 1.3, life, a, glow: true, drag: 0 }); }

  gem(el) { return GEM[el] !== undefined && this.forms[el] === GEM[el]; }
  get hues() { if (this.hf !== this.forms) { this.hf = this.forms; this.hc = COLORS.map((c, e) => (this.mat[e] ? MAT_C[e] : this.gem(e) ? GEM_C[e] : c)); } return this.hc; }
  pal(el) { return this.gem(el) ? GEM_P[el] : PAL[el]; }
  // figura grande de cada elemento ou material
  sig(el) { return this.mat[el] ? MAT_SIG[el] : 10 + el * 3 + this.forms[el]; }
  glint(el, x, y, w, { h = w, dur = 0.75, vx = 0, vy = 0 } = {}) { if (this.r.fx.length < 20) this.r.addFx({ kind: 'burst', el: 22, x, y, w, h, dur, e0: 0, color: this.hues[el], vx, vy }); }
  // lascas lapidadas e centelhas saindo de um ponto
  chips(el, x, y, s, n, v = 1) {
    this.many(n, () => { const a = R(0, 6.28), k = R(2, 6.5) * v * s; return { x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k - 2 * v * s, g: 13 * s, drag: 0.9, k: PT.ice, c: pick(GEM_P[el]), s0: R(0.12, 0.34) * s, s1: 0.05 * s, life: R(0.5, 0.95), rot: R(0, 6), vr: R(-11, 11) }; });
    this.many(n * 0.7, () => { const a = R(0, 6.28), k = R(1, 5) * v * s; return { x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k, drag: 2.6, k: PT.star, c: [1, 1, 1], c1: GEM_C[el], s0: R(0.14, 0.4) * s, s1: 0, life: R(0.35, 0.8), glow: true, vr: R(-3, 3), a: 0.9 }; });
  }

  hush = -1; // durante uma fusão, só as figuras dela aparecem
  crowded() { return this.r.fx.length > 9; } // muitas explosões juntas: poupa os adornos
  // animação própria da forma atual do elemento (nunca se repete entre formas)
  // blast: false = a energia termina sugada pela peça criada; true = explode e se desfaz
  signature(el, x, y, size, dur = 1, blast = false) { if (el < 4 && !this.crowded()) this.r.addFx({ kind: 'burst', el: this.sig(el), x, y, w: size, h: size, dur, e0: blast ? 1 : 0, color: this.hues[el] }); }
  // volume que se expande: calor > 0 é bola de fogo; 0 é poeira, névoa ou vapor
  cloud(x, y, w, c, { h = w, dur = 1, heat = 0, dens = 0.8, delay = 0 } = {}) {
    if (this.r.fx.length > 16) return; // muita coisa ao mesmo tempo: as partículas dão conta
    const go = () => this.r.addFx({ kind: 'burst', el: 5, x, y, w, h, rot: 0, dur: dur * R(0.9, 1.1), e0: heat, e1: dens, color: c });
    if (delay) this.later(go, delay * 1000); else go();
  }
  gust(x, y, w, dur = 0.7) { if (this.r.fx.length < 16) this.r.addFx({ kind: 'burst', el: 3, x, y, w, h: w, dur, e0: 0, color: this.hues[3] }); }
  // matéria de cada elemento no ar: fogo, borrifo, poeira ou rajada
  matter(el, x, y, w, o = {}) {
    if (this.gem(el)) return this.glint(el, x, y, w * 1.15, { h: (o.h ?? w) * 1.15, dur: Math.max(o.dur ?? 0.75, 0.75) });
    if (this.mat[el] && el > 0) { if (el === 3) return this.glint(el, x, y, w * 1.1, { h: (o.h ?? w) * 1.1, dur: Math.max(o.dur ?? 0.75, 0.75) }); const q = Math.max(w, o.h ?? w) * 0.95; if (this.r.fx.length < 9 && this.r.fx.filter((f) => f.kind === 'burst' && f.el >= 40).length < 3) this.r.addFx({ kind: 'burst', el: this.sig(el), x, y, w: q, h: q, dur: Math.max(o.dur ?? 0.9, 0.9), e0: 1, color: this.hues[el] }); return; }
    if (el === 0) this.cloud(x, y, w, [0.3, 0.27, 0.26], { heat: 1, dens: 1, dur: 0.75, ...o });
    else if (el === 1) this.cloud(x, y, w, [0.86, 0.95, 1], { dens: 0.42, dur: 0.75, ...o });
    else if (el === 2) this.cloud(x, y, w, [0.6, 0.47, 0.34], { dens: 0.75, dur: 1, ...o });
    else this.gust(x, y, w, o.dur ?? 0.7);
  }
  // combinação de 3: a matéria irrompe ao longo do alinhamento
  match(el, x, y, s, h, v, chain) {
    if (el > 3) return; const z = !this.mat[el] ? 1 : el === 2 ? 0.74 : el === 1 ? 0.8 : 1, L = (4.4 + Math.min(chain, 4) * 0.3) * z, S = 2.7 * z, // tora e chapas são encorpadas: menores, para não cobrir as vizinhas
      c = this.hues[el], across = h || !v, rot = across ? 0 : Math.PI / 2, calm = this.crowded();
    if (!calm) { this.mark(el, x, y, 3.3 * s, 1); if (this.mat[el] && (el === 1 || el === 2)) this.later(() => this.craft(el, x, y, (el === 1 ? 5.4 : 4) * s, h && v, rot), el === 1 ? 70 : 170); else this.lance(x, y, c, 5 * s, 1.3 * s, rot, 0.4); }
    this.matter(el, x, y - (el === 0 ? 0.15 : 0) * s, (h ? L : S) * s, { h: (v ? L : S) * s, dur: el === 2 ? 0.85 : 0.68 });
    this.r.wave(x, y, el === 0 ? 5 : 3.5, 460, 0.4); this.light(x, y, c, 3.4 * s, 0.95, 0.42);
    this.shock(x, y, c, (3.4 + Math.min(chain, 5) * 0.7) * z * s, 0.42 + Math.min(chain, 5) * 0.03); if (chain > 0) this.linger(el, x, y, s, 1.4, 3 + chain * 2);
    // segundo tempo: do meio para as pontas, cada casa da trinca solta a figura do elemento
    if (el === 3 && !this.mat[3] && this.forms[3] === 1) this.later(() => this.bolt(x - (across ? 1.6 : 0) * s, y - (across ? 0 : 1.6) * s, x + (across ? 1.6 : 0) * s, y + (across ? 0 : 1.6) * s, s * 1.3, [0.8, 0.7, 1]), 130);
    for (const k of [0, -1, 1]) this.later(() => this.trio(el, x + (across ? k * s : 0), y + (across ? 0 : k * s), s, across, k), 60 + Math.abs(k) * 80);
  }
  trio(el, x, y, s, across, k) {
    const z = 1.6 * s; // maior que as lascas do estouro, para a figura ser lida de longe
    // a figura do elemento em miniatura; aparelho lento ou tela cheia: só a do meio
    if ((k === 0 || this.density > 0.7) && this.r.fx.length < 14 && !(this.mat[el] && (el === 1 || el === 2))) this.r.addFx({ kind: 'burst', el: this.sig(el), x, y: y - 0.12 * s, w: (k ? 2 : 2.5) * s, h: (k ? 2 : 2.5) * s, dur: 0.72, e0: 1, color: this.hues[el] });
    const up = (v0, v1, side = 1.2) => ({ x: x + R(-0.3, 0.3) * s, y: y + R(-0.1, 0.25) * s, vx: (R(-side, side) + (across ? k * 1.2 : 0)) * s, vy: -R(v0, v1) * s, rot: R(0, 6), vr: R(-9, 9) });
    if (this.mat[el] && el === 1) this.many(9, (i) => { const d = i % 2 ? 1 : -1, v = R(5, 11) * s, q = R(-2.5, 2.5) * s; return { x, y, vx: across ? q : d * v, vy: across ? d * v : q, g: 13 * s, drag: 1.1, k: PT.spark, align: true, c: [1, 0.97, 0.82], c1: [1, 0.42, 0.06], s0: R(0.3, 0.62) * z, s1: 0.06 * z, life: R(0.35, 0.7), glow: true }; }); // leque de faíscas dos dois lados do corte
    else if (this.mat[el] && el === 2) { this.many(4, () => ({ ...up(3, 7, 3), k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.75, 1, 0.35], [1, 0.75, 0.25]]), s0: R(0.2, 0.36) * z, s1: 0.14 * z, g: 4 * s, drag: 1.4, swirl: R(-3, 3), life: R(0.8, 1.4) })); this.many(5, () => ({ ...up(3, 8, 3), k: PT.shard2, c: pick([[1, 0.8, 0.48], [0.85, 0.56, 0.27]]), s0: R(0.14, 0.34) * z, s1: 0.05 * z, g: 17 * s, life: R(0.45, 0.8) })); this.many(1, () => ({ x, y, vy: -0.5 * s, k: PT.smoke, c: [0.93, 0.74, 0.48], s0: 0.5 * s, s1: 1.4 * z, life: 0.7, a: 0.35, rot: R(0, 6) })); }
    else if (this.gem(el) || this.mat[3] && el === 3) this.many(5, (i) => ({ ...up(2, 6, 2.4), k: i % 2 ? PT.star : PT.ice, glow: i % 2 === 1, c: i % 2 ? [1, 1, 1] : this.hues[el], c1: this.hues[el], s0: R(0.16, 0.38) * z, s1: 0.04 * z, g: 9 * s, life: R(0.4, 0.8) })); // lascas lapidadas
    else if (el === 0) { this.many(7, () => ({ ...up(3, 6.5, 0.5), drag: 1.6, k: PT.flame, c: [1, 0.8, 0.3], c1: [0.9, 0.12, 0], s0: R(0.5, 0.85) * z, s1: 0.12 * z, life: R(0.3, 0.55), glow: true, a: 0.4 })); this.many(3, () => ({ ...up(4, 9, 2), drag: 1.4, k: PT.dot, c: [1, 0.88, 0.45], c1: [1, 0.2, 0], s0: R(0.06, 0.12) * z, s1: 0, life: R(0.5, 1), glow: true, swirl: R(-3, 3) })); } // uma labareda por casa
    else if (el === 1 && this.forms[1] === 1) { this.many(5, () => ({ ...up(3, 7, 2), k: PT.ice, c: pick([[0.7, 0.92, 1], [1, 1, 1]]), s0: R(0.16, 0.38) * z, s1: 0.05 * z, g: 14 * s, life: R(0.4, 0.8) })); this.many(4, () => ({ ...up(0.5, 2.5), k: PT.dot, c: [0.93, 0.98, 1], s0: R(0.05, 0.12) * z, s1: 0.02 * z, g: 1.5 * s, drag: 1.5, swirl: R(-2, 2), life: R(0.8, 1.4) })); } // lascas e neve
    else if (el === 1) { this.many(12, (i, n) => { const a = -2.6 + (2.06 * (i + 0.5)) / n, v = R(4.5, 7) * s; return { x: x + Math.cos(a) * 0.2 * s, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 17 * s, drag: 0.4, k: PT.drop, align: true, c: pick(PAL[1]), s0: R(0.14, 0.3) * z, s1: 0.05 * z, life: R(0.45, 0.7) }; }); this.ring(x, y, [0.6, 0.88, 1], 0.4 * s, 1.7 * s, 0.4, 0.4); } // coroa de respingo
    else if (el === 2) { this.many(4, () => ({ ...up(4, 8, 2), k: pick([PT.shard, PT.shard2]), c: pick(PAL[2]), s0: R(0.16, 0.36) * z, s1: 0.08 * z, g: 20 * s, life: R(0.5, 0.8) })); this.many(3, () => ({ ...up(2, 5, 2.4), k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.8, 1, 0.35]]), s0: R(0.18, 0.34) * z, s1: 0.12 * z, g: 3 * s, drag: 1.5, swirl: R(-3, 3), life: R(0.8, 1.3) })); } // o chão salta
    else this.many(8, (i) => { const a = i * 0.785 + k; return { x: x + Math.cos(a) * 0.45 * s, y: y + Math.sin(a) * 0.45 * s, vx: -Math.sin(a) * 4.5 * s, vy: Math.cos(a) * 4.5 * s, drag: 1, swirl: 7, k: i % 4 ? PT.spark : PT.feather, align: i % 4 > 0, c: pick(PAL[3]), s0: R(0.3, 0.6) * z, s1: 0.15 * z, life: R(0.4, 0.75), glow: i % 4 > 0, a: 0.6 }; }); // redemoinho em cada casa
  }
  // ofício do material: o aço corta (cruzado ou reto, no ângulo `rot`); a madeira brota em galhos e folhas sobre os anéis do tronco
  craft(el, x, y, w, cross = 0, rot = R(-0.5, 0.5)) {
    if (!this.mat[el] || el < 1 || el > 2 || this.r.fx.length > 24) return; const fx = (o) => this.r.addFx({ kind: 'burst', x, y, w, h: w, color: this.hues[el], e0: 0, rot, ...o });
    if (el === 2) return fx({ el: 44, dur: 1.15, rot: 0 });
    fx({ el: 43, dur: 0.62 }); if (cross) this.later(() => fx({ el: 43, dur: 0.62, rot: rot + 1.57 }), 90);
  }
  // frente de choque, marca no chão e lança de luz: o peso de cada golpe
  shock(x, y, c, w, dur = 0.6) { // dois golpes no mesmo ponto e instante somam um anel só
    if (this.r.fx.length < 34 && !this.r.fx.some((f) => f.el === 7 && f.kind === 'burst' && f.t < 0.12 && Math.hypot(f.x - x, f.y - y) < w * 0.2)) this.r.addFx({ kind: 'burst', el: 7, x, y, w, h: w, dur, e0: 0, color: c }); }
  mark(el, x, y, w, dur = 1.5) { if (this.r.fx.length < 30) this.r.addFx({ kind: 'burst', el: 8, floor: true, x, y, w, h: w, dur, e0: this.gem(el) ? 2 : Math.min(el, 4), color: this.hues[Math.min(el, 4)] }); }
  lance(x, y, c, w, h, rot, dur = 0.5) { this.r.addFx({ kind: 'burst', el: 9, x, y, w, h, rot, dur, e0: w / h, color: c }); }
  // o que fica no ar depois do estouro: brasas, bolhas, folhas ou plumas, sem pressa
  linger(el, x, y, s, r, n = 14) {
    this.many(n, () => { const a = R(0, 6.28), d = Math.sqrt(Math.random()) * r * s, b = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, delay: R(0.12, 0.45), fadeIn: 0.15, drag: 0.6, swirl: R(-1.8, 1.8), life: R(1, 1.9), rot: R(0, 6), vr: R(-2.5, 2.5) };
      if (this.mat[el] && el === 1) return { ...b, vx: R(-0.6, 0.6) * s, vy: R(-0.6, 0.8) * s, g: 1.5 * s, k: PT.dot, c: [1, 0.9, 0.6], c1: [1, 0.3, 0.05], s0: R(0.05, 0.12) * s, s1: 0, glow: true };
      if (this.gem(el) || (this.mat[el] && el === 3)) return { ...b, vx: R(-0.4, 0.4) * s, vy: R(-0.7, 0.3) * s, k: PT.star, c: [1, 1, 1], c1: this.hues[el], s0: R(0.14, 0.34) * s, s1: 0, glow: true };
      if (el === 0) return { ...b, vx: R(-0.5, 0.5) * s, vy: R(-2.2, -0.7) * s, k: PT.dot, c: [1, 0.85, 0.45], c1: [1, 0.15, 0], s0: R(0.05, 0.13) * s, s1: 0, glow: true };
      if (el === 1) return { ...b, vx: R(-0.4, 0.4) * s, vy: R(-1.8, -0.6) * s, k: PT.bubble, c: [0.8, 0.97, 1], s0: R(0.08, 0.24) * s, s1: R(0.14, 0.3) * s, a: 0.8 };
      if (el === 2) return { ...b, vx: R(-0.8, 0.8) * s, vy: R(-0.6, 0.3) * s, g: 0.8 * s, k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.8, 1, 0.35], [0.95, 0.8, 0.3]]), s0: R(0.16, 0.32) * s, s1: 0.12 * s };
      if (el === 3) return { ...b, vx: R(-1, 1) * s, vy: R(-0.6, 0.3) * s, g: 0.4 * s, k: Math.random() < 0.5 ? PT.feather : PT.star, c: pick([[1, 1, 1], [0.8, 0.72, 1]]), s0: R(0.16, 0.34) * s, s1: 0.12 * s };
      return { ...b, vx: R(-0.8, 0.8) * s, vy: R(-1.2, 0.2) * s, k: PT.star, c: pick(PAL[4]), s0: R(0.2, 0.45) * s, s1: 0, glow: true };
    });
  }
  // desenha uma vez, fora da tela, os efeitos da fase: evita engasgo na primeira explosão
  warm() {
    const f = { x: -200, y: -200, w: 2, h: 2, dur: 0.05, rot: 0, e0: 1, e1: 1, color: [1, 1, 1] };
    for (let e = 0; e < 4; e++) { this.r.addFx({ ...f, kind: 'burst', el: this.sig(e) }); this.r.addFx({ ...f, kind: 'beam', el: this.mat[e] ? MAT_BEAM[e] : e }); }
    for (const el of [3, 5, 10, 11, 13, 19, 20, 23]) this.r.addFx({ ...f, kind: 'burst', el }); // fusões
    for (const e of [1, 2]) if (this.mat[e]) this.r.addFx({ ...f, kind: 'burst', el: 42 + e });
    for (const el of [7, 8, 9]) this.r.addFx({ ...f, kind: 'burst', el });
    if (this.gem(0) || this.gem(2)) { this.r.addFx({ ...f, kind: 'beam', el: 5 }); this.r.addFx({ ...f, kind: 'burst', el: 22 }); }
    this.r.addFx({ ...f, kind: 'beam', el: 4 }); this.r.addFx({ ...f, kind: 'burst', el: 4 }); this.r.addFx({ ...f, kind: 'bolt' });
  }
  // energia correndo pelas peças combinadas
  streak(el, x, y, dx, dy, s, n = 1) {
    const c = this.hues[el]; this.many(9 * n, (i) => { const d = i % 2 ? 1 : -1, v = R(5, 11) * s * d; return { x: x + dx * R(-0.6, 0.6) * s + dy * R(-0.22, 0.22) * s, y: y + dy * R(-0.6, 0.6) * s + dx * R(-0.22, 0.22) * s, vx: dx * v, vy: dy * v, drag: 5, k: PT.spark, align: true, c: [1, 1, 1], c1: c, s0: R(0.45, 0.85) * s, s1: 0.1 * s, life: R(0.25, 0.45), glow: true, a: 0.9 }; });
  }
  // matéria que a peça larga ao se mover (dx, dy: para onde ela vai); miúda, para não cobrir as vizinhas
  trail(el, x, y, s, dx = 0, dy = 0, a = 1) {
    if (el > 3) return; const c = this.hues[el], b = { x: x - dx * 0.3 * s + R(-0.2, 0.2) * s, y: y - dy * 0.3 * s + R(-0.2, 0.2) * s, vx: (-dx * R(0.5, 2) + R(-0.5, 0.5)) * s, vy: (-dy * R(0.5, 2) + R(-0.5, 0.5)) * s, a, rot: R(0, 6), vr: R(-6, 6) };
    if (this.gem(el) || (this.mat[el] && el === 3)) this.emit({ ...b, k: PT.star, c: [1, 1, 1], c1: c, s0: R(0.14, 0.28) * s, life: R(0.3, 0.55), glow: true });
    else if (this.mat[el] && el === 1) this.emit({ ...b, vx: b.vx * 2, vy: b.vy * 2 - s, g: 9 * s, k: PT.spark, align: true, c: [1, 0.95, 0.75], c1: [1, 0.45, 0.1], s0: R(0.18, 0.36) * s, life: R(0.2, 0.38), glow: true });
    else if (el === 0) this.emit({ ...b, vy: b.vy - R(0.8, 2) * s, swirl: R(-3, 3), k: PT.dot, c: [1, 0.85, 0.4], c1: [1, 0.2, 0], s0: R(0.07, 0.15) * s, life: R(0.3, 0.6), glow: true });
    else if (el === 1) this.emit({ ...b, vy: b.vy - s, g: 11 * s, k: PT.drop, align: true, c: pick(PAL[1]), s0: R(0.1, 0.2) * s, s1: 0.05 * s, life: R(0.3, 0.5) });
    else if (el === 2) this.emit(this.forms[2] === 2 || (this.mat[2] && Math.random() < 0.6) ? { ...b, g: 2 * s, swirl: R(-3, 3), k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.75, 1, 0.35]]), s0: R(0.14, 0.24) * s, s1: 0.1 * s, life: R(0.5, 0.9) } : { ...b, g: 13 * s, k: pick([PT.shard, PT.shard2]), c: this.mat[2] ? pick([[1, 0.78, 0.45], [0.85, 0.56, 0.27]]) : pick([[0.62, 0.46, 0.33], [0.8, 0.62, 0.45]]), s0: R(0.08, 0.17) * s, s1: 0.05 * s, life: R(0.3, 0.55) });
    else this.emit({ ...b, swirl: R(-4, 4), k: PT.smoke, c: [0.9, 0.92, 1], s0: 0.18 * s, s1: R(0.34, 0.5) * s, a: 0.3 * a, life: R(0.25, 0.42) });
  }
  // de vez em quando a peça parada dá sinal de vida: faísca, gota, folha, sopro, raiozinho, brilho
  breath(el, x, y, s) {
    if (el > 3) return; const b = { x: x + R(-0.26, 0.26) * s, fadeIn: 0.12, rot: R(0, 6) }, star = (dx, dy) => this.emit({ x: x + dx * s, y: y + dy * s, k: PT.star, c: [1, 1, 1], c1: this.hues[el], s0: 0.12 * s, s1: 0.42 * s, life: 0.45, fadeIn: 0.15, glow: true, vr: 2, a: 0.9 });
    if (this.gem(el) || (this.mat[el] && (el === 1 || el === 3))) star(R(-0.24, 0.24), R(-0.28, 0.05));
    else if (el === 0) this.many(2, () => ({ ...b, x: x + R(-0.2, 0.2) * s, y: y - R(0.1, 0.3) * s, vx: R(-0.3, 0.3) * s, vy: R(-1.1, -0.6) * s, drag: 0.4, swirl: R(-3, 3), k: PT.dot, c: [1, 0.8, 0.35], c1: [1, 0.2, 0], s0: R(0.06, 0.1) * s, life: R(0.6, 1), glow: true }));
    else if (el === 1 && this.forms[1] === 0) this.emit({ ...b, y: y + 0.3 * s, vy: 0.2 * s, g: 3 * s, k: PT.drop, align: true, c: [0.75, 0.93, 1], s0: 0.13 * s, s1: 0.07 * s, life: 0.5 });
    else if (el === 1) star(R(-0.24, 0.24), R(-0.26, 0.1));
    else if (el === 2) this.emit(this.mat[2] || this.forms[2] === 2 ? { ...b, y, vx: R(-0.4, 0.4) * s, vy: -0.3 * s, g: 0.9 * s, swirl: R(-2, 2), vr: R(-3, 3), k: PT.leaf, c: [0.6, 0.95, 0.3], s0: 0.15 * s, s1: 0.12 * s, life: 1.1 } : { ...b, y: y + 0.3 * s, vx: R(-0.4, 0.4) * s, g: 5 * s, k: PT.shard, c: [0.66, 0.5, 0.36], s0: 0.1 * s, s1: 0.06 * s, life: 0.45 });
    else if (this.forms[3] === 1) this.many(2, () => ({ x: x + R(-0.12, 0.12) * s, y: y + 0.18 * s, vx: R(-0.6, 0.6) * s, vy: R(1, 2.2) * s, k: PT.spark, align: true, c: [1, 1, 1], c1: [0.7, 0.55, 1], s0: 0.3 * s, life: 0.16, glow: true }));
    else this.emit({ ...b, x: x - 0.3 * s, y: y + R(-0.25, 0.1) * s, vx: 1.6 * s, swirl: -5, drag: 0.8, k: PT.spark, align: true, c: [1, 1, 1], s0: 0.32 * s, s1: 0.1 * s, life: 0.5, glow: true, a: 0.4 });
  }
  // cada elemento se prepara do seu jeito, um instante antes do impacto
  gather(el, x, y, s) {
    if (this.mat[el] && el === 1) this.many(16, (i, n) => { const a = (i / n) * 6.28, d = R(1.4, 2.4) * s, l = R(0.18, 0.3), m = i % 3 === 0; return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: (-Math.cos(a) * d) / l, vy: (-Math.sin(a) * d) / l, drag: 0, k: m ? PT.shard : PT.spark, align: !m, glow: !m, c: m ? [0.7, 0.8, 0.95] : [1, 0.95, 0.75], c1: m ? null : [1, 0.5, 0.1], s0: R(0.2, 0.42) * s, s1: 0.08 * s, life: l, rot: R(0, 6), vr: R(-9, 9) }; }); // limalha puxada pelo ímã
    else if (this.gem(el) || (this.mat[el] && el === 3)) this.many(16, (i, n) => { const a = (i / n) * 6.28, d = R(1.4, 2.4) * s, l = R(0.2, 0.32); return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: (-Math.cos(a) * d) / l, vy: (-Math.sin(a) * d) / l, drag: 0, k: i % 2 ? PT.star : PT.ice, glow: i % 2 === 1, c: pick(GEM_P[el] ?? [[0.72, 0.45, 1], [0.95, 0.85, 1]]), s0: R(0.16, 0.34) * s, s1: 0.08 * s, life: l, rot: R(0, 6), vr: R(-9, 9) }; }); // lascas convergem
    else if (el === 0) this.many(14, () => ({ x: x + R(-1.5, 1.5) * s, y: y + R(0.6, 1.8) * s, vx: R(-1, 1) * s, vy: R(-9, -5) * s, drag: 0.5, swirl: R(-4, 4), k: PT.dot, c: [1, 0.85, 0.4], c1: [1, 0.25, 0], s0: R(0.08, 0.18) * s, s1: 0, life: R(0.22, 0.4), glow: true })); // brasas subindo
    else if (el === 1) this.many(14, () => { const dx = R(-2, 2) * s, dy = R(-2.4, -0.8) * s, l = R(0.18, 0.28); return { x: x + dx, y: y + dy, vx: -dx / l, vy: -dy / l, drag: 0, k: PT.drop, align: true, c: pick(PAL[1]), s0: R(0.18, 0.34) * s, s1: 0.1 * s, life: l }; }); // chuva para dentro
    else if (el === 2) this.many(12, () => ({ x: x + R(-1.6, 1.6) * s, y: y + R(0.3, 1) * s, vx: R(-0.8, 0.8) * s, vy: R(-5, -2) * s, g: 9 * s, k: pick([PT.shard, PT.shard2]), c: pick([[0.8, 0.62, 0.45], [0.62, 0.46, 0.33]]), s0: R(0.12, 0.3) * s, s1: 0.1 * s, life: R(0.3, 0.5), rot: R(0, 6), vr: R(-14, 14) })); // o chão treme e levanta
    else this.many(12, () => { const d = Math.random() < 0.5 ? -1 : 1; return { x: x - d * R(1.5, 3) * s, y: y + R(-0.9, 0.9) * s, vx: d * R(10, 16) * s, vy: 0, drag: 1, swirl: R(-2, 2), k: PT.spark, align: true, c: [1, 1, 1], s0: R(0.5, 1.1) * s, s1: 0.2 * s, life: R(0.2, 0.32), glow: true, a: 0.5 }; }); // correntes de lado
  }
  rays(x, y, c, size, dur = 0.7) { if (this.crowded()) return; this.r.addFx({ kind: 'burst', el: 6, x, y, w: size, h: size, dur, e0: 0, color: c }); }
  punch(z) { if (!this.calm) this.r.zoom = Math.max(this.r.zoom, z); }
  aura(c, a) { if (a > this.r.edge[3]) this.r.edge = [...c, a]; }

  // energia que voa da peça até o objetivo no painel
  comet(x0, y0, x1, y1, c, done, delay = 0) {
    if (this.comets.length > 26) { done?.(); return; }
    const bend = R(-0.35, 0.35) * Math.hypot(x1 - x0, y1 - y0);
    this.comets.push({ x0, y0, x1, y1, mx: (x0 + x1) / 2 + bend, my: Math.max(y0, y1) * 0.6 + Math.min(y0, y1) * 0.4 + R(0, 50), c, done, t: -delay, dur: R(0.5, 0.68) });
  }

  // centelhas constantes das peças especiais
  aurora(el, x, y, s, special) {
    const c = this.hues[Math.min(el, 4)], a = R(0, 6.28);
    if (special === 'h' || special === 'v') { const d = Math.random() < 0.5 ? 1 : -1, h = special === 'h'; this.emit({ x: x + (h ? d * 0.3 : R(-0.2, 0.2)) * s, y: y + (h ? R(-0.2, 0.2) : d * 0.3) * s, vx: h ? d * 1.5 * s : 0, vy: h ? 0 : d * 1.5 * s, k: PT.spark, align: true, c, s0: 0.24 * s, life: 0.45, glow: true, a: 0.7 }); }
    else this.emit({ x: x + Math.cos(a) * 0.5 * s, y: y + Math.sin(a) * 0.5 * s, vx: -Math.sin(a) * s, vy: Math.cos(a) * s, swirl: 3, drag: 0.6, k: PT.star, c: el > 3 ? pick(PAL[4]) : c, s0: 0.26 * s, life: 0.6, glow: true, a: 0.8 });
  }

  // assinatura das formas evoluídas
  popForm(el, f, x, y, s, n) {
    const c = this.hues[el];
    if (el === 0 && f === 1) { this.rays(x, y, [1, 0.62, 0.15], 3.6 * s, 0.5); this.many(9 * n, (i, t) => { const a = (i / t) * 6.28; return { x, y, vx: Math.cos(a) * 5 * s, vy: Math.sin(a) * 5 * s, drag: 3, k: PT.spark, align: true, c: [1, 0.85, 0.4], c1: [1, 0.3, 0], s0: 0.5 * s, life: R(0.35, 0.6), glow: true, a: 0.8 }; }); }
    else if (el === 1 && f === 1) { this.shards(x, y, s, 8 * n, [[0.7, 0.92, 1], [1, 1, 1], [0.35, 0.7, 1]]); this.many(8 * n, () => ({ x, y, vx: R(-2.5, 2.5) * s, vy: R(-3, 1) * s, g: 1.6 * s, drag: 2, swirl: R(-3, 3), k: PT.dot, c: [0.92, 0.97, 1], s0: R(0.05, 0.14) * s, life: R(0.7, 1.3), a: 0.9 })); this.many(2 * n, () => ({ x, y, vx: R(-1, 1) * s, vy: R(-0.6, 0.4) * s, k: PT.smoke, c: [0.88, 0.95, 1], s0: 0.5 * s, s1: 1.5 * s, life: R(0.6, 1), a: 0.4, rot: R(0, 6) })); }
    else if (el === 1) { this.many(8 * n, () => ({ x: x + R(-0.4, 0.4) * s, y: y + R(-0.2, 0.3) * s, vx: R(-1.2, 1.2) * s, vy: R(-3.4, -1) * s, drag: 0.8, swirl: R(-2, 2), k: PT.bubble, c: [0.75, 0.96, 1], s0: R(0.1, 0.3) * s, s1: R(0.2, 0.45) * s, life: R(0.5, 1.2), a: 0.9 })); }
    else if (el === 2) this.many(9 * n, () => ({ x, y, vx: R(-3.4, 3.4) * s, vy: R(-4, -0.5) * s, g: 2.6 * s, drag: 1.6, k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.8, 1, 0.35], [0.2, 0.65, 0.2]]), s0: R(0.2, 0.42) * s, s1: 0.16 * s, life: R(0.8, 1.5), rot: R(0, 6), vr: R(-7, 7), swirl: R(-3.5, 3.5) }));
    else if (f === 1) { for (let i = 0; i < Math.max(1, Math.round(2 * n)); i++) { const a = R(0, 6.28), l = R(0.9, 1.7) * s; this.bolt(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, s * 0.6, [0.8, 0.7, 1]); } this.glow(x, y, [0.85, 0.8, 1], 2.4 * s, 0.16, 0.7); }
    else this.many(7 * n, () => ({ x, y, vx: R(-3, 3) * s, vy: R(-3.4, -0.4) * s, g: 1.3 * s, drag: 1.7, k: PT.feather, c: pick([[1, 1, 1], [0.82, 0.74, 1]]), s0: R(0.22, 0.44) * s, s1: 0.25 * s, life: R(0.9, 1.6), rot: R(0, 6), vr: R(-4, 4), swirl: R(-3, 3) }));
    void c;
  }
  shards(x, y, s, n, cols) { this.many(n, (i) => ({ x, y, vx: R(-4.4, 4.4) * s, vy: R(-6, 0.5) * s, g: 15 * s, drag: 0.5, k: PT.ice, c: cols[i % cols.length], s0: R(0.16, 0.42) * s, s1: 0.08 * s, life: R(0.5, 0.95), rot: R(0, 6), vr: R(-12, 12), glow: i % 3 === 0 })); }

  // um fragmento solto do material
  bit(el, s) {
    if (el === 1) return Math.random() < 0.6 ? { k: PT.spark, align: true, c: [1, 0.95, 0.75], c1: [1, 0.45, 0.08], s0: R(0.22, 0.5) * s, life: R(0.3, 0.6), glow: true, g: 9 * s, drag: 1.6, a: 0.85 } : { k: pick([PT.shard, PT.shard2]), c: pick([[0.85, 0.93, 1], [0.5, 0.63, 0.82]]), s0: R(0.12, 0.28) * s, s1: 0.05 * s, life: R(0.45, 0.85), g: 18 * s, rot: R(0, 6), vr: R(-12, 12) };
    return Math.random() < 0.55 ? { k: pick([PT.shard, PT.shard2]), c: pick([[1, 0.78, 0.45], [0.85, 0.56, 0.27]]), s0: R(0.12, 0.32) * s, s1: 0.06 * s, life: R(0.45, 0.9), g: 14 * s, rot: R(0, 6), vr: R(-11, 11) } : { k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.75, 1, 0.35]]), s0: R(0.18, 0.34) * s, s1: 0.12 * s, life: R(0.8, 1.4), g: 2.4 * s, drag: 1.8, rot: R(0, 6), vr: R(-6, 6), swirl: R(-3, 3) };
  }
  // material se partindo: aço solta faíscas, madeira solta lascas e folhas, ametista vira cacos; a brasa segue o fogo
  popMat(el, x, y, s, n) {
    const go = (m, k, cols, g, o = {}) => this.many(m * n, () => ({ x, y, vx: R(-4.6, 4.6) * s, vy: R(-6, 0.5) * s, g: g * s, drag: 0.6, k: pick(k), c: pick(cols), s0: R(0.14, 0.38) * s, s1: 0.07 * s, life: R(0.5, 0.95), rot: R(0, 6), vr: R(-11, 11), ...o }));
    if (el === 0) { go(5, [PT.shard, PT.shard2], [[0.3, 0.12, 0.1], [0.55, 0.2, 0.12]], 17); return false; }
    if (el === 1) { go(6, [PT.shard, PT.shard2], [[0.85, 0.93, 1], [0.55, 0.68, 0.85], [0.35, 0.47, 0.65]], 19); this.many(9 * n, () => { const a = R(0, 6.28), v = R(4, 8) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 8 * s, drag: 2.2, k: PT.spark, align: true, c: [1, 0.95, 0.75], c1: [1, 0.5, 0.1], s0: R(0.25, 0.55) * s, life: R(0.25, 0.55), glow: true, a: 0.85 }; }); }
    else if (el === 2) { go(9, [PT.shard, PT.shard2], [[1, 0.78, 0.45], [0.85, 0.56, 0.27], [0.95, 0.7, 0.38]], 15); this.many(4 * n, () => ({ x, y, vx: R(-3, 3) * s, vy: R(-3.6, -0.8) * s, g: 2.4 * s, drag: 1.8, k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.75, 1, 0.35]]), s0: R(0.2, 0.34) * s, s1: 0.14 * s, life: R(0.8, 1.4), rot: R(0, 6), vr: R(-6, 6), swirl: R(-3, 3) })); }
    else { this.shards(x, y, s, 10 * n, [[0.72, 0.45, 1], [0.95, 0.85, 1], [0.48, 0.2, 0.85]]); go(3, [PT.star], [[1, 1, 1], [0.85, 0.7, 1]], 0, { glow: true }); }
    this.glow(x, y, this.hues[el], s * 1.5, 0.25, 0.22 * Math.min(1, n)); return true;
  }

  // a peça toca o chão: um sopro da própria matéria (p: força da queda, 0 a 1)
  land(el, x, y, s, p) {
    const Y = y + 0.4 * s, side = () => (Math.random() < 0.5 ? -1 : 1), n = 1 + 3 * p, out = () => { const d = side(); return { x: x + d * R(0.1, 0.3) * s, y: Y, vx: d * R(1, 2.6) * (0.5 + p) * s }; };
    if (el > 3 || this.gem(el) || (this.mat[el] && el % 2)) this.many(n, () => ({ ...out(), vy: R(-2, -0.6) * s, g: 6 * s, k: PT.star, c: [1, 1, 1], c1: this.hues[Math.min(el, 4)], s0: R(0.12, 0.24) * s, s1: 0, life: R(0.25, 0.5), glow: true }));
    else if (el === 0) this.many(n, () => ({ ...out(), vy: R(-2.6, -0.8) * s, drag: 1.4, k: PT.dot, c: [1, 0.85, 0.4], c1: [1, 0.2, 0], s0: R(0.05, 0.11) * s, s1: 0, life: R(0.3, 0.6), glow: true }));
    else if (el === 1) this.many(n, () => ({ ...out(), vy: R(-3.4, -1.4) * s, g: 15 * s, k: this.forms[1] === 1 ? PT.dot : PT.drop, align: true, c: [0.75, 0.93, 1], s0: R(0.07, 0.16) * s, s1: 0.04 * s, life: R(0.25, 0.45) }));
    if (el === 2 || el === 3 || p > 0.6) this.many(1 + p, () => ({ ...out(), vy: R(-0.5, -0.1) * s, drag: 3, k: PT.smoke, c: el === 2 ? [0.68, 0.56, 0.42] : [0.86, 0.87, 0.96], s0: 0.24 * s, s1: (0.6 + 0.4 * p) * s, life: R(0.28, 0.5), a: 0.12 + 0.14 * p, rot: R(0, 6), vr: R(-1, 1) }));
  }
  // rastro de luz de quem cai de longe
  drop(el, x, y, s) { this.emit({ x: x + R(-0.22, 0.22) * s, y: y - 0.35 * s, vy: -1.5 * s, k: PT.spark, align: true, c: [1, 1, 1], c1: this.hues[Math.min(el, 4)], s0: R(0.35, 0.6) * s, s1: 0.1 * s, life: 0.2, glow: true, a: 0.3 }); }
  // duas peças que não combinam batem uma na outra
  clash(a, b, x, y, s) {
    this.glow(x, y, [1, 0.95, 0.85], 0.9 * s, 0.16, 0.6);
    this.many(10, (i) => { const q = R(0, 6.28), v = R(2, 5.5) * s; return { x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, g: 7 * s, drag: 3, k: PT.spark, align: true, c: [1, 1, 1], c1: this.hues[Math.min(i % 2 ? a : b, 4)], s0: R(0.2, 0.42) * s, s1: 0.05 * s, life: R(0.18, 0.34), glow: true, a: 0.9 }; });
  }

  // peça comum sumindo
  pop(el, x, y, s, n = 1) {
    if (this.mat[el] && el < 4 && this.popMat(el, x, y, s, n)) return;
    if (this.gem(el)) { this.chips(el, x, y, s, 9 * n); this.glow(x, y, this.hues[el], s * 1.5, 0.25, 0.2 * Math.min(1, n)); return; }
    if (el < 4 && this.forms[el]) { this.popForm(el, this.forms[el], x, y, s, n); n *= 0.4; }
    const pal = PAL[Math.min(el, 4)];
    this.glow(x, y, this.hues[Math.min(el, 5)], s * 1.5, 0.28, (el === 3 ? 0.16 : 0.32) * Math.min(1, n));
    if (el === 0) {
      this.many(6 * n, () => ({ x: x + R(-0.25, 0.25) * s, y: y + R(-0.1, 0.3) * s, vx: R(-0.8, 0.8) * s, vy: R(-3.4, -1) * s, drag: 1.8, k: PT.flame, c: [1, 0.75, 0.25], c1: [0.9, 0.12, 0.02], s0: R(0.45, 0.8) * s, s1: 0.2 * s, life: R(0.3, 0.6), glow: true, a: 0.3, rot: R(0, 6), vr: R(-2, 2) }));
      this.many(7 * n, () => ({ x, y, vx: R(-3.5, 3.5) * s, vy: R(-6, 0.5) * s, g: -1.5 * s, drag: 2, k: PT.dot, c: pick(pal), c1: [1, 0.2, 0], s0: R(0.06, 0.13) * s, s1: 0, life: R(0.5, 1.1), glow: true, swirl: R(-3, 3) }));
      this.many(1 * n, () => ({ x, y, vy: -1.4 * s, k: PT.smoke, c: [0.26, 0.24, 0.24], s0: 0.45 * s, s1: 1.5 * s, life: R(0.8, 1.3), a: 0.42, delay: 0.15, rot: R(0, 6), vr: R(-0.8, 0.8) }));
    } else if (el === 1) {
      this.many(10 * n, () => { const a = R(0, 6.28), v = R(1.5, 5) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.5 * s, g: 15 * s, drag: 0.7, k: PT.drop, c: pick([[0.8, 0.94, 1], [0.45, 0.78, 1], [0.25, 0.6, 0.95]]), s0: R(0.08, 0.3) * s, s1: 0.05 * s, life: R(0.45, 0.8), align: true, a: 0.95 }; });
      this.many(3 * n, () => ({ x: x + R(-0.3, 0.3) * s, y, vx: R(-0.6, 0.6) * s, vy: R(-2.4, -0.8) * s, k: PT.bubble, c: [0.8, 0.97, 1], s0: R(0.12, 0.3) * s, s1: 0.34 * s, life: R(0.5, 1.1), a: 0.8, drag: 0.8 }));
      this.many(2 * n, () => ({ x: x + R(-0.2, 0.2) * s, y, vx: R(-1.4, 1.4) * s, vy: R(-1.6, -0.2) * s, drag: 2, k: PT.smoke, c: [0.86, 0.95, 1], s0: 0.35 * s, s1: 1.2 * s, life: R(0.35, 0.6), a: 0.35, rot: R(0, 6) }));
    } else if (el === 2) {
      this.many(8 * n, (i) => { const a = R(0, 6.28), v = R(1.5, 5) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3 * s, g: 19 * s, drag: 0.4, k: i % 2 ? PT.shard : PT.shard2, c: i % 4 === 0 ? [0.42, 0.55, 0.2] : pick([[0.8, 0.62, 0.45], [0.62, 0.46, 0.33], [0.72, 0.66, 0.6]]), s0: R(0.1, 0.4) * s, s1: 0.1 * s, life: R(0.5, 0.85), rot: R(0, 6), vr: R(-12, 12) }; });
      this.many(3 * n, () => ({ x, y, vx: R(-2.4, 2.4) * s, vy: R(-3, -1) * s, g: 2.4 * s, drag: 2, k: PT.leaf, c: pick([[0.45, 0.85, 0.2], [0.7, 0.95, 0.3], [0.25, 0.65, 0.2]]), s0: R(0.18, 0.3) * s, s1: 0.12 * s, life: R(0.8, 1.4), rot: R(0, 6), vr: R(-5, 5), swirl: R(-2, 2) }));
      this.many(2 * n, () => ({ x: x + R(-0.2, 0.2) * s, y: y + 0.2 * s, vx: R(-1.2, 1.2) * s, vy: -0.4 * s, k: PT.smoke, c: [0.68, 0.54, 0.4], s0: 0.5 * s, s1: 1.5 * s, life: R(0.6, 1), a: 0.5, rot: R(0, 6), vr: R(-1, 1) }));
    } else if (el === 3) {
      this.many(7 * n, (i, t) => { const a = (i / t) * 6.28, v = R(2, 4.4) * s; return { x: x + Math.cos(a) * 0.2 * s, y: y + Math.sin(a) * 0.2 * s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2, k: PT.spark, align: true, c: pick(pal), s0: R(0.35, 0.7) * s, s1: 0.2 * s, life: R(0.35, 0.6), glow: true, a: 0.6, rot: a, vr: 9, swirl: 7 }; });
      this.many(2 * n, () => ({ x, y, vx: R(-2, 2) * s, vy: R(-2.6, -0.6) * s, g: 1.2 * s, drag: 1.8, k: PT.feather, c: [1, 1, 1], s0: R(0.2, 0.32) * s, s1: 0.2 * s, life: R(0.8, 1.4), rot: R(0, 6), vr: R(-4, 4), swirl: R(-3, 3) }));
      this.many(3 * n, () => ({ x, y, vx: R(-3.5, 3.5) * s, vy: R(-2, 1) * s, drag: 2.4, swirl: 5, k: PT.smoke, c: [0.95, 0.93, 1], s0: 0.35 * s, s1: 1.3 * s, life: R(0.35, 0.6), a: 0.2, rot: R(0, 6), vr: 3 }));
    } else {
      this.many(12, () => { const a = R(0, 6.28), v = R(2, 7) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, k: PT.star, c: pick(PAL[4]), s0: R(0.3, 0.6) * s, life: R(0.4, 0.9), glow: true, drag: 2.5 }; });
    }
  }

  created(el, x, y, s) {
    if (el > 3) this.r.addFx({ kind: 'burst', el: 4, x, y, w: 4 * s, h: 4 * s, dur: 0.9, e0: 0 }); // prisma: os quatro juntos
    else {
      this.gather(el, x, y, s); this.signature(el, x, y, 4.6 * s, 1.25); this.pop(el, x, y, s, 0.45); this.matter(el, x, y, 3.6 * s, { dur: 0.7 }); this.r.wave(x, y, 8, 520, 0.5); this.shake(4); this.punch(0.012);
      this.many(14, (i, n) => { const a = (i / n) * 6.28 + 0.4; return { x: x + Math.cos(a) * 1.5 * s, y: y + Math.sin(a) * 1.5 * s, vx: -Math.cos(a) * 5.5 * s, vy: -Math.sin(a) * 5.5 * s, drag: 0.4, swirl: 4, k: PT.dot, c: this.hues[el], s0: 0.12 * s, s1: 0.1 * s, life: 0.3, glow: true, a: 0.6, delay: 0.95 + i * 0.006 }; }); // sugada final
    }
    this.shock(x, y, this.hues[el], (el > 3 ? 6 : 4.4) * s, 0.6); this.light(x, y, this.hues[el], 4 * s, 1.2, 0.6); if (el > 3) this.glow(x, y, this.hues[el], 2.2 * s, 0.35, 0.4);
  }

  // nasce uma suprema: tudo converge e a estrela acende
  risen(el, x, y, s) {
    const c = this.hues[el]; this.r.addFx({ kind: 'burst', el: 23, x, y, w: 5.4 * s, h: 5.4 * s, dur: 1.1, e0: el, color: c }); this.gather(el, x, y, s * 1.5); this.rays(x, y, c, 7 * s, 1.1);
    this.light(x, y, c, 5 * s, 1.5, 0.9); this.dim(0.35); this.aura(c, 0.6); this.punch(0.02); this.later(() => { this.shock(x, y, c, 6.5 * s, 0.7); this.r.wave(x, y, 14, 560, 0.7); this.shake(9); this.linger(el, x, y, s, 1.8, 16); }, 300);
  }
  // poder supremo: carga, silêncio e o golpe próprio do elemento (rise: quando ele chega)
  supreme(el, x, y, s, w, h, rise, bx, by) {
    const c = this.hues[el], span = Math.max(w, h), W = span * 1.25 * s, big = (o) => this.r.addFx({ kind: 'burst', x, y, e0: 1, color: c, ...o }), late = (f, d = 0) => this.later(f, (rise + d) * 1000);
    this.hush = this.r.time + rise + 0.6; this.dim(0.7); this.aura(c, 1); this.gather(el, x, y, s * 2); this.light(x, y, c, 5 * s, 1.8, rise + 0.3); big({ el: 23, w: W, h: W, dur: rise / 0.28, e0: el });
    late(() => { this.flash(c, 0.35); this.shake(20); this.punch(0.06); this.r.chroma = 3; this.r.wave(x, y, 26, 640, 1.1); this.light(x, y, c, span * 0.8 * s, 1.8, 0.9); this.mark(el, x, y, W * 0.9, 2.4); this.linger(el, x, y, s, span * 0.45, 34); });
    late(() => this.shock(x, y, c, W, 0.9)); late(() => { this.shock(x, y, [1, 1, 1], W * 0.7, 0.7); this.r.wave(x, y, 14, 520, 0.9); }, 0.16);
    if (this.mat[el] && el) { // golpe do material: varre as linhas, estoura no centro e espalha pedaços pelo tabuleiro
      const l = bx, q = w - 1 - bx, u = by, d = h - 1 - by, B = MAT_BEAM[el];
      late(() => { big({ el: this.sig(el), w: 8.5 * s, h: 8.5 * s, dur: 1.3 }); this.lance(x, y, c, W * 1.5, 3 * s, 0, 0.7);
        for (const k of el === 1 ? [-1, 0, 1] : [0]) if (by + k >= 0 && by + k < h) this.r.addFx({ kind: 'beam', el: B, x: x + ((q - l) / 2) * s, y: y + k * s, w: (l + q + 2) * s, h: (k ? 3 : 4) * s, rot: 0, e0: l, e1: q, dur: 1.15 + Math.abs(k) * 0.12, color: c });
        this.r.addFx({ kind: 'beam', el: B, x, y: y + ((d - u) / 2) * s, w: (u + d + 2) * s, h: 3.6 * s, rot: Math.PI / 2, e0: u, e1: d, dur: 1.1, color: c });
        this.many(80, () => { const a = R(0, 6.28), v = R(5, 17) * s, p = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3 * s }; return el === 3 ? { ...p, k: Math.random() < 0.6 ? PT.ice : PT.star, c: pick([[0.72, 0.45, 1], [0.95, 0.85, 1]]), s0: R(0.16, 0.45) * s, s1: 0, life: R(0.6, 1.2), g: 10 * s, drag: 0.8, rot: R(0, 6), vr: R(-10, 10) } : { drag: 0.7, ...p, ...this.bit(el, s * 1.3) }; }); });
      late(() => { this.shake(12); this.craft(el, x, y, 11 * s, 1); this.linger(el, x, y, s, span * 0.5, 20); }, 0.35);
    } else if (el === 0) late(() => { big({ el: this.mat[0] ? 40 : this.gem(0) ? 12 : 11, w: 8 * s, h: 8 * s, dur: 1 }); this.matter(0, x, y, 8.5 * s, { dur: 1.1 }); this.many(46, () => { const a = R(0, 6.28), v = R(6, 17) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2.2, k: PT.spark, align: true, c: [1, 0.95, 0.75], c1: this.hues[0], s0: R(0.5, 1.2) * s, s1: 0.1 * s, life: R(0.5, 0.95), glow: true, a: 0.75 }; }); });
    else if (el === 1) late(() => { // a onda corre para os dois lados e sobe pela coluna
      const l = bx, r = w - 1 - bx, u = by, d = h - 1 - by, mx = ((r - l) / 2) * s, my = ((d - u) / 2) * s, fr = this.forms[1] === 1;
      this.r.addFx({ kind: 'beam', el: 1, x: x + mx, y, w: (l + r + 2) * s, h: 9 * s, rot: 0, e0: l, e1: r, dur: 1.15, color: c }); this.r.addFx({ kind: 'beam', el: 1, x, y: y + my, w: (u + d + 2) * s, h: 3.6 * s, rot: Math.PI / 2, e0: u, e1: d, dur: 1, color: c });
      if (fr) for (const k of [-1, 1]) this.r.addFx({ kind: 'beam', el: 4, x: x + mx, y: y + k * s, w: (l + r + 2) * s, h: 2.7 * s, rot: 0, e0: l, e1: r, dur: 1.1, color: [0.45, 0.8, 1] });
      big({ el: 13 + this.forms[1], w: 6 * s, h: 6 * s, dur: 1.1 }); this.lance(x + mx, y, c, (w + 2) * s, 3 * s, 0, 0.7);
      this.many(90, (i) => { const k = i % 2 ? 1 : -1; return { x: x + k * R(0, 1.5) * s, y: y + R(-1.4, 1.4) * s, vx: k * R(5, 18) * s, vy: R(-9, 1) * s, g: 15 * s, drag: 0.7, k: Math.random() < 0.75 ? PT.drop : PT.bubble, align: true, c: pick(PAL[1]), s0: R(0.14, 0.48) * s, s1: 0.08 * s, life: R(0.6, 1.2), delay: R(0, 0.3) }; });
    });
    else if (el === 2) { // o chão sobe em anéis
      late(() => { big({ el: 16 + this.forms[2], w: 6.6 * s, h: 6.6 * s, dur: 1.15 }); this.matter(2, x, y, 7.5 * s, { dur: 1.2 }); });
      for (let q = 1; q < span; q += 1.5) late(() => { this.shake(12); this.many(10 + q * 4, () => { const a = R(0, 6.28); return { x: x + Math.cos(a) * q * s, y: y + Math.sin(a) * q * s, vx: Math.cos(a) * R(1, 4) * s, vy: R(-11, -4) * s, g: 22 * s, drag: 0.3, k: this.gem(2) ? PT.ice : pick([PT.shard, PT.shard2, PT.leaf]), c: pick(this.pal(2)), s0: R(0.18, 0.5) * s, s1: 0.12 * s, life: R(0.6, 1.1), rot: R(0, 6), vr: R(-10, 10) }; }); }, q * 0.075);
    } else late(() => { // o céu gira e descarrega
      for (const [k, d] of [[1.15, 1.1], [0.7, 0.9]]) this.r.addFx({ kind: 'burst', el: 3, x, y, w: W * k, h: W * k, dur: d, e0: 0, color: COLORS[3] }); big({ el: this.forms[3] === 1 ? 20 : 19, w: 6 * s, h: 6 * s, dur: 1.2 });
      this.many(70, (i) => { const a = i * 0.5, q = 1 + i * 0.05; return { x: x + Math.cos(a) * q * s, y: y + Math.sin(a) * q * s, vx: -Math.sin(a) * 11 * s, vy: Math.cos(a) * 11 * s, drag: 0.5, swirl: 5, k: pick([PT.feather, PT.spark, PT.spark]), align: true, c: pick(PAL[3]), s0: R(0.3, 0.85) * s, life: R(0.7, 1.3), glow: true, a: 0.55 }; });
    });
  }

  // varredura de linha/coluna
  beam(el, x, y, s, dir, e0, e1) {
    const rot = dir === 'v' ? Math.PI / 2 : 0, w = (e0 + e1 + 2) * s, mid = ((e1 - e0) / 2) * s;
    const hard = this.mat[el] && el > 0, form = hard ? 0 : this.forms[el], gem = hard || this.gem(el), dur = gem ? 1 : el === 2 ? 0.95 : 0.8;
    // formas cristalinas somam agulhas; a tempestade soma raios
    if (el === 1 && form === 1) this.r.addFx({ kind: 'beam', el: 4, x: dir === 'h' ? x + mid : x, y: dir === 'v' ? y + mid : y, w, h: s * 2.7, rot, e0, e1, dur: 0.95, color: [0.45, 0.8, 1] });
    if (el === 3 && form === 1) for (const d of [-0.18, 0.18]) this.bolt(dir === 'h' ? x - (e0 + 0.5) * s : x + d * s, dir === 'v' ? y - (e0 + 0.5) * s : y + d * s, dir === 'h' ? x + (e1 + 0.5) * s : x - d * s, dir === 'v' ? y + (e1 + 0.5) * s : y - d * s, s * 1.3, [0.75, 0.65, 1]);
    if (el === 0 && form === 1) this.rays(x, y, this.hues[0], 7 * s, 0.7);
    this.punch(0.012); this.aura(this.hues[el], 0.35); this.dim(0.3); this.light(x, y, this.hues[el], 5 * s, 1.3, 0.5);
    // duas frentes de matéria correm até as bordas, soltando rastro e luz
    for (const [d, e] of [[-1, e0], [1, e1]]) {
      if (e < 1) continue; const v = 26 * s, T = (e + 0.8) / 26, vx = dir === 'h' ? d * v : 0, vy = dir === 'v' ? d * v : 0;
      if (hard && el < 3) { /* a serra e as raízes já são a frente */ } else if (gem) this.glint(el, x, y, 3.2 * s, { dur: T + 0.35, vx, vy });
      else if (el === 3) this.r.addFx({ kind: 'burst', el: 3, x, y, w: 3 * s, h: 3 * s, dur: T + 0.2, e0: 0, color: this.hues[3], vx, vy });
      else this.r.addFx({ kind: 'burst', el: 5, x, y, w: 3.1 * s, h: 3.1 * s, rot: 0, dur: T + 0.3, e0: el === 0 ? 1 : 0, e1: el === 1 ? 0.5 : 0.95, color: [[0.3, 0.26, 0.25], [0.85, 0.95, 1], [0.6, 0.47, 0.34]][el], vx, vy });
      for (let i = 1; i <= e; i++) this.later(() => { const X = x + (dir === 'h' ? d * i * s : 0), Y = y + (dir === 'v' ? d * i * s : 0); this.light(X, Y, this.hues[el], 2.4 * s, 1.2, 0.35); if (i === e) { this.light(X, Y, this.hues[el], 3.5 * s, 1.3, 0.4); this.many(12, () => ({ x: X, y: Y, vx: vx * R(0.05, 0.3) + R(-3, 3) * s, vy: vy * R(0.05, 0.3) + R(-5, 2) * s, g: 14 * s, drag: 0.8, k: gem ? PT.ice : [PT.dot, PT.drop, PT.shard, PT.spark][el], align: el === 1 || el === 3, c: pick(this.pal(el)), s0: R(0.12, 0.34) * s, life: R(0.4, 0.8), glow: !gem && (el === 0 || el === 3), vr: R(-8, 8) })); }
      }, (i / 28) * 1000);
    }
    this.r.addFx({ kind: 'beam', el: this.mat[el] ? MAT_BEAM[el] : gem ? 5 : el, color: this.hues[el], x: dir === 'h' ? x + mid : x, y: dir === 'v' ? y + mid : y, w, h: s * (el === 2 ? 2.7 : 3), rot, e0, e1, dur });
    this.lance(dir === 'h' ? x + mid : x, dir === 'v' ? y + mid : y, this.hues[el], w + s, s * 1.9, rot, 0.55); this.shock(x, y, this.hues[el], 5 * s, 0.5); this.mark(el, x, y, 3.4 * s, 1.2); this.kick(dir === 'h' ? (e1 > e0 ? -7 : 7) : 0, dir === 'v' ? (e1 > e0 ? -7 : 7) : 0);
    for (let i = -e0; i <= e1; i += 2) this.linger(el, x + (dir === 'h' ? i * s : 0), y + (dir === 'v' ? i * s : 0), s, 0.7, 3);
    this.glow(x, y, this.hues[el], 3 * s, 0.3, 0.3); if (!(hard && el < 3)) this.matter(el, x, y, 3.8 * s, { dur: 0.8 }); this.shake(el === 2 ? 9 : 5);
    if (!gem && (el === 0 || el === 2)) for (let i = -e0; i <= e1; i += 2) this.many(2, () => ({ x: x + (dir === 'h' ? (i + R(-0.5, 0.5)) * s : 0), y: y + (dir === 'v' ? (i + R(-0.5, 0.5)) * s : 0), vx: R(-0.6, 0.6) * s, vy: R(-1.6, -0.5) * s, drag: 0.6, k: PT.smoke, c: el ? [0.62, 0.5, 0.37] : [0.24, 0.22, 0.22], s0: 0.6 * s, s1: 1.9 * s, life: R(0.9, 1.5), a: 0.4, delay: 0.3 + Math.abs(i) * 0.03, rot: R(0, 6), vr: R(-0.7, 0.7) })); this.r.wave(x, y, 7, 900, 0.5);
    const n = 4;
    for (let i = -e0; i <= e1; i++) this.many(n, () => {
      const px = x + (dir === 'h' ? (i + R(-0.5, 0.5)) * s : R(-0.25, 0.25) * s), py = y + (dir === 'v' ? (i + R(-0.5, 0.5)) * s : R(-0.25, 0.25) * s), delay = Math.abs(i) * 0.035;
      const out = Math.sign(i || R(-1, 1)) * R(1, 5) * s, side = R(-2.2, 2.2) * s, vx = dir === 'h' ? out : side, vy = dir === 'v' ? out : side;
      if (hard && el < 3) return { x: px, y: py, vx, vy: vy - 2 * s, delay, ...this.bit(el, s) };
      if (gem) { const st = Math.random() < 0.45; return { x: px, y: py, vx, vy: vy - 2 * s, delay, k: st ? PT.star : PT.ice, glow: st, c: st ? [1, 1, 1] : pick(this.pal(el)), c1: st ? this.hues[el] : null, s0: R(0.14, 0.36) * s, s1: 0.05 * s, life: R(0.45, 0.9), g: st ? 0 : 12 * s, rot: R(0, 6), vr: R(-9, 9) }; }
      if (el === 0) return { x: px, y: py, vx, vy: vy - 2 * s, delay, k: Math.random() < 0.4 ? PT.flame : PT.spark, align: true, c: [1, 0.8, 0.3], c1: [1, 0.15, 0], s0: R(0.2, 0.55) * s, life: R(0.35, 0.9), glow: true, a: 0.6, g: -3 * s };
      if (el === 1) return { x: px, y: py, vx, vy: vy - 2 * s, delay, k: Math.random() < 0.7 ? PT.drop : PT.bubble, align: true, c: pick(PAL[1]), s0: R(0.12, 0.34) * s, s1: 0.1 * s, life: R(0.4, 0.8), g: 12 * s };
      if (el === 2) return { x: px, y: py, vx: vx * 0.5, vy: vy * 0.6 - 3 * s, delay, k: pick([PT.shard, PT.shard2, PT.smoke]), c: pick(PAL[2]), s0: R(0.14, 0.4) * s, s1: 0.2 * s, life: R(0.4, 0.9), g: 13 * s, rot: R(0, 6), vr: R(-9, 9), a: 0.9 };
      return { x: px, y: py, vx: vx * 1.6, vy: vy, delay, k: pick([PT.spark, PT.spark, PT.feather]), align: true, c: pick(PAL[3]), s0: R(0.25, 0.6) * s, life: R(0.35, 0.8), glow: true, a: 0.4, swirl: R(-7, 7) };
    });
  }

  bomb(el, x, y, s, r) {
    this.dim(0.3 + r * 0.08); this.light(x, y, this.hues[Math.min(el, 5)], (r * 2 + 3.4) * s, 1.7, 0.7);
    if (el > 3) this.r.addFx({ kind: 'burst', el: 4, x, y, w: (r * 2 + 2.4) * s, h: (r * 2 + 2.4) * s, dur: 0.8, rot: 0, e0: 0 });
    this.mark(el, x, y, (r * 2 + 2.6) * s, 1.5 + r * 0.2); this.shock(x, y, this.hues[Math.min(el, 5)], (r * 2 + 4) * s, 0.6 + r * 0.08); this.linger(el, x, y, s, r + 0.8, 10 + r * 6);
    const bc = this.hues[Math.min(el, 5)]; if (this.r.time > this.hush) this.signature(el, x, y, Math.min(r * 2 + 3.2, 7.5) * s, 1.05, true); if (el < 3) this.matter(el, x, y, Math.min(r * 2 + 3.6, 9) * s, { dur: 1 + r * 0.15 }); this.many(6 + r * 4, (i, n) => { const a = (i / n) * 6.28 + R(-0.15, 0.15), v = R(7, 13) * (0.7 + r * 0.3) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.2, k: PT.spark, align: true, c: [1, 1, 1], c1: bc, s0: R(0.6, 1.1) * s, s1: 0.1 * s, life: R(0.35, 0.6), glow: true, a: 0.6 }; }); this.punch(0.02 + r * 0.012); this.aura(bc, 0.45 + r * 0.12);
    if (el === 3 && this.forms[3] === 1) for (let i = 0; i < 5; i++) { const a = R(0, 6.28); this.bolt(x, y, x + Math.cos(a) * (r + 1) * s, y + Math.sin(a) * (r + 1) * s, s, [0.8, 0.7, 1]); }
    this.r.wave(x, y, 9 + r * 4, 520 + r * 120, 0.6 + r * 0.12); this.shake(7 + r * 4); this.glow(x, y, this.hues[Math.min(el, 5)], (r * 2 + 2) * s, 0.3, el === 3 ? 0.12 : this.gem(el) ? 0.15 : 0.4);
    if (el < 4 && this.r.time > this.hush && !this.crowded()) this.later(() => { // segundo tempo: a figura do elemento estoura
      if (!this.gem(el)) this.shock(x, y, bc, (r * 2 + 5.5) * s, 0.6); this.craft(el, x, y, (r * 2 + 4.5) * s, 1); this.light(x, y, bc, (r * 2 + 3) * s, 1.5, 0.5); this.shake(6 + r * 2); this.r.wave(x, y, 12, 620, 0.6); this.pop(el, x, y, s, 1.8); this.linger(el, x, y, s, r + 1.2, 8);
    }, 480);
    for (let i = 0; i < 2 + r; i++) this.pop(el, x + R(-r, r) * 0.6 * s, y + R(-r, r) * 0.6 * s, s, 1.2);
    this.r.chroma = Math.max(this.r.chroma, 1 + r);
  }

  bolt(x0, y0, x1, y1, s, color) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 1) return; const h = s * 1.5;
    this.r.addFx({ kind: 'bolt', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: l, h, rot: Math.atan2(dy, dx), e0: (l / h) * 2, color, dur: 0.42 });
    this.glow(x1, y1, color, 1.6 * s, 0.35, 0.4); this.light(x1, y1, color, 2.4 * s, 1.2, 0.35);
  }

  nova(x, y, s, span) {
    this.dim(0.6); [0, 1, 2, 3].forEach((e) => this.later(() => this.light(x, y, this.hues[e], span * s, 1.4, 0.8), e * 160));
    this.rays(x, y, [1, 0.92, 0.7], span * s * 2.4, 1.2); this.punch(0.07); this.aura([1, 0.85, 0.5], 0.7);
    this.r.addFx({ kind: 'burst', el: 4, x, y, w: span * s * 1.25, h: span * s * 1.25, dur: 1.1, rot: 0, e0: 0 }); this.flash([1, 1, 1], 0.25); this.shake(18); this.r.chroma = 3;
    // os quatro elementos irrompem, um em cada canto, e varrem o tabuleiro
    [[0, -1, -1], [3, 1, -1], [1, 1, 1], [2, -1, 1]].forEach(([e, dx, dy], i) => this.later(() => {
      const X = x + dx * span * 0.26 * s, Y = y + dy * span * 0.26 * s; this.r.addFx({ kind: 'burst', el: this.sig(e), x: X, y: Y, w: 5 * s, h: 5 * s, dur: 1.2, e0: 1, color: this.hues[e] });
      const col = [[0.3, 0.26, 0.25], [0.86, 0.95, 1], [0.6, 0.47, 0.34]][e], v = 7 * s;
      if (this.mat[e] && e) this.matter(e, X, Y, 5 * s, { dur: 0.95 }); else if (this.gem(e)) { this.matter(e, X, Y, 5 * s, { dur: 0.95 }); this.chips(e, X, Y, s, 22, 1.5); } else this.r.addFx({ kind: 'burst', el: e === 3 ? 3 : 5, x: X, y: Y, w: 4.2 * s, h: 4.2 * s, rot: 0, dur: 0.9, e0: e === 0 ? 1 : 0, e1: 0.6, color: col ?? this.hues[3], vx: dx * v, vy: dy * v * 0.6 }); this.shake(9); this.shock(X, Y, this.hues[e], 5 * s, 0.6); this.light(X, Y, this.hues[e], 5 * s, 1.4, 0.7);
    }, 140 + i * 130));
    [0, 0.15, 0.3].forEach((d, i) => this.later(() => { this.r.wave(x, y, 24, 620, 1.1); this.shock(x, y, [[1, 0.9, 0.6], this.hues[3], this.hues[1]][i], span * s * (1.3 + i * 0.35), 0.95); }, d * 1000)); this.mark(4, x, y, span * s * 1.2, 2.2); this.linger(4, x, y, s, span * 0.55, 40);
    this.many(110, (i) => { const a = R(0, 6.28), v = R(4, 17) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.7, k: i % 2 ? PT.spark : PT.star, align: true, c: PAL[4][i % 4], s0: R(0.4, 1) * s, life: R(0.8, 1.6), glow: true, swirl: 2.5, delay: R(0, 0.3) }; });
  }

  // assinatura extra das fusões entre dois elementos
  fusion(a, b, x, y, s) {
    const key = [a, b].sort().join(''), sp = 3.2 * s; this.dim(0.55); this.light(x - 2 * s, y, this.hues[a], 6 * s, 1.6, 1.1); this.light(x + 2 * s, y, this.hues[b], 6 * s, 1.6, 1.1);
    // as animações dos dois elementos lado a lado; iguais: uma só, enorme
    this.gather(a, x, y, s * 1.6); this.gather(b, x, y, s * 1.3); this.hush = this.r.time + 0.9;
    if (a === b) this.signature(a, x, y, 7.6 * s, 1.4, true); else { this.signature(a, x - 1.25 * s, y, 5.6 * s, 1.35, true); this.signature(b, x + 1.25 * s, y, 5.6 * s, 1.35, true); } this.punch(0.035);
    const cloud = (c, n, k = PT.smoke, o = {}) => this.many(n, () => { const an = R(0, 6.28), v = R(1, 6) * s; return { x: x + R(-0.5, 0.5) * s, y: y + R(-0.5, 0.5) * s, vx: Math.cos(an) * v, vy: Math.sin(an) * v - s, drag: 1.6, k, c, s0: 0.8 * s, s1: 2.6 * s, life: R(0.8, 1.5), a: 0.4, vr: R(-1.5, 1.5), rot: R(0, 6), ...o }; });
    const gems = [a, b].some((e) => this.gem(e) || (e && this.mat[e])); // com gema ou material, cada lado estoura na própria matéria
    if (gems) for (const [e, d] of a === b ? [[a, 0]] : [[a, -1.2], [b, 1.2]]) { this.matter(e, x + d * s, y, 7.5 * s, { dur: 1.2 }); if (this.gem(e)) this.later(() => this.chips(e, x + d * s, y, s, 40, 1.9), 420); else { this.pop(e, x + d * s, y, s, 3); this.craft(e, x + d * s, y, 6.5 * s, 1); } }
    else if (key === '00') this.many(70, (i) => { const an = i * 2.4; return { x: x + Math.cos(an) * R(0, 3) * s, y: y + 3 * s, vx: R(-1, 1) * s, vy: R(-14, -5) * s, drag: 1.2, k: PT.flame, c: [1, 0.75, 0.25], c1: [0.9, 0.1, 0], s0: R(0.5, 1.1) * s, life: R(0.6, 1.2), glow: true, a: 0.5, delay: R(0, 0.4) }; }); // inferno
    else if (key === '11') this.many(80, () => ({ x: x - 5 * s, y: y + R(-3, 3) * s, vx: R(8, 17) * s, vy: R(-4, 1) * s, g: 5 * s, drag: 0.5, k: pick([PT.drop, PT.bubble]), align: true, c: pick(PAL[1]), s0: R(0.15, 0.5) * s, life: R(0.7, 1.2), delay: R(0, 0.35) })); // tsunami
    else if (key === '22') this.many(60, () => ({ x: x + R(-4, 4) * s, y: y + R(1, 3) * s, vx: R(-2, 2) * s, vy: R(-13, -4) * s, g: 21 * s, k: pick([PT.shard, PT.shard2, PT.smoke]), c: pick(PAL[2]), s0: R(0.2, 0.65) * s, life: R(0.8, 1.3), rot: R(0, 6), vr: R(-10, 10), delay: R(0, 0.35) })); // terremoto
    else if (key === '33') this.many(80, (i) => { const an = i * 0.5, d = 1 + i * 0.04; return { x: x + Math.cos(an) * d * s, y: y + Math.sin(an) * d * s, vx: -Math.sin(an) * 9 * s, vy: Math.cos(an) * 9 * s, drag: 0.4, swirl: 5, k: pick([PT.wisp, PT.feather, PT.spark]), align: true, c: pick(PAL[3]), s0: R(0.3, 0.8) * s, life: R(0.7, 1.2), glow: true, a: 0.5 }; }); // furacão
    else if (key === '01') cloud([0.94, 0.97, 1], 26); // vapor
    else if (key === '02') { cloud([0.2, 0.1, 0.1], 12); this.many(40, () => ({ x, y, vx: R(-7, 7) * s, vy: R(-13, -3) * s, g: 19 * s, drag: 0.3, k: PT.shard, c: [1, 0.6, 0.1], c1: [0.5, 0.05, 0], s0: R(0.2, 0.5) * s, s1: 0.1 * s, life: R(0.7, 1.2), glow: true, vr: 8 })); } // magma
    else if (key === '03') this.many(70, (i) => { const an = i * 0.4; return { x: x + Math.cos(an) * i * 0.03 * s, y: y + Math.sin(an) * i * 0.03 * s, vx: Math.cos(an) * 6 * s, vy: Math.sin(an) * 6 * s, drag: 1, k: PT.flame, c: [1, 0.7, 0.2], c1: [1, 0.1, 0], s0: R(0.5, 1.1) * s, life: R(0.6, 1.1), glow: true, a: 0.5, swirl: 7, delay: i * 0.004 }; }); // tornado de fogo
    else if (key === '12') this.many(60, () => ({ x: x + R(-1, 1) * sp, y: y + R(-1, 1) * sp, vx: R(-2, 2) * s, vy: R(-5, -1) * s, g: 3 * s, k: PT.leaf, c: pick([[0.4, 0.9, 0.2], [0.75, 1, 0.35], [1, 0.6, 0.8]]), s0: 0.05 * s, s1: R(0.3, 0.55) * s, life: R(0.8, 1.6), rot: R(0, 6), vr: R(-5, 5), swirl: R(-3, 3), delay: R(0, 0.2) })); // selva
    else if (key === '13') { cloud([0.85, 0.94, 1], 7, PT.smoke, { a: 0.2, swirl: 5 }); this.many(60, () => ({ x, y, vx: R(-9, 9) * s, vy: R(-9, 9) * s, drag: 1.6, k: pick([PT.ice, PT.star]), c: [0.8, 0.95, 1], s0: R(0.2, 0.5) * s, s1: 0.1 * s, life: R(0.7, 1.4), rot: R(0, 6), vr: 5, swirl: 4, glow: Math.random() < 0.5 })); } // nevasca
    else if (key === '23') cloud([0.86, 0.68, 0.4], 46, PT.smoke, { swirl: 5, a: 0.5 }); // areia
    // volumes próprios de cada fusão
    const V = { '00': [[9, [0.25, 0.22, 0.21], 1, 1.7], [7, [0.2, 0.18, 0.18], 1, 1.3]], 11: [[9, [0.85, 0.95, 1], 0, 1.5]], 22: [[10, [0.58, 0.45, 0.32], 0, 1.9]], 33: [], '01': [[10, [0.96, 0.98, 1], 0, 2.1], [6.5, [0.9, 0.94, 1], 0.35, 1.4]], '02': [[8, [0.2, 0.17, 0.16], 1, 1.8]], '03': [[5, [0.24, 0.21, 0.2], 1, 1.5]], 12: [[7, [0.55, 0.72, 0.5], 0, 1.4]], 13: [[6.5, [0.75, 0.88, 1], 0, 1.3]], 23: [[10.5, [0.8, 0.63, 0.42], 0, 2.1], [7, [0.7, 0.55, 0.36], 0, 1.6]] }[key];
    if (!gems) V.forEach(([w, c, heat, dur], i) => this.cloud(x + (i ? R(-1, 1) * s : 0), y - i * 0.8 * s, w * s, c, { heat, dur: dur * 0.85, dens: heat ? 0.9 : a === 3 || b === 3 ? 0.3 : 0.45, delay: 0.12 + i * 0.18 })); if (b === 3 || a === 3) this.gust(x, y, 7 * s, 0.9);
    this.mark(a, x, y, 7.5 * s, 2); this.shock(x, y, this.hues[a], 8 * s, 0.8); this.later(() => { this.shock(x, y, this.hues[b], 10.5 * s, 0.9); this.r.wave(x, y, 20, 640, 0.9); }, 170); this.linger(a, x, y, s, 3, 14); this.linger(b, x, y, s, 3, 14);
    this.flash(this.hues[a].map((v, i) => (v + this.hues[b][i]) / 2), 0.25);
  }

  // o vidro da essência estoura e solta o elemento
  burstGlass(el, x, y, s) {
    this.shock(x, y, this.hues[el], 3.8 * s, 0.45); this.glow(x, y, this.hues[el], 2.4 * s, 0.3, 0.6); this.r.wave(x, y, 7, 480, 0.4);
    this.many(14, (i, n) => { const a = (i / n) * 6.28 + R(-0.2, 0.2), v = R(3, 7) * s; return { x: x + Math.cos(a) * 0.35 * s, y: y + Math.sin(a) * 0.35 * s, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5 * s, g: 15 * s, drag: 0.8, k: PT.ice, c: pick([[1, 1, 1], [0.85, 0.95, 1], this.hues[el]]), s0: R(0.12, 0.34) * s, s1: 0.08 * s, life: R(0.4, 0.75), rot: R(0, 6), vr: R(-11, 11), a: 0.9 }; });
  }
  // rastro da essência em voo: a matéria do elemento, solta no ar
  flight(el, x, y, vx, vy, s) {
    this.light(x, y, this.hues[el], 2.6 * s, 0.5, 0.22); const back = () => ({ x: x + R(-0.25, 0.25) * s, y: y + R(-0.25, 0.25) * s, vx: -vx * R(0.02, 0.14) + R(-0.8, 0.8) * s, vy: -vy * R(0.02, 0.14) + R(-0.8, 0.8) * s });
    if (this.gem(el)) this.many(4, (i) => ({ ...back(), k: i % 2 ? PT.star : PT.ice, glow: i % 2 === 1, c: pick(this.pal(el)), s0: R(0.16, 0.36) * s, s1: 0.05 * s, life: R(0.3, 0.6), rot: R(0, 6), vr: R(-9, 9) }));
    else if (el === 0) { this.many(4, () => ({ ...back(), k: PT.flame, c: [1, 0.75, 0.25], c1: [0.9, 0.12, 0.02], s0: R(0.4, 0.75) * s, s1: 0.15 * s, life: R(0.25, 0.5), glow: true, a: 0.32, rot: R(0, 6) })); if (Math.random() < 0.4) this.many(1, () => ({ ...back(), k: PT.smoke, c: [0.25, 0.23, 0.22], s0: 0.4 * s, s1: 1.1 * s, life: 0.8, a: 0.3, rot: R(0, 6) })); }
    else if (el === 1) this.many(4, () => ({ ...back(), k: PT.drop, align: true, g: 9 * s, c: pick(PAL[1]), s0: R(0.12, 0.3) * s, s1: 0.06 * s, life: R(0.3, 0.6) }));
    else if (el === 2) this.many(2, () => ({ ...back(), k: pick([PT.leaf, PT.shard]), g: 4 * s, c: pick(PAL[2]), s0: R(0.14, 0.32) * s, s1: 0.1 * s, life: R(0.4, 0.8), rot: R(0, 6), vr: R(-7, 7) }));
    else this.many(3, () => ({ ...back(), k: PT.smoke, c: [0.92, 0.9, 1], s0: 0.35 * s, s1: 1 * s, life: R(0.35, 0.6), a: 0.28, swirl: R(-6, 6), rot: R(0, 6) }));
  }
  // poder: o elemento desaba do céu sobre a casa escolhida (a explosão vem em seguida, em `bomb`)
  strike(el, x, y, s, T) {
    const h = 7.5 * s, side = el === 3 ? 0 : R(-1.6, 1.6) * s, x0 = x + side, y0 = y - h, vx = -side / T, vy = h / T; this.dim(0.5); this.aura(this.hues[el], 0.6);
    if (this.gem(el) || (this.mat[el] && el)) this.r.addFx({ kind: 'burst', el: this.sig(el), x: x0, y: y0, w: 4.4 * s, h: 4.4 * s, dur: T * 1.25, e0: 0, color: this.hues[el], vx, vy });
    else if (el === 3) this.r.addFx({ kind: 'burst', el: 3, x: x0, y: y0, w: 4.6 * s, h: 4.6 * s, dur: T + 0.35, e0: 0, color: this.hues[3], vx, vy });
    else for (const [k, w] of [[0, 3.2], [0.09, 2.2]]) this.r.addFx({ kind: 'burst', el: 5, x: x0 - vx * k, y: y0 - vy * k, w: w * s, h: w * s, rot: 0, dur: T + 0.3 + k, e0: el === 0 ? 1.1 : 0, e1: el === 1 ? 0.6 : 1, color: [[0.3, 0.26, 0.25], [0.8, 0.93, 1], [0.6, 0.47, 0.34]][el], vx, vy });
    if (this.gem(el)) for (let i = 0; i < 9; i++) this.later(() => this.chips(el, x0 + ((x - x0) * i) / 9, y0 + ((y - y0) * i) / 9, s, 4, 0.5), (i / 9) * T * 1000);
    else for (let i = 0; i < 9; i++) this.many(4, () => { const k = i / 9; return { x: x0 + (x - x0) * k + R(-0.4, 0.4) * s, y: y0 + (y - y0) * k, vx: vx * 0.25 + R(-1, 1) * s, vy: vy * 0.3, delay: k * T, drag: 1.5, k: [PT.flame, PT.drop, PT.shard, PT.spark][el], align: el === 1 || el === 3, rot: R(0, 6), vr: R(-9, 9), c: el === 0 ? [1, 0.78, 0.3] : pick(this.pal(el)), c1: el === 0 ? [0.9, 0.12, 0] : null, s0: R(0.22, 0.6) * s, s1: 0.1 * s, life: R(0.3, 0.6), glow: el === 0 || el === 3, a: el === 0 ? 0.5 : 0.9 }; });
    this.later(() => { this.shock(x, y, this.hues[el], 9 * s, 0.75); this.mark(el, x, y, 5.6 * s, 2); if (el > 1 || this.gem(el)) this.matter(el, x, y, 6.4 * s, { dur: 1.25 }); this.shake(15); this.punch(0.035); this.r.wave(x, y, 18, 680, 0.9); this.light(x, y, this.hues[el], 7 * s, 2, 0.9);
      if (this.gem(el)) this.chips(el, x, y, s, 26, 1.7);
      else if (el === 2) this.many(22, () => ({ x, y, vx: R(-8, 8) * s, vy: R(-11, -2) * s, g: 24 * s, drag: 0.3, k: pick([PT.shard, PT.shard2]), c: pick(PAL[2]), s0: R(0.2, 0.6) * s, s1: 0.2 * s, life: R(0.6, 1.1), rot: R(0, 6), vr: R(-10, 10) }));
      if (el === 1) this.many(30, () => ({ x: x + R(-0.6, 0.6) * s, y, vx: R(-7, 7) * s, vy: R(-12, -3) * s, g: 22 * s, drag: 0.4, k: PT.drop, align: true, c: pick(PAL[1]), s0: R(0.14, 0.42) * s, life: R(0.5, 1) }));
    }, T * 1000);
  }
  // luz que emana da peça radiante; quanto menos jogadas restam, mais inquieta
  radiant(x, y, s, left) {
    const pu = 0.75 + 0.25 * Math.sin(this.r.time * (left < 2 ? 14 : 4)); this.emit({ x, y, c: [1, 0.78, 0.32], s0: 2.1 * s * pu, s1: 2.1 * s * pu, life: 0.034, glow: true, a: 0.55, drag: 0 });
    if (Math.random() < 0.03) this.light(x, y, [1, 0.8, 0.4], 2.6 * s, 0.6, 0.7);
    if (Math.random() < 0.2) { const a = R(0, 6.28); this.emit({ x: x + Math.cos(a) * 0.42 * s, y: y + Math.sin(a) * 0.42 * s, vx: Math.cos(a) * 0.5 * s, vy: Math.sin(a) * 0.5 * s - 0.6 * s, k: PT.dot, c: [1, 0.92, 0.65], c1: [1, 0.55, 0.1], s0: R(0.05, 0.11) * s, s1: 0, life: R(0.5, 0.9), glow: true, swirl: R(-2, 2), drag: 0.5 }); }
  }

  blockerHit(kind, x, y, s, broke, el = 4) {
    if (kind === 'seal') { // o símbolo se solta em luz e a laje se parte
      const c = this.hues[Math.min(el, 3)] ?? [1, 0.85, 0.5]; this.glow(x, y, c, 2.6 * s, 0.45, 0.9); this.light(x, y, c, 3 * s, 1.1, 0.4);
      this.many(16, (i, n) => { const a = (i / n) * 6.28, v = R(2.5, 5.5) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.6, k: i % 2 ? PT.star : PT.ice, glow: i % 2 === 1, c, c1: [1, 1, 1], s0: R(0.16, 0.38) * s, s1: 0.05 * s, life: R(0.45, 0.85), rot: R(0, 6), vr: R(-9, 9) }; });
      return this.many(10, () => ({ x, y, vx: R(-4, 4) * s, vy: R(-6, 0) * s, g: 18 * s, drag: 0.4, k: PT.shard, c: pick([[0.95, 0.75, 0.35], [0.3, 0.31, 0.42]]), s0: R(0.14, 0.36) * s, s1: 0.08 * s, life: R(0.5, 0.85), rot: R(0, 6), vr: R(-10, 10) }));
    }
    const n = broke ? 1.6 : 0.8;
    if (kind === 'ice') this.many(12 * n, () => ({ x: x + R(-0.3, 0.3) * s, y: y + R(-0.3, 0.3) * s, vx: R(-4, 4) * s, vy: R(-5, 1) * s, g: 16 * s, drag: 0.5, k: PT.ice, c: pick([[0.7, 0.92, 1], [1, 1, 1], [0.45, 0.75, 1]]), s0: R(0.15, 0.42) * s, s1: 0.1 * s, life: R(0.45, 0.8), rot: R(0, 6), vr: R(-10, 10), a: 0.95 }));
    else if (kind === 'stone') { this.many(12 * n, () => ({ x: x + R(-0.3, 0.3) * s, y: y + R(-0.3, 0.3) * s, vx: R(-4, 4) * s, vy: R(-5, 1) * s, g: 20 * s, drag: 0.4, k: PT.shard, c: pick([[0.75, 0.72, 0.7], [0.55, 0.52, 0.52]]), s0: R(0.12, 0.45) * s, s1: 0.1 * s, life: R(0.45, 0.8), rot: R(0, 6), vr: R(-10, 10) })); this.many(3, () => ({ x, y, vx: R(-1, 1) * s, k: PT.smoke, c: [0.5, 0.47, 0.5], s0: 0.6 * s, s1: 1.8 * s, life: 0.9, a: 0.5, rot: R(0, 6) })); if (broke && !this.crowded()) this.cloud(x, y, 2.8 * s, [0.6, 0.57, 0.55], { dens: 0.7, dur: 0.8 }); }
    else if (kind === 'lava') { this.many(8 * n, () => ({ x, y, vx: R(-3, 3) * s, vy: R(-6, -1) * s, g: 13 * s, k: PT.dot, c: [1, 0.7, 0.2], c1: [0.7, 0.05, 0], s0: R(0.12, 0.3) * s, life: R(0.5, 0.9), glow: true })); this.many(6 * n, () => ({ x: x + R(-0.3, 0.3) * s, y, vy: R(-2.4, -1) * s, vx: R(-0.6, 0.6) * s, k: PT.smoke, c: [0.92, 0.93, 0.96], s0: 0.4 * s, s1: 1.3 * s, life: R(0.6, 1.1), a: 0.45, vr: 1 })); }
    else if (kind === 'fog') this.many(9 * n, (i) => { const a = i * 0.7; return { x, y, vx: Math.cos(a) * 3 * s, vy: Math.sin(a) * 3 * s, drag: 2, k: PT.smoke, c: [0.85, 0.8, 0.96], s0: 0.7 * s, s1: 1.4 * s, life: 0.7, a: 0.5, swirl: 4 }; });
  }
  rune(x, y, s) { this.many(8, () => ({ x: x + R(-0.45, 0.45) * s, y: y + R(-0.45, 0.45) * s, vy: R(-2.6, -0.8) * s, k: PT.star, c: [1, 0.82, 0.35], s0: R(0.2, 0.5) * s, life: R(0.5, 1), glow: true, drag: 0.5 })); this.glow(x, y, [1, 0.75, 0.3], 1.8 * s, 0.4, 0.7); }
  // vitória: o elemento irrompe do chão com a própria matéria (nada de fogos de artifício nem confete de papel)
  triumph(el, x, y, s) {
    const c = this.hues[el], up = (v0, v1, side = 2.4) => ({ x: x + R(-0.5, 0.5) * s, y, vx: R(-side, side) * s, vy: -R(v0, v1) * s, delay: R(0, 0.45), rot: R(0, 6), vr: R(-8, 8) });
    this.r.addFx({ kind: 'burst', el: this.sig(el), x, y: y - 1.6 * s, w: 5.6 * s, h: 5.6 * s, dur: 1.4, e0: 1, color: c }); this.matter(el, x, y - 1.2 * s, 5 * s, { dur: 1.2 });
    this.light(x, y - s, c, 6 * s, 1.5, 0.9); this.shock(x, y, c, 5.5 * s, 0.7); this.mark(el, x, y, 4 * s, 1.8); this.linger(el, x, y, s, 1.6, 12); this.kick(0, -6); this.shake(6); this.r.wave(x, y, 9, 560, 0.7);
    if (this.gem(el)) this.many(34, () => ({ ...up(5, 15), k: PT.ice, c: pick(this.pal(el)), s0: R(0.16, 0.44) * s, s1: 0.06 * s, life: R(0.8, 1.5), g: 13 * s }));
    else if (this.mat[el] && el) { this.popMat(el, x, y, s, 2); this.craft(el, x, y - 1.4 * s, 7 * s, 1); this.many(30, () => ({ ...up(6, 15), ...(el === 3 ? { k: PT.ice, c: pick([[0.72, 0.45, 1], [0.95, 0.85, 1], [0.48, 0.2, 0.85]]), s0: R(0.16, 0.42) * s, s1: 0.06 * s, g: 13 * s } : this.bit(el, s * 1.2)), life: R(0.7, 1.3) })); }
    else if (el === 0) { this.many(46, () => ({ ...up(5, 13, 1.1), drag: 1, k: PT.flame, c: [1, 0.75, 0.25], c1: [0.9, 0.1, 0], s0: R(0.5, 1.1) * s, s1: 0.15 * s, life: R(0.6, 1.2), glow: true, a: 0.45 })); this.many(26, () => ({ ...up(3, 11, 3), drag: 0.8, k: PT.dot, c: [1, 0.85, 0.4], c1: [1, 0.2, 0], s0: R(0.06, 0.14) * s, s1: 0, life: R(1, 2), glow: true, swirl: R(-2, 2) })); } // labareda e brasas
    else if (el === 1 && this.forms[1] === 1) this.many(44, (i) => ({ ...up(5, 14), k: i % 3 ? PT.ice : PT.dot, c: pick([[0.7, 0.92, 1], [1, 1, 1], [0.35, 0.7, 1]]), s0: (i % 3 ? R(0.16, 0.46) : R(0.06, 0.15)) * s, s1: 0.05 * s, life: R(0.8, 1.5), g: (i % 3 ? 13 : 5) * s })); // lascas de gelo e neve
    else if (el === 1) this.many(64, () => ({ ...up(7, 16, 2.6), k: Math.random() < 0.8 ? PT.drop : PT.bubble, align: true, c: pick(PAL[1]), s0: R(0.14, 0.44) * s, s1: 0.07 * s, life: R(0.8, 1.5), g: 15 * s, vr: 0 })); // gêiser
    else if (el === 2) { this.many(32, () => ({ ...up(6, 15), k: pick([PT.shard, PT.shard2]), c: pick(PAL[2]), s0: R(0.18, 0.5) * s, s1: 0.12 * s, life: R(0.8, 1.4), g: 19 * s })); this.many(26, () => ({ ...up(4, 11, 3.4), k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.8, 1, 0.35], [0.2, 0.65, 0.2]]), s0: R(0.2, 0.42) * s, s1: 0.16 * s, life: R(1.2, 2.2), g: 3 * s, drag: 1.5, swirl: R(-3, 3) })); } // rocha e folhas
    else { // redemoinho; na tempestade, raios descem até ele
      this.gust(x, y - 1.5 * s, 5.5 * s, 1.2); this.many(44, (i) => { const a = i * 0.55, q = 0.4 + i * 0.045; return { ...up(3, 9, 1), x: x + Math.cos(a) * q * s, vx: -Math.sin(a) * 6 * s, drag: 0.7, swirl: 4, k: i % 2 ? PT.feather : PT.wisp, c: pick(PAL[3]), s0: R(0.25, 0.6) * s, life: R(0.9, 1.7), a: 0.6 }; });
      if (this.forms[3] === 1) for (let i = 0; i < 3; i++) this.later(() => this.bolt(x + R(-2, 2) * s, y - 8 * s, x + R(-0.6, 0.6) * s, y, s * 1.2, [0.8, 0.7, 1]), i * 190);
    }
  }
  // depois da vitória a matéria dos elementos fica no ar: brasas sobem, gotas ou neve e folhas caem, plumas vagam
  drift(main, w, h) {
    const soft = (o) => ({ x: R(0, w), y: R(-0.3, 0.1) * h, vx: R(-30, 30), vy: R(60, 170), drag: 0.3, life: R(2.4, 4), rot: R(0, 6), vr: R(-3, 3), swirl: R(-1.2, 1.2), fadeIn: 0.1, ...o });
    this.many(80, (i) => {
      const el = i % 2 ? main : (i >> 1) % 4, cut = this.gem(el) || (this.mat[el] && el % 2) || (el === 1 && this.forms[1] === 1 && i % 3 === 0);
      if (cut) return soft({ k: PT.ice, c: el === 1 ? [0.8, 0.93, 1] : this.hues[el], s0: R(5, 11), s1: 4, g: 40 });
      if (el === 0) return soft({ y: h * R(0.85, 1.1), vy: -R(110, 260), k: PT.dot, c: [1, 0.85, 0.4], c1: [1, 0.2, 0], s0: R(4, 9), s1: 0, glow: true });
      if (el === 1) return this.forms[1] === 1 ? soft({ k: PT.dot, c: [0.92, 0.97, 1], s0: R(4, 8), s1: 3 }) : soft({ vx: 0, vy: R(220, 420), g: 120, k: PT.drop, align: true, swirl: 0, vr: 0, c: pick(PAL[1]), s0: R(8, 15), s1: 7, life: R(1.6, 2.6) });
      if (el === 2) return soft({ k: PT.leaf, c: pick([[0.5, 0.9, 0.2], [0.8, 1, 0.35], [0.2, 0.65, 0.2]]), s0: R(11, 19), s1: 10 });
      return soft({ vx: R(-90, 90), k: PT.feather, c: pick([[1, 1, 1], [0.82, 0.74, 1]]), s0: R(12, 21), s1: 11 });
    });
  }

  // acontecimentos do cenário, de tempos em tempos
  worldEvent(world, w, h) {
    if (world === 0) { const cx = R(0.1, 0.9) * w; this.rays(cx, -20, [1, 0.9, 0.5], w * 1.6, 2.4); this.many(26, () => ({ x: cx + R(-130, 130), y: R(0.5, 1) * h, vx: R(-25, 25), vy: R(-75, -20), drag: 0.2, swirl: R(-1.5, 1.5), c: [0.85, 1, 0.45], s0: 5, s1: 15, life: R(2, 4), glow: true, fadeIn: 0.8 })); }
    else if (world === 1) { const cx = R(0.1, 0.9) * w; this.many(34, () => ({ x: cx + R(-34, 34), y: h + R(0, 160), vx: R(-14, 14), vy: R(-260, -120), drag: 0.1, swirl: R(-0.5, 0.5), k: PT.bubble, c: [0.8, 0.97, 1], s0: R(6, 26), s1: R(12, 32), life: R(2.5, 4.5), a: 0.7 })); }
    else if (world === 2) { const x = R(0.1, 0.9) * w; this.many(30, (i) => ({ x: -40, y: R(0.1, 0.9) * h, vx: R(260, 560), vy: R(-30, 30), drag: 0, k: i % 3 ? PT.spark : PT.feather, align: true, c: [1, 1, 1], s0: R(14, 46), s1: 14, life: R(1.4, 3), a: 0.45, glow: i % 3 > 0, delay: R(0, 1) })); this.rays(x, 0, [1, 0.88, 0.75], w * 1.5, 2); }
    else { const x = R(0.35, 0.65) * w, y = h * 0.44; this.glow(x, y, [1, 0.45, 0.1], w * 0.8, 0.8, 0.4); this.many(40, () => ({ x, y, vx: R(-150, 150), vy: R(-420, -160), g: 300, drag: 0.2, k: PT.flame, c: [1, 0.75, 0.3], c1: [0.8, 0.1, 0], s0: R(8, 26), s1: 4, life: R(1.2, 2.4), glow: true })); this.aura([1, 0.3, 0.05], 0.4); }
  }

  // partículas de ambiente de cada mundo
  ambient(world, dt, w, h) {
    if (world > 3) return; // a abertura tem poeira de luz no próprio cenário
    this.eventT -= dt; if (this.eventT < 0) { this.eventT = R(7, 13); this.worldEvent(world, w, h); }
    this.amb += dt * 7 * this.density;
    while (this.amb > 1) {
      this.amb--;
      const x = R(0, w), base = { life: R(4, 7), fadeIn: 1, drag: 0, swirl: 0 };
      if (world === 0) this.emit(Math.random() < 0.4 ? { ...base, x, y: -20, vx: R(-20, 20), vy: R(25, 50), k: PT.leaf, c: pick([[0.6, 0.85, 0.3], [0.9, 0.8, 0.3]]), s0: 14, s1: 12, rot: R(0, 6), vr: R(-2, 2), swirl: R(-0.8, 0.8), a: 0.8 } : { ...base, x, y: R(0.3, 1) * h, vx: R(-15, 15), vy: R(-22, -5), c: [1, 0.95, 0.5], s0: 5, s1: 13, glow: true, a: 0.8, swirl: R(-1, 1) });
      else if (world === 1) this.emit({ ...base, x, y: h + 20, vx: R(-8, 8), vy: R(-90, -35), k: PT.bubble, c: [0.75, 0.95, 1], s0: R(6, 20), s1: R(10, 24), a: 0.55, swirl: R(-0.5, 0.5) });
      else if (world === 2) this.emit(Math.random() < 0.5 ? { ...base, x: -30, y: R(0, h), vx: R(70, 170), vy: R(-14, 14), k: PT.feather, c: [1, 1, 1], s0: 15, s1: 13, rot: R(0, 6), vr: R(-1.5, 1.5), a: 0.7, swirl: R(-0.4, 0.4) } : { ...base, x, y: R(0, h), vx: 30, k: PT.star, c: [1, 1, 1], s0: 12, s1: 2, glow: true, a: 0.7, life: 2 });
      else this.emit({ ...base, x, y: h + 10, vx: R(-20, 20), vy: R(-130, -45), k: PT.dot, c: [1, 0.7, 0.25], c1: [1, 0.15, 0], s0: R(2.5, 6), s1: 1, glow: true, swirl: R(-1.6, 1.6) });
    }
  }

  update(dt) {
    if (this.queue.length) { const due = this.queue; this.queue = []; for (const k of due) if ((k.t -= dt) <= 0) k.fn(); else this.queue.push(k); }
    for (const c of this.comets) {
      c.t += dt; if (c.t < 0) continue;
      const k = Math.min(1, c.t / c.dur), e = k * k * (3 - 2 * k), a = (1 - e) ** 2, b = 2 * e * (1 - e), d = e * e;
      const x = a * c.x0 + b * c.mx + d * c.x1, y = a * c.y0 + b * c.my + d * c.y1;
      this.emit({ x, y, c: c.c, s0: 24, s1: 2, life: 0.32, glow: true, a: 0.75 }); this.emit({ x, y, c: [1, 1, 1], s0: 10, s1: 1, life: 0.14, glow: true });
      if (Math.random() < 0.5) this.emit({ x, y, vx: R(-30, 30), vy: R(-30, 30), k: PT.star, c: c.c, s0: R(8, 17), life: 0.5, glow: true });
      if (k >= 1) { c.dead = true; this.ring(c.x1, c.y1, c.c, 14, 62, 0.35, 0.8); this.many(6, () => ({ x: c.x1, y: c.y1, vx: R(-130, 130), vy: R(-130, 130), k: PT.star, c: c.c, s0: R(10, 20), life: 0.4, glow: true, drag: 4 })); c.done?.(); }
    }
    this.comets = this.comets.filter((c) => !c.dead);
    for (const l of this.lights) l.t += dt; this.lights = this.lights.filter((l) => l.t < l.life); this.shade *= Math.exp(-dt * 3.2);
    for (const f of this.frags) { f.t += dt; f.vy += f.g * dt; f.vx *= Math.exp(-dt); f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; } this.frags = this.frags.filter((f) => f.t < f.life);
    const out = [];
    for (const p of this.p) {
      if (p.delay > 0) { p.delay -= dt; out.push(p); continue; }
      p.t += dt; if (p.t >= p.life) continue;
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + p.g * dt;
      if (p.swirl) { const a = p.swirl * dt, c = Math.cos(a), s = Math.sin(a), vx = p.vx * c - p.vy * s; p.vy = p.vx * s + p.vy * c; p.vx = vx; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; out.push(p);
    }
    this.p = out;
    this.shakeAmt *= Math.exp(-dt * 6); if (this.shakeAmt < 0.2) this.shakeAmt = 0;
    // tremor contínuo (ondas somadas), não sorteio por quadro: pesa em vez de chiar
    this.st += dt; const q = this.st, f = Math.exp(-dt * 11), m = this.shakeAmt; this.kx *= f; this.ky *= f;
    this.r.shakeX = m * (0.6 * Math.sin(q * 57) + 0.4 * Math.sin(q * 91 + 1.3)) + this.kx; this.r.shakeY = m * (0.6 * Math.sin(q * 63 + 2.1) + 0.4 * Math.sin(q * 103)) + this.ky;
  }

  draw(A, G) {
    const uv = this.r.puv;
    for (const p of this.p) {
      if (p.delay > 0) continue;
      const k = p.t / p.life, s = p.s0 + (p.s1 - p.s0) * k; if (s <= 0) continue;
      let a = p.a * (p.k === PT.ring ? 1 - k : Math.min(1, (1 - k) * 2.2)); if (p.fadeIn) a *= Math.min(1, p.t / p.fadeIn);
      const c = p.c, d = p.c1 || c, r = (c[0] + (d[0] - c[0]) * k) * a, g = (c[1] + (d[1] - c[1]) * k) * a, b = (c[2] + (d[2] - c[2]) * k) * a;
      const rot = p.align ? Math.atan2(p.vy, p.vx) + (p.k === PT.drop ? -Math.PI / 2 : Math.PI / 2) : p.rot;
      (p.glow ? G : A).add(p.x, p.y, s, s, uv[p.img], r, g, b, a, rot);
    }
  }
}
