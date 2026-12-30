// Representação visual do tabuleiro: recebe as fases da lógica e as anima.
import { PRISM, RELIC } from './core/board.js';
import { play } from './audio.js';
import { COLORS } from './gfx/effects.js';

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
    this.board = board; this.tint = tint; this.tasks = []; this.sprites.clear(); this.selected = this.cursor = -1; this.drag = null; this.hint = null; this.clock = 0; this.star = null; this.flights = 0;
    this.cells = board.cells.map((c) => ({ blocker: c.blocker, hp: c.hp, fog: c.fog, source: c.source, rune: c.rune, void: c.void, hit: 0, grow: 1, ground: c.ground, soil: c.ground ? 1 : 0 }));
    board.cells.forEach((c, i) => {
      if (!c.piece) return;
      const s = this.sprite(c.piece, i); s.scale = 0;
      const [x, y] = board.xy(i); this.tween(0.35, (k) => { s.scale = ease.back(k); }, 0.15 + (x + y) * 0.03);
    });
    this.tray = 0; this.tween(0.4, (k) => { this.tray = k; });
  }
  detach() { this.board = null; this.sprites.clear(); this.tasks = []; this.r.setTray(null); }

  sprite(p, i) {
    const [x, y] = this.board.xy(i);
    const s = { id: p.id, type: p.type, special: p.special, x, y, scale: 1, sx: 1, sy: 1, rot: 0, a: 1, flash: 0, z: 0 };
    this.sprites.set(p.id, s); return s;
  }
  px(x) { return this.ox + (x + 0.5) * this.cs; }
  py(y) { return this.oy + (y + 0.5) * this.cs; }
  cellAt(px, py) { const x = Math.floor((px - this.ox) / this.cs), y = Math.floor((py - this.oy) / this.cs); return this.board ? this.board.idx(x, y) : -1; }

  // ---------- tempo ----------
  at(t, fn) { this.tasks.push({ t: this.clock + t, fn }); }
  tween(dur, fn, delay = 0) { this.tasks.push({ t: this.clock + delay, dur, tick: fn }); }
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
    for (const c of this.cells) c.hit *= Math.exp(-dt * 9);
    const h = Math.min(dt, 0.033);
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
  async run(ph) { this.hint = null; return this['do_' + ph.k](ph); }

  // a peça acompanha o dedo e a vizinha cede o lugar
  dragTo(i, j, k) { this.drag = k > 0.02 ? { i, j, k } : null; }

  async do_swap({ a, b, ok }) {
    const k0 = this.drag?.k ?? 0; this.drag = null;
    const [ax, ay] = this.board.xy(a), [bx, by] = this.board.xy(b);
    // se ok, a lógica já trocou as peças de lugar
    const A = this.sprites.get(this.board.cells[ok ? b : a].piece.id), B = this.sprites.get(this.board.cells[ok ? a : b].piece.id);
    const go = (k) => { A.x = ax + (bx - ax) * k; A.y = ay + (by - ay) * k; B.x = bx + (ax - bx) * k; B.y = by + (ay - by) * k; A.scale = 1 + 0.16 * Math.sin(k * Math.PI); B.scale = 1 - 0.12 * Math.sin(k * Math.PI); };
    A.z = 1; play('swap');
    const trail = (s) => { if (s.type < 4) this.fx.emit({ x: this.px(s.x), y: this.py(s.y), c: COLORS[s.type], s0: this.cs * 0.7, s1: 0, life: 0.25, glow: true, a: 0.35 }); };
    if (ok) this.tween(0.17 - k0 * 0.06, (k) => { go(k0 + (1 - k0) * ease.inOut(k)); trail(A); trail(B); });
    else { this.tween(0.3, (k) => go(Math.max(Math.sin(k * Math.PI) * 0.75, k < 0.5 ? k0 : 0))); this.at(0.15, () => play('bad')); }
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
      else if (f.kind === 'line') { const n = f.dir === 'h' ? this.board.w : this.board.h, o = f.dir === 'h' ? f.x : f.y; fx.beam(Math.min(f.el, 3), x, y, cs, f.dir, o, n - 1 - o); this.push(f.x, f.y, 5, 2.6, f.dir); play('beam' + Math.min(f.el, 3)); }
      else if (f.kind === 'bomb') { fx.bomb(f.el, x, y, cs, f.r); this.push(f.x, f.y, 9 + f.r * 2, f.r + 3.2); this.onImpact?.(0.1); if (f.el2 !== undefined && f.el2 !== f.el) fx.pop(f.el2, x, y, cs, 3); play('boom', f.el); }
      else if (f.kind === 'charge') { fx.bomb(f.el, x, y, cs, 1); this.push(f.x, f.y, 12, 5); play('boom', f.el); }
      else if (f.kind === 'nova') { fx.nova(x, y, cs, Math.max(this.board.w, this.board.h)); this.push(f.x, f.y, 14, 12); play('prism'); play('boom', 0); }
      else if (f.kind === 'prism') {
        play('prism'); fx.created(PRISM, x, y, cs); fx.shake(6); this.r.wave(x, y, 10, 500, 0.8);
        f.targets.forEach((j, k) => this.at(0.05 + k * f.step, () => { fx.bolt(x, y, X(j), Y(j), cs, COLORS[f.el]); play('zap', k); const c = this.board.cells[j]; const s = c.piece && this.sprites.get(c.piece.id); if (s) s.flash = 0.5; }));
      }
    });
    for (const f of ev.fx) until(f.t + (f.kind === 'spirit' ? f.dur + 0.12 : f.kind === 'nova' ? 1.1 : f.kind === 'prism' ? 0.35 : 0.42));

    for (const c of ev.converts) { until(c.t + 0.2); this.at(c.t, () => { const s = this.sprites.get(c.id); if (!s) return; s.special = c.special; fx.pop(Math.min(s.type, 3), X(c.i), Y(c.i), cs, 0.4); this.tween(0.3, (k) => { s.scale = 0.6 + 0.4 * ease.back(k); }); }); }

    ev.clears.forEach(({ i, piece, t, el }) => {
      const s = this.sprites.get(piece.id); if (!s) return;
      const to = merging.get(i);
      if (to !== undefined && t === 0 && !piece.special) {
        const [tx, ty] = this.board.xy(to), sx = s.x, sy = s.y; until(0.24);
        this.tween(0.17, (k) => { const e = k * k; s.x = sx + (tx - sx) * e; s.y = sy + (ty - sy) * e; s.flash = k * 0.7; s.scale = 1 - 0.3 * k; if (k === 1) { this.sprites.delete(s.id); fx.pop(piece.type, X(i), Y(i), cs, 0.35); } });
      } else {
        until(t + 0.2);
        this.tween(0.1, (k) => { s.scale = 1 + 0.22 * k; s.flash = k * 0.85; if (k === 1) { this.sprites.delete(s.id); fx.pop(Math.min(piece.type, PRISM), X(i), Y(i), cs, ev.clears.length > 24 ? 0.55 : 1); if (SOLID.has(piece.type + ':' + fx.forms[piece.type]) || piece.type === PRISM) { const f = ev.fx.reduce((b, q) => (q.t <= t + 0.01 && q.x !== undefined ? q : b), null), [cx, cy] = this.board.xy(i), d = f ? Math.hypot(cx - f.x, cy - f.y) || 1 : 1; fx.shatter(this.r.uv[piece.type === PRISM ? 'prism' : piece.type + '_0'], X(i), Y(i), cs, ev.clears.length > 24 ? 4 : 7, f ? ((cx - f.x) / d) * 6 * cs : 0, f ? ((cy - f.y) / d) * 6 * cs : 0); } if (el <= 3 && el !== piece.type) fx.pop(el, X(i), Y(i), cs, 0.35); } }, t);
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
    for (const p of ev.popups) this.at(0.08, () => this.onPopup?.(this.px(p.x), this.py(p.y), p.pts, p.el));

    for (const d of ev.damage) {
      until(d.t + 0.25);
      this.at(d.t, () => {
        const c = this.cells[d.i];
        if (d.kind === 'fog') c.fog = false; else { c.hp = d.hp; if (!d.hp) c.blocker = null; }
        c.hit = 1; if (d.kind === 'ice' || d.kind === 'stone') fx.shatter(this.r.uv[d.kind + '1'], X(d.i), Y(d.i), cs, d.hp ? 4 : 10); fx.blockerHit(d.kind, X(d.i), Y(d.i), cs, !d.hp); if (c.source) fx.pop({ plant: 2, puddle: 1, ember: 0 }[c.source], X(d.i), Y(d.i) - cs * 0.2, cs, 0.5); play({ ice: 'crackIce', stone: 'crackStone', lava: 'sizzle', fog: 'puff', spring: 'puff', seal: 'crackStone' }[d.kind]); if (d.kind === 'seal' && !d.hp) play('rune');
        if (d.weak && !d.hp) fx.ring(X(d.i), Y(d.i), COLORS[d.el], cs * 0.5, cs * 2.2, 0.4);
      });
    }
    for (const g of ev.ground) this.setGround(g);
    for (const x of ev.reactions) {
      const [ax, ay] = [X(x.at), Y(x.at)];
      this.at(x.t, () => { this.onReaction?.(x.kind, ax, ay); play(x.kind, x.cells.length); this.push(...this.board.xy(x.at), 10, 5); fx.reaction(x.kind, ax, ay, cs); });
      x.cells.forEach((q, k) => { // cada raio parte da casa já atingida mais próxima
        const [qx, qy] = this.board.xy(q.i); let from = null, best = 1e9;
        for (const o of x.cells.slice(0, k)) { const [a, b] = this.board.xy(o.i), d = Math.hypot(a - qx, b - qy); if (d < best) { best = d; from = [X(o.i), Y(o.i)]; } }
        until(q.t + 0.42); this.at(q.t, () => { fx.reactCell(x.kind, X(q.i), Y(q.i), cs, from); this.onCollect?.(x.kind, X(q.i), Y(q.i), COLORS[{ burn: 0, shock: 3, steam: 1 }[x.kind]]); if (k % 3 === 1) play(x.kind === 'shock' ? 'zap' : x.kind === 'burn' ? 'sizzle' : 'puff', k); });
      });
    }
    for (const r of ev.runes) this.at(r.t + 0.08, () => { this.cells[r.i].rune = r.left; play('rune'); fx.rune(X(r.i), Y(r.i), cs); });
    for (const c of ev.created) this.at(0.17, () => {
      const s = this.sprite(c.piece, c.i); until(0);
      this.tween(0.32, (k) => { s.scale = 0.3 + 0.7 * ease.back(k); s.flash = 1 - k; });
      fx.created(Math.min(c.piece.type, PRISM), X(c.i), Y(c.i), cs); play('create');
    });
    if (ev.created.length) until(0.42);
    await this.wait(end + 0.03);
  }

  // a essência se liberta do vidro, faz uma curva no ar e mergulha no alvo
  fly({ x, y, tx, ty, el, carry, dur }) {
    const s = { id: -++this.flights, type: Math.min(el, 3), special: null, x, y, scale: 1, sx: 1, sy: 1, rot: 0, a: 1, flash: 0, z: 3 }, dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, bend = (this.flights % 2 ? 1 : -1) * Math.min(2.2, 0.8 + d * 0.3), mx = (x + tx) / 2 - (dy / d) * bend, my = (y + ty) / 2 + (dx / d) * bend - 0.6;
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

  setGround({ i, to, t }) {
    const c = this.cells[i];
    this.at(t, () => {
      const id = (c.soilId = (c.soilId ?? 0) + 1), [x, y] = this.board.xy(i); this.fx.soil(to, this.px(x), this.py(y), this.cs);
      if (to) { c.ground = to; this.tween(0.32, (k) => { if (c.soilId === id) c.soil = ease.back(k); }); }
      else this.tween(0.3, (k) => { if (c.soilId !== id) return; c.soil = 1 - k; if (k === 1) c.ground = null; });
    });
  }
  async do_bonus({ n }) { this.onBonus?.(n); await this.wait(0.45); }
  async do_ground({ changes }) { changes.forEach((g) => this.setGround(g)); await this.wait(0.2); }

  async do_fall({ paths, ticks }) {
    const T = timeFor(ticks); let landed = 0;
    for (const { piece, path } of paths) {
      let s = this.sprites.get(piece.id); const born = !s;
      if (!s) { s = this.sprite(piece, 0); s.x = path[0][0]; s.y = path[0][1]; s.a = 0; }
      s.type = piece.type;
      const last = path[path.length - 1], first = path[0]; let seg = 0;
      const t1 = timeFor(last[2]);
      this.tween(t1, (k) => {
        const tk = Math.min(ticksAt(k * t1), last[2]);
        while (seg < path.length - 2 && tk > path[seg + 1][2]) seg++;
        while (seg > 0 && tk < path[seg][2]) seg--;
        const A = path[seg], B = path[seg + 1], f = clamp((tk - A[2]) / (B[2] - A[2] || 1));
        s.x = A[0] + (B[0] - A[0]) * f; s.y = A[1] + (B[1] - A[1]) * f;
        if (born) s.a = clamp((tk - first[2]) * 1.4);
        s.sy = 1.06; s.sx = 0.95;
        if (k === 1) {
          s.x = last[0]; s.y = last[1]; s.a = 1;
          if (landed++ % 3 === 0) play('land', x01(last[0], this.board.w));
          this.tween(0.24, (q) => { const b = Math.sin(q * Math.PI * 2) * (1 - q) * 0.17; s.sy = 1 - b; s.sx = 1 + b; });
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

  // ---------- desenho ----------
  draw(S) {
    if (!this.board) return;
    const need = this.r.need, all = this.r.uv, U = (n) => { need.add(n); return all[n]; }, cs = this.cs, T = this.r.time, B = this.board, ap = clamp(this.tray);
    this.cells.forEach((c, i) => {
      if (!c.ground) return;
      const [x, y] = B.xy(i), d = cs * 1.12 * Math.max(0, c.soil), a = ap * clamp(c.soil), v = a * (c.ground === 'plant' ? 0.8 : 0.66); S.add(this.px(x), this.py(y), d, d, U(c.ground), v, v, v, a); // mais escuro que as peças
      if (c.ground === 'ember' && Math.random() < 0.012 * this.fx.density) this.fx.emit({ x: this.px(x) + (Math.random() - 0.5) * cs * 0.8, y: this.py(y), vy: -cs, k: 14, swirl: 2, c: [1, 0.7, 0.3], c1: [1, 0.15, 0], s0: cs * 0.09, life: 1, glow: true });
    });
    this.cells.forEach((c, i) => { if (c.rune) { const [x, y] = B.xy(i); S.add(this.px(x), this.py(y), cs * (c.ground ? 0.84 : 1.05), cs * (c.ground ? 0.84 : 1.05), U('rune' + c.rune), ap, ap, ap, ap); } });
    if (this.selected >= 0) { const [x, y] = B.xy(this.selected), k = 1.5 + 0.08 * Math.sin(T * 8); this.fx.emit({ x: this.px(x), y: this.py(y), k: 9, c: [1, 0.95, 0.6], s0: cs * k, s1: cs * k, life: 0.03, glow: true, a: 0.8 }); }
    let drag = null; if (this.drag) { const { i, j, k } = this.drag, [ax, ay] = B.xy(i), [bx, by] = B.xy(j); drag = { a: B.cells[i].piece?.id, b: B.cells[j].piece?.id, dx: bx - ax, dy: by - ay, k }; }
    const list = [...this.sprites.values()].sort((a, b) => a.z - b.z);
    for (const s of list) {
      const n = s.type === PRISM ? 'prism' : s.type === RELIC ? 'relic' : s.type + (s.special ?? '_' + (Math.abs(s.id) % 3));
      let { scale, x, y, rot } = s;
      if (drag && (s.id === drag.a || s.id === drag.b)) { const m = s.id === drag.a ? drag.k : -drag.k; x += drag.dx * m; y += drag.dy * m; if (m > 0) scale *= 1.1; }
      if (this.hint?.includes(s.id)) { const w = Math.sin(T * 7); scale *= 1 + 0.07 * Math.abs(w); rot += w * 0.09; }
      if (s.special || s.type === PRISM) scale *= 1.03 + 0.04 * Math.sin(T * 5 + s.id);
      const d = cs * 1.33 * scale; if (d <= 0) continue;
      if ((s.special || s.type === PRISM) && Math.random() < 0.14 * this.fx.density) this.fx.aurora(s.type, this.px(x), this.py(y), cs, s.special);
      if (s.type === 0 && this.fx.forms[0] === 1 && Math.random() < 0.008 * this.fx.density) this.fx.emit({ x: this.px(x) + (Math.random() - 0.5) * cs * 0.6, y: this.py(y) - cs * 0.2, vy: -cs * 0.9, vx: (Math.random() - 0.5) * cs * 0.4, swirl: (Math.random() - 0.5) * 3, drag: 0.4, k: 14, c: [1, 0.75, 0.3], c1: [1, 0.2, 0], s0: cs * 0.08, life: 0.9, glow: true }); // brasas do sol
      const gl = (T * 9 - (x + y)) % 46, shine = gl > 0 && gl < 2 ? 0.2 * Math.sin((gl / 2) * Math.PI) : 0; // reflexo que percorre o tabuleiro
      const sx = this.px(x + (s.ox || 0)), sy = this.py(y + (s.oy || 0)), L = this.fx.lit(sx, sy); S.add(sx, sy, d * s.sx, d * s.sy, U(n), s.a * L[0], s.a * L[1], s.a * L[2], s.a, rot + (s.or || 0), -1 - Math.min(1, s.flash + shine));
      if (s.flash && !this.tasks.length) s.flash = 0;
    }
    this.cells.forEach((c, i) => {
      if (!c.blocker && !c.fog) return;
      const [x, y] = B.xy(i), j = c.hit * 0.08 * Math.sin(T * 60), k = c.grow * (1 + c.hit * 0.1) * ap;
      const d = cs * (c.blocker ? 1.26 : 1.36) * k;
      const L = this.fx.lit(this.px(x), this.py(y)); S.add(this.px(x + j), this.py(y), d, d, U(c.source ? 'spring_' + c.source : c.blocker ? c.blocker + c.hp : 'fog'), ap * L[0], ap * L[1], ap * L[2], ap, 0, c.hit * 0.5);
    });
    this.fx.drawFrags(S);
    const lit = this.star && this.sprites.get(this.star.id); if (lit) this.fx.radiant(this.px(lit.x), this.py(lit.y), cs, this.star.left);
  }
}
