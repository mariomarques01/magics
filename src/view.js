// Representação visual do tabuleiro: recebe as fases da lógica e as anima.
import { PRISM, RELIC } from './core/board.js';
import { play } from './audio.js';
import { COLORS } from './gfx/effects.js';

// jeito de cada elemento em repouso (elemento:forma): [balanço, estica, sobe e desce, ritmo]
const LIFE = {
  '0:0': [0.02, 0.035, 0, 6.2], '0:1': [0.05, 0.02, 0, 1.5], '0:2': [0.03, 0, 0.012, 1.3], '0:3': [0, 0.018, 0, 2.2],
  '1:0': [0.02, 0.035, 0, 3.4], '1:1': [0.06, 0, 0.01, 1.1], '1:2': [0.02, 0.012, 0.012, 1.6], '1:3': [0.02, 0, 0, 1],
  '2:0': [0.015, 0.01, 0, 1.2], '2:1': [0.015, 0.008, 0, 1.2], '2:2': [0.07, 0.012, 0.01, 1.7], '2:3': [0.02, 0, 0, 1.1],
  '3:0': [0.05, 0.025, 0.012, 3], '3:1': [0.02, 0.02, 0.03, 1.8], '3:2': [0.07, 0, 0.022, 1.5], '3:3': [0.025, 0, 0.016, 1.4],
};
// corpo de cada elemento: [quanto amassa ao pousar, quantas vezes balança, duração, jeito de sumir]
const BODY = {
  '0:0': [1.1, 2, 1, 'flame'], '0:1': [0.7, 2, 0.9, 'flame'], '0:2': [0.4, 3, 0.7, 'crack'], '0:3': [0.45, 2, 0.8, 'flame'],
  '1:0': [1.5, 4, 1.5, 'splash'], '1:1': [0.35, 4, 0.8, 'crack'], '1:2': [1.3, 3, 1.4, 'spin'], '1:3': [0.2, 5, 0.7, 'crack'],
  '2:0': [0.6, 1.5, 0.75, 'crack'], '2:1': [0.35, 3, 0.7, 'crack'], '2:2': [0.9, 3, 1.3, 'spin'], '2:3': [0.5, 2, 0.8, 'crack'],
  '3:0': [1.2, 2, 1.5, 'spin'], '3:1': [1.3, 2, 1.4, 'jolt'], '3:2': [1, 3, 1.5, 'spin'], '3:3': [0.35, 4, 0.8, 'crack'],
};
const SOFT = [1, 3, 1, ''];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const x01 = (x, w) => (w > 1 ? x / (w - 1) : 0.5);
export const ease = {
  lin: (k) => k,
  out: (k) => 1 - (1 - k) ** 3,
  inOut: (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2),
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
};
// queda acelerada: ticks percorridos em função do tempo
const ticksAt = (t) => t * 11 + t * t * 13;
const timeFor = (n) => (-11 + Math.sqrt(121 + 52 * n)) / 26;

// formas de matéria sólida, que se quebram em cacos (elemento:forma)
const SOLID = new Set(['0:2', '1:1', '2:0', '2:1', '2:2']);

export class BoardView {
  constructor(r, fx) { this.r = r; this.fx = fx; this.tasks = []; this.sprites = new Map(); this.cells = []; this.board = null; this.clock = 0; this.pop = 1; }

  attach(board, tint) {
    this.board = board; this.tint = tint; this.tasks = []; this.sprites.clear(); this.selected = this.cursor = -1; this.drag = null; this.hint = null; this.marks = null; this.clock = 0; this.star = null; this.flights = 0; this.mood = this.sad = 0; this.fx.queue.length = 0;
    this.cells = board.cells.map((c) => ({ el: c.el, blocker: c.blocker, hp: c.hp, fog: c.fog, rune: c.rune, void: c.void, hit: 0, grow: 0, glow: 0, gc: null }));
    board.cells.forEach((c, i) => {
      const [x, y] = board.xy(i), C = this.cells[i];
      if (c.blocker || c.fog) this.tween(0.3, (k) => { C.grow = ease.back(k); }, 0.05 + (x + y) * 0.022); else C.grow = 1;
      if (!c.piece) return;
      // as peças chovem no tabuleiro, de baixo para cima (`drop` só desloca o desenho: já dá para jogar)
      const s = this.sprite(c.piece, i), H = y + 1.5; s.drop = -H; s.a = 0;
      this.tween(0.3, (k) => { s.drop = -H * (1 - k * k); s.a = clamp(k * 3); s.sy = 1.12; s.sx = 0.92; if (k === 1) { this.settle(s, 0.45); if ((x + y) % 2) this.fx.land(s.type, this.px(s.x), this.py(s.y), this.cs, 0.3); } }, 0.1 + (board.h - 1 - y) * 0.035 + x * 0.022);
    });
    // uma onda de luz atravessa as casas e apresenta o tabuleiro
    board.cells.forEach((c, i) => { if (!c.void) { const [x, y] = board.xy(i); this.at(0.62 + (x + board.h - y) * 0.028, () => this.shine(i, c.piece && c.piece.type < 4 ? this.fx.hues[c.piece.type] : COLORS[5], 0.4)); } });
    this.tray = 0; this.tween(0.4, (k) => { this.tray = k; });
  }
  detach() { this.board = null; this.sprites.clear(); this.tasks = []; this.r.setTray(null); }

  sprite(p, i) {
    const [x, y] = this.board.xy(i);
    const s = { id: p.id, type: p.type, special: p.special, x, y, scale: 1, sx: 1, sy: 1, rot: 0, a: 1, flash: 0, z: 0, drop: 0, lift: 0, ph: (p.id * 2.399) % 6.283 };
    this.sprites.set(p.id, s); return s;
  }
  px(x) { return this.ox + (x + 0.5) * this.cs; }
  py(y) { return this.oy + (y + 0.5) * this.cs; }
  cellAt(px, py) { const x = Math.floor((px - this.ox) / this.cs), y = Math.floor((py - this.oy) / this.cs); return this.board ? this.board.idx(x, y) : -1; }

  // ---------- tempo ----------
  at(t, fn) { this.tasks.push({ t: this.clock + t, fn }); }
  tween(dur, fn, delay = 0) { this.tasks.push({ t: this.clock + delay, dur, tick: fn }); }
  // casa acesa: a luz fica no chão e se apaga
  shine(i, c, a) { const C = this.cells[i]; if (C && !C.void && a >= C.glow) { C.glow = a; C.gc = c; } }
  kind(el) { return el + ':' + (this.fx.mat[el] ? 3 : this.fx.forms[el]); } // os materiais têm corpo próprio
  // assenta depois da queda (p: força, 0 a 1): água treme como gelatina, pedra e aço quase não cedem, o ar pousa devagar
  settle(s, p) {
    const [amp, n, d, out] = BODY[this.kind(s.type)] ?? SOFT, A = (0.15 + 0.24 * p) * amp, id = (s.mv = (s.mv ?? 0) + 1), hard = out === 'crack' && !this.fx.calm ? 0.09 * p * (s.ph > 3.1 ? 1 : -1) : 0;
    this.tween((0.26 + 0.12 * p) * d, (q) => { if (s.mv !== id) return; const w = Math.sin(q * n * Math.PI) * (1 - q) ** 2, b = Math.min(0.3, w * A); s.sy = 1 - b; s.sx = 1 + b * 0.8; if (hard) s.rot = Math.sin(q * 12.57) * (1 - q) ** 2 * hard; });
  }
  // derrota: as peças perdem a luz e murcham; com mais jogadas, reacendem
  gloom(on) { this.sad = on ? 1 : 0; }
  // onda de choque: afasta as peças em volta, que voltam como molas (raio em casas)
  push(x, y, power, radius, axis) {
    if (this.fx.calm) return;
    for (const s of this.sprites.values()) {
      let dx = s.x - x, dy = s.y - y; if (axis === 'h') dx = 0; else if (axis === 'v') dy = 0; // feixe: só para os lados
      const d = Math.hypot(dx, dy); if (d < 0.2 || d > radius) continue; const k = (power * (1 - d / radius)) / d; s.vx = (s.vx ?? 0) + dx * k; s.vy = (s.vy ?? 0) + dy * k; s.vr = (s.vr ?? 0) + (dx - dy) * k * 0.5;
    }
  }
  wait(t) { return new Promise((res) => this.at(t, res)); }
  update(dt) {
    this.clock += dt;
    const due = this.tasks; this.tasks = [];
    const keep = [];
    for (const k of due) {
      if (this.clock < k.t) { keep.push(k); continue; }
      if (k.fn) { k.fn(); continue; }
      const f = clamp((this.clock - k.t) / k.dur); k.tick(f); if (f < 1) keep.push(k);
    }
    this.tasks = keep.concat(this.tasks);
    for (const c of this.cells) { c.hit *= Math.exp(-dt * 9); c.glow *= Math.exp(-dt * 4.2); }
    this.mood += (this.sad - this.mood) * Math.min(1, dt * 7);
    const h = Math.min(dt, 0.033), held = this.selected >= 0 ? this.board?.cells[this.selected]?.piece?.id : null;
    for (const s of this.sprites.values()) { const up = s.id === held || (this.drag && s.id === this.board.cells[this.drag.i].piece?.id) ? 1 : 0; if (up || s.lift > 0.001) s.lift += (up - s.lift) * Math.min(1, dt * 16); }
    // sinais de vida: poucos no tabuleiro todo, mais na peça que o dedo segura; param enquanto há golpes no ar
    if (!this.fx.calm && !this.sad && this.r.fx.length < 3) for (const s of this.sprites.values()) if (s.type < 4 && s.a === 1 && Math.random() < dt * this.fx.density * (s.lift > 0.5 ? 7 : 0.11)) this.fx.breath(s.type, this.px(s.x), this.py(s.y), this.cs);
    for (const s of this.sprites.values()) if (s.vx !== undefined) {
      for (const [p, v] of [['ox', 'vx'], ['oy', 'vy'], ['or', 'vr']]) { s[v] = (s[v] - (s[p] ?? 0) * 420 * h) * Math.exp(-h * 15); s[p] = Math.max(-0.42, Math.min(0.42, (s[p] ?? 0) + s[v] * h)); }
      if (Math.abs(s.ox) + Math.abs(s.oy) + Math.abs(s.vx) + Math.abs(s.vy) < 0.01) { s.vx = undefined; s.ox = s.oy = s.or = 0; }
    }
  }

  // ---------- layout ----------
  layout(rect) {
    if (!this.board) return;
    const { w, h } = this.board;
    this.cs = Math.floor(Math.min((rect.width - 14) / w, (rect.height - 14) / h, 92));
    this.ox = Math.round(rect.left + (rect.width - this.cs * w) / 2); this.oy = Math.round(rect.top + (rect.height - this.cs * h) / 2);
    this.drawTray();
  }
  drawTray() {
    const { w, h } = this.board, cs = this.cs, pad = 14, dpr = Math.min(devicePixelRatio || 1, 2);
    const c = document.createElement('canvas'); c.width = (w * cs + pad * 2) * dpr; c.height = (h * cs + pad * 2) * dpr;
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(pad, pad);
    const solid = (x, y) => { const i = this.board.idx(x, y); return i >= 0 && !this.cells[i].void; };
    const shape = (inf, rad) => {
      const p = new Path2D();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!solid(x, y)) continue;
        const L = solid(x - 1, y), Rr = solid(x + 1, y), U = solid(x, y - 1), D = solid(x, y + 1);
        p.roundRect(x * cs - inf, y * cs - inf, cs + inf * 2, cs + inf * 2, [L || U ? 0 : rad, Rr || U ? 0 : rad, Rr || D ? 0 : rad, L || D ? 0 : rad]);
      }
      return p;
    };
    const [a, b] = this.tint;
    const gold = g.createLinearGradient(0, 0, w * cs * 0.6, h * cs);
    [[0, '#fff4cf'], [0.18, '#d9ab5a'], [0.42, '#8a5c22'], [0.55, '#f3d48c'], [0.78, '#a8752f'], [1, '#6d4517']].forEach(([o, c]) => gold.addColorStop(o, c));
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 13 * dpr; g.shadowOffsetY = 4 * dpr; g.fillStyle = gold; g.fill(shape(6, 15)); g.restore();
    const cut = (inf, rad, fill) => { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(shape(inf, rad)); g.globalCompositeOperation = 'source-over'; if (fill) { g.fillStyle = fill; g.fill(shape(inf, rad)); } };
    cut(4, 13, '#0a0b18'); cut(1.6, 11, gold); cut(0.8, 10, a);
    const sheen = g.createLinearGradient(0, 0, 0, h * cs); sheen.addColorStop(0, 'rgba(255,255,255,.1)'); sheen.addColorStop(0.35, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = sheen; g.fill(shape(0, 10));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) { g.fillStyle = (x + y) % 2 ? b : 'rgba(255,255,255,.035)'; g.beginPath(); g.roundRect(x * cs + 1, y * cs + 1, cs - 2, cs - 2, cs * 0.14); g.fill(); g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 1; g.stroke(); }
    this.r.setTray(c, this.ox - pad, this.oy - pad, w * cs + pad * 2, h * cs + pad * 2);
  }

  // ---------- fases ----------
  async run(ph) { this.hint = null; this.marks = null; return this['do_' + ph.k](ph); }

  // a peça acompanha o dedo e a vizinha cede o lugar
  dragTo(i, j, k) { this.drag = k > 0.02 ? { i, j, k } : null; }

  async do_swap({ a, b, ok }) {
    const k0 = this.drag?.k ?? 0; this.drag = null;
    const [ax, ay] = this.board.xy(a), [bx, by] = this.board.xy(b);
    // se ok, a lógica já trocou as peças de lugar
    const A = this.sprites.get(this.board.cells[ok ? b : a].piece.id), B = this.sprites.get(this.board.cells[ok ? a : b].piece.id);
    const go = (k) => { A.x = ax + (bx - ax) * k; A.y = ay + (by - ay) * k; B.x = bx + (ax - bx) * k; B.y = by + (ay - by) * k; A.scale = 1 + 0.16 * Math.sin(k * Math.PI); B.scale = 1 - 0.12 * Math.sin(k * Math.PI);
      const m = Math.sin(k * Math.PI), e = this.fx.calm ? 0 : m * 0.13; for (const [s, d] of [[A, 1], [B, -1]]) { const [amp, , , out] = BODY[this.kind(s.type)] ?? SOFT, q = e * Math.min(1.3, amp); s.sx = 1 + (bx !== ax ? q : -q * 0.7); s.sy = 1 + (by !== ay ? q : -q * 0.7); if (ok) s.rot = this.fx.calm ? 0 : (out === 'spin' ? 0.5 : out === 'crack' ? 0.22 : 0.08) * m * d * (bx - ax || by - ay); } }; // mole estica no caminho, duro rola, vento gira
    A.z = 1; play('swap');
    const trail = (s, d) => { if (s.type < 4 && Math.random() < 0.85) this.fx.trail(s.type, this.px(s.x), this.py(s.y), this.cs, (bx - ax) * d, (by - ay) * d); if (s.type < 4) this.fx.emit({ x: this.px(s.x), y: this.py(s.y), c: COLORS[s.type], s0: this.cs * 0.7, s1: 0, life: 0.25, glow: true, a: 0.35 }); };
    if (ok) this.tween(0.17 - k0 * 0.06, (k) => { go(k0 + (1 - k0) * ease.inOut(k)); trail(A, 1); trail(B, -1); });
    else {
      this.tween(0.3, (k) => { go(Math.max(Math.sin(k * Math.PI) * 0.62, k < 0.5 ? k0 : 0)); }); // batem, soltam faíscas e voltam dizendo não com a cabeça
      this.at(0.13, () => { play('bad'); this.fx.clash(A.type, B.type, this.px((ax + bx) / 2), this.py((ay + by) / 2), this.cs); this.fx.kick((bx - ax) * 3, (by - ay) * 3); this.tween(0.42, (k) => { A.rot = Math.sin(k * 18.85) * (1 - k) * 0.2; B.rot = -A.rot; }); });
    }
    await this.wait(ok ? 0.18 : 0.31); A.z = 0;
  }

  async do_blast(ev) {
    const cs = this.cs, fx = this.fx, X = (i) => this.px(this.board.xy(i)[0]), Y = (i) => this.py(this.board.xy(i)[1]);
    let end = 0; const until = (t) => { end = Math.max(end, t); };
    if (ev.cast) { fx.strike(ev.cast.el, X(ev.cast.i), Y(ev.cast.i), cs, 0.3); play('power', ev.cast.el); this.at(0.3, () => this.onImpact?.(0.14)); }
    if (ev.star) this.at(ev.star.t + 0.05, () => { const { i, el } = ev.star; this.star = null; fx.created(el, X(i), Y(i), cs * 0.9); fx.rays(X(i), Y(i), [1, 0.85, 0.5], 6 * cs, 0.9); this.onStar?.('got', el, X(i), Y(i)); });
    this.onBlast?.(ev);
    if (ev.combo) {
      const [p, q] = ev.combo, f = ev.fx[0];
      const cx = this.px(f.x), cy = this.py(f.y);
      if (p !== PRISM) { fx.fusion(p, q, cx, cy, cs); until(0.35); }
    }
    const merging = new Map();
    for (const c of ev.created) for (const i of c.from) merging.set(i, c.i);

    for (const f of ev.fx) this.at(f.t, () => {
      const x = this.px(f.x), y = this.py(f.y);
      if (f.kind === 'spirit') this.fly(f);
      else if (f.kind === 'supreme') {
        const { w, h } = this.board; fx.supreme(f.el, x, y, cs, w, h, f.rise, f.x, f.y); play('supreme', f.el); this.at(f.rise, () => { this.push(f.x, f.y, 16, 12); this.onImpact?.(0.2); });
        f.targets.forEach((j, k) => { if (k < 22) this.at(f.rise + k * 0.022, () => { fx.bolt(x, y, X(j), Y(j), cs, [0.78, 0.7, 1]); if (k % 3 === 0) play('zap', k); }); });
      } else if (f.kind === 'meteor') { fx.strike(f.el, this.px(f.tx), this.py(f.ty), cs, f.dur); play('power', f.el); }
      else if (f.kind === 'line') { const n = f.dir === 'h' ? this.board.w : this.board.h, o = f.dir === 'h' ? f.x : f.y; fx.beam(Math.min(f.el, 3), x, y, cs, f.dir, o, n - 1 - o); this.push(f.x, f.y, 5, 2.6, f.dir); play('beam' + Math.min(f.el, 3)); }
      else if (f.kind === 'bomb') { fx.bomb(f.el, x, y, cs, f.r); this.push(f.x, f.y, 9 + f.r * 2, f.r + 3.2); this.onImpact?.(0.1); if (f.el2 !== undefined && f.el2 !== f.el) fx.pop(f.el2, x, y, cs, 3); play('boom', f.el); }
      else if (f.kind === 'charge') { fx.bomb(f.el, x, y, cs, 1); this.push(f.x, f.y, 12, 5); play('boom', f.el); }
      else if (f.kind === 'nova') { fx.nova(x, y, cs, Math.max(this.board.w, this.board.h)); this.push(f.x, f.y, 14, 12); play('prism'); play('boom', 0); }
      else if (f.kind === 'prism') {
        play('prism'); fx.created(PRISM, x, y, cs); fx.shake(6); this.r.wave(x, y, 10, 500, 0.8);
        f.targets.forEach((j, k) => this.at(0.05 + k * f.step, () => { fx.bolt(x, y, X(j), Y(j), cs, COLORS[f.el]); play('zap', k); const c = this.board.cells[j]; const s = c.piece && this.sprites.get(c.piece.id); if (s) s.flash = 0.5; }));
      }
    });
    for (const f of ev.fx) until(f.t + (f.kind === 'spirit' ? f.dur + 0.12 : f.kind === 'supreme' ? f.rise + 1 : f.kind === 'nova' ? 1.1 : f.kind === 'prism' ? 0.35 : 0.42));

    for (const c of ev.converts) { until(c.t + 0.2); this.at(c.t, () => { const s = this.sprites.get(c.id); if (!s) return; s.special = c.special; fx.pop(Math.min(s.type, 3), X(c.i), Y(c.i), cs, 0.4); this.tween(0.3, (k) => { s.scale = 0.6 + 0.4 * ease.back(k); }); }); }

    ev.clears.forEach(({ i, piece, t, el }) => {
      const s = this.sprites.get(piece.id); if (!s) return;
      const to = merging.get(i);
      if (to !== undefined && t === 0 && !piece.special) {
        const [tx, ty] = this.board.xy(to), sx = s.x, sy = s.y; until(0.24);
        const out = fx.calm ? '' : (BODY[this.kind(piece.type)] ?? SOFT)[3], arc = out === 'spin' ? 0.55 : out === 'splash' ? 0.3 : out === 'flame' ? 0.18 : 0; // vento chega em espiral, água em arco, pedra em linha reta
        this.tween(0.17, (k) => { const e = k * k, w = Math.sin(e * Math.PI) * arc; s.x = sx + (tx - sx) * e - (ty - sy) * w; s.y = sy + (ty - sy) * e + (tx - sx) * w; if (arc > 0.5) s.rot = e * 4; if (Math.random() < 0.6) fx.trail(piece.type, this.px(s.x), this.py(s.y), cs, Math.sign(tx - sx), Math.sign(ty - sy)); s.flash = k * 0.7; s.scale = 1 - 0.3 * k; this.shine(i, fx.hues[Math.min(piece.type, 4)], 0.5 * k); if (piece.type < 4) fx.emit({ x: this.px(s.x), y: this.py(s.y), c: fx.hues[piece.type], s0: cs * 0.75, s1: 0, life: 0.22, glow: true, a: 0.4 }); if (k === 1) { this.sprites.delete(s.id); fx.pop(piece.type, X(i), Y(i), cs, 0.35); } });
      } else {
        until(t + 0.2);
        const way = fx.calm ? '' : (BODY[this.kind(piece.type)] ?? SOFT)[3]; s.mv = (s.mv ?? 0) + 1;
        this.tween(way ? 0.13 : 0.1, (k) => { s.out = way; s.ok = k; s.scale = 1 + (way ? 0.12 : 0.22) * k; s.flash = k * 0.85; if (k === 1) { this.sprites.delete(s.id); this.shine(i, fx.hues[Math.min(piece.type, 4)], 0.85); fx.pop(Math.min(piece.type, PRISM), X(i), Y(i), cs, ev.clears.length > 24 ? 0.55 : 1); if ((fx.mat[piece.type] || SOLID.has(piece.type + ':' + fx.forms[piece.type])) || piece.type === PRISM) { const f = ev.fx.reduce((b, q) => (q.t <= t + 0.01 && q.x !== undefined ? q : b), null), [cx, cy] = this.board.xy(i), d = f ? Math.hypot(cx - f.x, cy - f.y) || 1 : 1; fx.shatter(this.r.uv[piece.type === PRISM ? 'prism' : piece.type + '_0'], X(i), Y(i), cs, ev.clears.length > 24 ? 4 : 7, f ? ((cx - f.x) / d) * 6 * cs : 0, f ? ((cy - f.y) / d) * 6 * cs : 0); } if (el <= 3 && el !== piece.type) fx.pop(el, X(i), Y(i), cs, 0.35); } }, t);
      }
    });
    if (!ev.fx.length && ev.popups.length) {
      play('match', ev.chain, ev.popups[0].el);
      if (ev.chain > 0) { const c = COLORS[ev.popups[0].el]; fx.shake(Math.min(1 + ev.chain, 8)); fx.aura(c, Math.min(0.2 + ev.chain * 0.14, 1)); fx.punch(Math.min(0.004 * ev.chain, 0.025)); }
    }
    for (const p of ev.popups) { // direção do alinhamento a partir das peças do mesmo elemento em volta
      const near = ev.clears.filter((c) => c.piece.type === p.el && !c.t).map((c) => this.board.xy(c.i)), h = near.filter((q) => Math.abs(q[1] - p.y) < 0.3).length, v = near.filter((q) => Math.abs(q[0] - p.x) < 0.3).length;
      const n = 1 + Math.min(ev.chain, 4) * 0.35; this.push(p.x, p.y, 3.2 + ev.chain * 0.5, 2.8); fx.match(p.el, this.px(p.x), this.py(p.y), cs, h >= v, v >= h, ev.chain);
      if (h >= v) fx.streak(p.el, this.px(p.x), this.py(p.y), 1, 0, cs, n); if (v >= h) fx.streak(p.el, this.px(p.x), this.py(p.y), 0, 1, cs, n);
    }
    for (const c of ev.clears) if (c.piece.type < 4) this.at(c.t + 0.1, () => this.onCollect?.(['fire', 'water', 'earth', 'air'][c.piece.type], X(c.i), Y(c.i), COLORS[c.piece.type]));
    for (const d of ev.damage) if (!d.hp) this.at(d.t, () => this.onCollect?.(d.kind, X(d.i), Y(d.i), COLORS[Math.min(d.el, 4)]));
    for (const q of ev.runes) if (!q.left) this.at(q.t + 0.1, () => this.onCollect?.('rune', X(q.i), Y(q.i), [1, 0.8, 0.35]));
    for (const p of ev.popups) this.at(0.08, () => this.onPopup?.(this.px(p.x), this.py(p.y), p.pts, p.el, ev.chain));

    for (const d of ev.damage) {
      until(d.t + 0.25);
      this.at(d.t, () => {
        const c = this.cells[d.i];
        if (d.kind === 'fog') c.fog = false; else { c.hp = d.hp; if (!d.hp) c.blocker = null; }
        c.hit = 1; if (d.kind === 'ice' || d.kind === 'stone' || d.kind === 'seal') fx.shatter(this.r.uv[d.kind === 'seal' ? 'seal' + c.el : d.kind + '1'], X(d.i), Y(d.i), cs, d.hp ? 4 : 10); fx.blockerHit(d.kind, X(d.i), Y(d.i), cs, !d.hp, c.el); if (d.kind === 'seal') play('ready', c.el); play({ ice: 'crackIce', seal: 'crackStone', stone: 'crackStone', lava: 'sizzle', fog: 'puff' }[d.kind]);
        if (d.weak && !d.hp) fx.ring(X(d.i), Y(d.i), COLORS[d.el], cs * 0.5, cs * 2.2, 0.4);
      });
    }
    for (const r of ev.runes) this.at(r.t + 0.08, () => { this.cells[r.i].rune = r.left; play('rune'); fx.rune(X(r.i), Y(r.i), cs); });
    for (const c of ev.created) this.at(0.17, () => {
      const s = this.sprite(c.piece, c.i), top = c.piece.special === 'x'; until(0); if (top) { fx.risen(c.piece.type, X(c.i), Y(c.i), cs); play('supreme', c.piece.type, true); }
      this.tween(0.32, (k) => { s.scale = 0.3 + 0.7 * ease.back(k); s.flash = 1 - k; });
      if (!top) { fx.created(Math.min(c.piece.type, PRISM), X(c.i), Y(c.i), cs); play('create'); }
    });
    if (ev.created.length) until(ev.created.some((c) => c.piece.special === 'x') ? 0.75 : 0.42);
    await this.wait(end + 0.03);
  }

  // a essência se liberta do vidro, faz uma curva no ar e mergulha no alvo
  fly({ x, y, tx, ty, el, carry, dur }) {
    const s = { id: -++this.flights, type: Math.min(el, 3), special: null, x, y, scale: 1, sx: 1, sy: 1, rot: 0, a: 1, flash: 0, z: 3, drop: 0, lift: 0, ph: 0 }, dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, bend = (this.flights % 2 ? 1 : -1) * Math.min(2.2, 0.8 + d * 0.3), mx = (x + tx) / 2 - (dy / d) * bend, my = (y + ty) / 2 + (dx / d) * bend - 0.6;
    this.sprites.set(s.id, s); play('fly', s.type); this.fx.burstGlass(s.type, this.px(x), this.py(y), this.cs); let px = x, py = y, last = 0;
    this.tween(dur, (k) => {
      const e = k < 0.25 ? 0 : ((k - 0.25) / 0.75) ** 1.6, a = (1 - e) ** 2, b = 2 * e * (1 - e), c = e * e, lift = Math.sin(Math.PI * Math.min(1, k * 1.1));
      s.x = a * x + b * mx + c * tx; s.y = a * y + b * my + c * ty - 0.25 * Math.sin(Math.PI * Math.min(1, k * 2)); s.scale = 1 + 0.65 * lift; s.rot = s.type === 2 ? k * 7 : Math.max(-0.5, Math.min(0.5, (s.x - px) * 2.4)); // a rocha vai girando
      const v = 1 / Math.max(0.008, (k - last) * dur); this.fx.flight(s.type, this.px(s.x), this.py(s.y), (s.x - px) * v * this.cs, (s.y - py) * v * this.cs, this.cs); px = s.x; py = s.y; last = k;
      if (k === 1) { this.sprites.delete(s.id); const X = this.px(tx), Y = this.py(ty); this.fx.pop(s.type, X, Y, this.cs, 1.3); this.fx.matter(s.type, X, Y, 3.2 * this.cs, { dur: 0.7 }); this.fx.light(X, Y, COLORS[s.type], 3.4 * this.cs, 1.2, 0.5); this.fx.shake(5); this.push(tx, ty, 6, 2.6); if (!carry) play('hitSpirit', s.type); }
    });
  }
  async do_star({ id, left, fresh, i }) {
    this.star = id ? { id, left } : null; if (!fresh) return;
    const [x, y] = this.board.xy(i), s = this.sprites.get(id); this.fx.rays(this.px(x), this.py(y), [1, 0.85, 0.5], 4.6 * this.cs, 1.1); this.fx.light(this.px(x), this.py(y), [1, 0.8, 0.4], 4 * this.cs, 1.2, 0.8); play('radiant');
    if (s) this.tween(0.4, (k) => { s.scale = 1 + 0.35 * Math.sin(k * Math.PI); s.flash = 0.6 * Math.sin(k * Math.PI); }); this.onStar?.('new'); await this.wait(0.3);
  }

  async do_fall({ paths, ticks }) {
    const T = timeFor(ticks); let landed = 0;
    for (const { piece, path } of paths) {
      let s = this.sprites.get(piece.id); const born = !s;
      if (!s) { s = this.sprite(piece, 0); s.x = path[0][0]; s.y = path[0][1]; s.a = 0; }
      s.type = piece.type; s.mv = (s.mv ?? 0) + 1; // interrompe o balanço da queda anterior
      const last = path[path.length - 1], first = path[0]; let seg = 0;
      const t1 = timeFor(last[2]), force = clamp((last[2] - first[2]) / 6);
      this.tween(t1, (k) => {
        const tk = Math.min(ticksAt(k * t1), last[2]);
        while (seg < path.length - 2 && tk > path[seg + 1][2]) seg++;
        while (seg > 0 && tk < path[seg][2]) seg--;
        const A = path[seg], B = path[seg + 1], f = clamp((tk - A[2]) / (B[2] - A[2] || 1));
        s.x = A[0] + (B[0] - A[0]) * f; s.y = A[1] + (B[1] - A[1]) * f;
        if (born) s.a = clamp((tk - first[2]) * 1.4);
        const v = clamp((k * t1) / 0.5); s.sy = 1.04 + 0.12 * v; s.sx = 1 - 0.09 * v; s.rot = (B[0] - A[0]) * 0.16 * Math.sin(f * Math.PI); // estica com a velocidade e se inclina ao escorregar
        if (force > 0.4 && v > 0.45 && s.a === 1 && s.type < 4 && Math.random() < 0.5 * this.fx.density) { this.fx.drop(s.type, this.px(s.x), this.py(s.y), this.cs); if (Math.random() < 0.4) this.fx.trail(s.type, this.px(s.x), this.py(s.y), this.cs, 0, 1, 0.8); }
        if (k === 1) {
          s.x = last[0]; s.y = last[1]; s.a = 1; s.rot = 0; this.settle(s, force);
          if (force > 0.2) { this.fx.land(s.type, this.px(s.x), this.py(s.y), this.cs, force); const b = this.board.idx(last[0], last[1] + 1), u = b >= 0 && this.board.cells[b].piece && this.sprites.get(this.board.cells[b].piece.id); if (u && !this.fx.calm) { u.vx ??= 0; u.vr ??= 0; u.vy = (u.vy ?? 0) + 1.6 * force; } } // a de baixo sente o peso
          if (landed++ % 3 === 0) play('land', x01(last[0], this.board.w));
        }
      });
    }
    await this.wait(T + 0.09);
  }

  async do_relics({ relics }) {
    for (const { i, piece } of relics) {
      const s = this.sprites.get(piece.id), sy = s.y; s.z = 2; this.onCollect?.('relic', this.px(s.x), this.py(s.y), [1, 0.8, 0.35]); const x = this.px(this.board.xy(i)[0]), y = this.py(this.board.xy(i)[1]);
      play('relic'); this.fx.created(5, x, y, this.cs * 1.3); this.onPopup?.(x, y, 1000, 5);
      this.tween(0.6, (k) => { s.y = sy + 0.9 * k * k - 0.4 * Math.sin(k * Math.PI); s.rot = k * 4; s.scale = 1 + 0.4 * Math.sin(k * Math.PI); s.a = 1 - k * k; if (k === 1) this.sprites.delete(s.id); });
    }
    this.onGoal?.(); await this.wait(0.62);
  }

  async do_lava({ from, to, piece }) {
    const s = this.sprites.get(piece.id), c = this.cells[to], x = this.px(this.board.xy(to)[0]), y = this.py(this.board.xy(to)[1]);
    play('sizzle'); play('beam0'); this.fx.blockerHit('lava', this.px(this.board.xy(from)[0]), this.py(this.board.xy(from)[1]), this.cs, false);
    c.blocker = 'lava'; c.hp = 2; c.grow = 0;
    this.tween(0.4, (k) => { c.grow = ease.back(k); if (s) s.scale = 1 - k; if (k === 1) this.sprites.delete(piece.id); });
    this.fx.glow(x, y, [1, 0.4, 0.1], this.cs * 2.4, 0.5); await this.wait(0.42);
  }

  async do_shuffle({ at }) {
    this.onBanner?.('Redemoinho!'); play('beam3'); const cx = (this.board.w - 1) / 2, cy = (this.board.h - 1) / 2;
    this.fx.bomb(3, this.px(cx), this.py(cy), this.cs, 3);
    for (const { i, piece } of at) {
      const s = this.sprites.get(piece.id), [x, y] = this.board.xy(i), sx = s.x, sy = s.y;
      this.tween(0.75, (k) => {
        const e = ease.inOut(k), m = Math.sin(k * Math.PI), bx = sx + (x - sx) * e, by = sy + (y - sy) * e, a = m * 1.9, r = 1 - 0.45 * m, dx = (bx - cx) * r, dy = (by - cy) * r;
        s.x = cx + dx * Math.cos(a) - dy * Math.sin(a); s.y = cy + dx * Math.sin(a) + dy * Math.cos(a); s.rot = m * 1.5; s.scale = 1 - 0.25 * m; if (k >= 0.5) s.type = piece.type; if (k === 1) { s.x = x; s.y = y; s.rot = 0; }
      });
    }
    await this.wait(0.8);
  }

  async do_finale({ picks }) {
    this.star = null;     this.onBanner?.('Fúria Elemental!'); play('prism'); await this.wait(0.5);
    picks.forEach(({ i, id, special, t }) => this.at(t, () => {
      const s = this.sprites.get(id), [x, y] = this.board.xy(i); if (!s) return; s.special = special;
      this.fx.bolt(this.r.W / 2, this.oy - 90, this.px(x), this.py(y), this.cs, COLORS[s.type]); this.fx.created(s.type, this.px(x), this.py(y), this.cs * 0.8); play('star', Math.floor(t * 11) % 4);
      this.onSpendMove?.(); this.tween(0.3, (k) => { s.scale = 0.6 + 0.4 * ease.back(k); });
    }));
    await this.wait(picks.length * 0.09 + 0.45);
  }

  // acende casas por alguns segundos (onde agir para cumprir o objetivo)
  mark(cells, dur, el) { this.marks = cells.length ? { cells, t: this.clock, dur, c: COLORS[el ?? 5] } : null; }
  drawMarks() {
    const m = this.marks, t = m && this.clock - m.t; if (!m || t > m.dur) { this.marks = null; return; }
    const f = Math.min(1, t * 5, (m.dur - t) * 3), pu = 0.5 + 0.5 * Math.sin(t * 7 - 1.5), cs = this.cs;
    for (const i of m.cells) { const [x, y] = this.board.xy(i), b = { x: this.px(x), y: this.py(y), life: 0.034, glow: true, drag: 0 }; this.fx.emit({ ...b, k: 9, c: m.c, s0: cs * (1 + 0.16 * pu), s1: cs * (1 + 0.16 * pu), a: f * (0.75 + 0.25 * pu) }); this.fx.emit({ ...b, c: m.c, s0: cs * 1.5, s1: cs * 1.5, a: f * (0.18 + 0.3 * pu) }); }
  }

  // ---------- desenho ----------
  draw(S) {
    if (!this.board) return;
    const need = this.r.need, all = this.r.uv, U = (n) => { need.add(n); return all[n]; }, cs = this.cs, T = this.r.time, B = this.board, ap = clamp(this.tray);
    if (ap > 0.5) this.cells.forEach((c, i) => { // o chão recebe a luz dos golpes (alfa zero: soma)
      if (c.void) return; const [x, y] = B.xy(i), X = this.px(x), Y = this.py(y), L = this.fx.spill(X, Y), g = c.glow; if (g > 0.02) for (let k = 0; k < 3; k++) L[k] += c.gc[k] * g;
      if (L[0] + L[1] + L[2] > 0.03) S.add(X, Y, cs * 1.3, cs * 1.3, all.cell, L[0], L[1], L[2], 0);
    });
    this.cells.forEach((c, i) => { if (c.rune) { const [x, y] = B.xy(i); S.add(this.px(x), this.py(y), cs * 1.05, cs * 1.05, U('rune' + c.rune), ap, ap, ap, ap); } });
    if (this.selected >= 0) { const [x, y] = B.xy(this.selected), k = 1.5 + 0.08 * Math.sin(T * 8); this.fx.emit({ x: this.px(x), y: this.py(y), k: 9, c: [1, 0.95, 0.6], s0: cs * k, s1: cs * k, life: 0.03, glow: true, a: 0.8 }); }
    this.drawMarks();
    let drag = null; if (this.drag) { const { i, j, k } = this.drag, [ax, ay] = B.xy(i), [bx, by] = B.xy(j); drag = { a: B.cells[i].piece?.id, b: B.cells[j].piece?.id, dx: bx - ax, dy: by - ay, k }; }
    const list = [...this.sprites.values()].sort((a, b) => a.z + a.lift - b.z - b.lift), calm = this.fx.calm;
    for (const s of list) {
      const n = s.type === PRISM ? 'prism' : s.type === RELIC ? 'relic' : s.type + (s.special ?? '_' + (Math.abs(s.id) % 3));
      let { scale, x, y, rot } = s;
      if (drag && (s.id === drag.a || s.id === drag.b)) { const m = s.id === drag.a ? drag.k : -drag.k; x += drag.dx * m; y += drag.dy * m; if (m > 0) scale *= 1.1; }
      if (this.hint?.includes(s.id)) { const w = Math.sin(T * 7); scale *= 1 + 0.07 * Math.abs(w); rot += w * 0.09; }
      if (s.special || s.type === PRISM) scale *= 1.03 + 0.04 * Math.sin(T * 5 + s.id);
      const d = cs * 1.33 * scale * (1 + 0.13 * (s.lift || 0)); if (d <= 0) continue;
      if ((s.special || s.type === PRISM) && Math.random() < 0.14 * this.fx.density) this.fx.aurora(s.type, this.px(x), this.py(y), cs, s.special);
      if (s.type === 0 && this.fx.forms[0] === 1 && Math.random() < 0.008 * this.fx.density) this.fx.emit({ x: this.px(x) + (Math.random() - 0.5) * cs * 0.6, y: this.py(y) - cs * 0.2, vy: -cs * 0.9, vx: (Math.random() - 0.5) * cs * 0.4, swirl: (Math.random() - 0.5) * 3, drag: 0.4, k: 14, c: [1, 0.75, 0.3], c1: [1, 0.2, 0], s0: cs * 0.08, life: 0.9, glow: true }); // brasas do sol
      const gl = (T * 9 - (x + y)) % 46, shine = gl > 0 && gl < 2 ? 0.2 * Math.sin((gl / 2) * Math.PI) : 0, lift = s.lift || 0;
      let kx = s.sx, ky = s.sy, dy = s.drop || 0; const q = !calm && LIFE[this.kind(s.type)];
      if (q) { const w = T * q[3] + s.ph; rot += q[0] * Math.sin(w * 0.8); const b = q[1] * Math.sin(w) * (1 + lift); ky *= 1 + b; kx *= 1 - b * 0.7; dy += q[2] * Math.sin(w * 1.1) - shine * 0.35; }
      let jx = 0; if (s.out) { const k = s.ok; // cada um se desfaz do seu jeito
        if (s.out === 'flame') { ky *= 1 + 0.5 * k; kx *= 1 - 0.25 * k; } else if (s.out === 'splash') { ky *= 1 - 0.4 * k; kx *= 1 + 0.4 * k; }
        else if (s.out === 'spin') { rot += 2.4 * k * k; kx *= 1 - 0.2 * k; ky *= 1 - 0.2 * k; } else { jx = Math.sin(k * 25 + s.ph) * (s.out === 'jolt' ? 0.09 : 0.06) * (0.4 + k); rot += Math.sin(k * 19 + s.ph) * 0.1; } }
      if (lift) { dy -= 0.09 * lift; if (!calm) rot += 0.07 * lift * Math.sin(T * 9); }
      if (this.mood > 0.01) { dy += 0.05 * this.mood; rot += this.mood * 0.22 * Math.sin(s.ph * 3); ky *= 1 - 0.08 * this.mood; }
      dy += (1 - ky) * 0.42 * scale; // reflexo que percorre o tabuleiro
      const sx = this.px(x + jx + (s.ox || 0)), sy = this.py(y + (s.oy || 0) + dy), L = this.fx.lit(sx, sy), al = s.a * (1 - 0.55 * this.mood); S.add(sx, sy, d * kx, d * ky, U(n), al * L[0], al * L[1], al * L[2], s.a, rot + (s.or || 0), -1 - Math.min(1, s.flash + shine));
      if (s.flash && !this.tasks.length) s.flash = 0;
    }
    this.cells.forEach((c, i) => {
      if (!c.blocker && !c.fog) return;
      const [x, y] = B.xy(i), j = c.hit * 0.08 * Math.sin(T * 60), k = c.grow * (1 + c.hit * 0.1) * ap;
      const d = cs * (c.blocker ? 1.26 : 1.36) * k; if (d <= 0) return;
      const m = 1 - 0.55 * this.mood, gl = (T * 9 - (x + y)) % 46, sh = gl > 0 && gl < 2 && (c.blocker === 'ice' || c.blocker === 'seal') ? 0.22 * Math.sin((gl / 2) * Math.PI) : 0; // o reflexo também corre no gelo e nos selos
      const L = this.fx.lit(this.px(x), this.py(y)); S.add(this.px(x + j), this.py(y), d, d, U(c.blocker === 'seal' ? 'seal' + c.el : c.blocker ? c.blocker + c.hp + (c.blocker === 'lava' ? '' : ['', 'b', 'c'][(x * 5 + y * 7 + ((x * y) >> 1)) % 3]) : 'fog'), ap * L[0] * m, ap * L[1] * m, ap * L[2] * m, ap, 0, c.hit * 0.5 + sh);
    });
    this.fx.drawFrags(S);
    const lit = this.star && this.sprites.get(this.star.id); if (lit) this.fx.radiant(this.px(lit.x), this.py(lit.y), cs, this.star.left);
  }
}
