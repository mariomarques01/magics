// Regras puras do jogo (sem DOM/WebGL). Um turno é um generator que devolve
// "fases"; a tela anima cada fase e o robô de testes apenas as consome.

export const FIRE = 0, WATER = 1, EARTH = 2, AIR = 3, PRISM = 4, RELIC = 5;
export const ELEMENTS = ['fire', 'water', 'earth', 'air'];

// Cada obstáculo tem um elemento que causa dano dobrado nele.
export const WEAKNESS = { ice: FIRE, lava: WATER, stone: EARTH, fog: AIR };

// Tabuleiro vivo: o que cada elemento deixa no chão e o que o faz reagir.
//   planta + Fogo = incêndio (deixa brasas) · poça + Ar = descarga (em todas as poças)
//   brasa + Água = explosão de vapor (atinge também as casas em volta)
export const GROUND = { [FIRE]: 'ember', [WATER]: 'puddle', [EARTH]: 'plant' };
export const REACTION = { plant: { el: FIRE, kind: 'burn' }, puddle: { el: AIR, kind: 'shock' }, ember: { el: WATER, kind: 'steam' } };
// o obstáculo destruído também marca o chão
const TRACE = { ice: 'puddle', lava: 'ember' };
const EMBER_TURNS = 4;
// nascente: fonte permanente que verte o próprio chão nas casas em volta
const SPRING = { P: 'plant', W: 'puddle', E: 'ember' }, SPRING_TURNS = 2;

// poder elemental: cada peça destruída carrega o do seu elemento; cheio, o jogador solta numa casa à escolha
export const CHARGE = 45;
// peça radiante: aparece de tempos em tempos e, combinada antes de apagar, vale meia carga
const STAR_EVERY = 4, STAR_TURNS = 4, STAR_GIFT = Math.ceil(CHARGE / 2);
const FLIGHT = 0.55; // voo da essência até o alvo (s)

const LINE_STEP = 0.035; // atraso por célula conforme o raio avança (s)

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SOIL = { p: 'plant', w: 'puddle', e: 'ember' };
let nextId = 1;
// Math.hypot varia no último dígito entre navegadores; a raiz não (o desafio do dia é conferido em outro aparelho)
const dist = (x, y) => Math.sqrt(x * x + y * y);
const isElement = (p) => !!p && p.type <= AIR;

export class Board {
  constructor(level, rng = Math.random) {
    this.rng = rng;
    this.h = level.map.length;
    this.w = level.map[0].length;
    this.moves = level.moves;
    this.score = 0;
    this.chain = 0;
    this.count = { fire: 0, water: 0, earth: 0, air: 0, ice: 0, stone: 0, lava: 0, fog: 0, rune: 0, relic: 0, seal: 0, plant: 0, burn: 0, shock: 0, steam: 0 };
    this.living = !!level.living; this.reacts = 0; // reações nesta jogada
    this.power = level.power ? [0, 0, 0, 0] : null; this.star = null; this.starIn = level.radiant ? STAR_EVERY - 1 : Infinity;
    this.cells = [];
    const initial = { ...this.count };
    for (const row of level.map) {
      for (const ch of row) {
        const c = { void: false, piece: null, blocker: null, hp: 0, fog: false, rune: 0, ground: null, life: 0 };
        if (ch === '#') c.void = true;
        else if ('123'.includes(ch)) { c.blocker = 'ice'; c.hp = +ch; initial.ice++; }
        else if ('abc'.includes(ch)) { c.blocker = 'stone'; c.hp = 'abc'.indexOf(ch) + 1; initial.stone++; }
        else if (ch in SPRING) { c.blocker = 'spring'; c.hp = 1; c.source = SPRING[ch]; }
        else if (ch === 's' || ch === 'S') { c.blocker = 'seal'; c.hp = ch === 's' ? 1 : 2; initial.seal++; }
        else if (ch === 'l') { c.blocker = 'lava'; c.hp = 2; initial.lava++; }
        else {
          if (ch === 'f' || ch === 'F') { c.fog = true; initial.fog++; }
          if (ch === 'r' || ch === 'F') c.rune = 1;
          if (ch === 'R') c.rune = 2;
          if (c.rune) initial.rune++;
          if (ch in SOIL) { c.ground = SOIL[ch]; c.life = Infinity; }
          if (ch === 'o') { c.piece = this.make(RELIC); initial.relic++; }
        }
        this.cells.push(c);
      }
    }
    this.goals = level.goals.map(([k, n]) => ({ k, n: n ?? initial[k] }));
    this.fill();
  }

  // ---------- utilidades ----------
  make(type, special = null) { return { id: nextId++, type, special }; }
  randType() { return Math.floor(this.rng() * 4); }
  idx(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; }
  xy(i) { return [i % this.w, Math.floor(i / this.w)]; }
  neighbors(i) {
    const [x, y] = this.xy(i);
    return [this.idx(x - 1, y), this.idx(x + 1, y), this.idx(x, y - 1), this.idx(x, y + 1)].filter((n) => n >= 0);
  }
  typeAt(x, y) {
    const i = this.idx(x, y);
    const p = i < 0 ? null : this.cells[i].piece;
    return isElement(p) ? p.type : -1;
  }
  movable(i) { const c = this.cells[i]; return !!c && !!c.piece && !c.fog; }
  adjacent(a, b) { return this.neighbors(a).includes(b); }
  goalLeft(g) { return Math.max(0, g.k === 'score' ? g.n - this.score : g.n - this.count[g.k]); }
  won() { return this.goals.every((g) => this.goalLeft(g) === 0); }

  fill() {
    for (let tries = 0; tries < 200; tries++) {
      this.cells.forEach((c, i) => {
        if (c.void || c.blocker || c.piece?.type === RELIC) return;
        const [x, y] = this.xy(i);
        const bad = new Set();
        if (this.typeAt(x - 1, y) === this.typeAt(x - 2, y)) bad.add(this.typeAt(x - 1, y));
        if (this.typeAt(x, y - 1) === this.typeAt(x, y - 2)) bad.add(this.typeAt(x, y - 1));
        const d = this.typeAt(x - 1, y - 1); if (d >= 0 && d === this.typeAt(x - 1, y) && d === this.typeAt(x, y - 1)) bad.add(d); // nem quadrados prontos
        let t; do t = this.randType(); while (bad.has(t));
        c.piece = this.make(t);
      });
      if (!this.findMatches().length && this.possibleMoves(1).length) return;
      for (const c of this.cells) if (isElement(c.piece)) c.piece = null;
    }
  }

  // ---------- combinações ----------
  findMatches() {
    const runs = [];
    const scan = (outer, inner, at, dir) => {
      for (let o = 0; o < outer; o++) {
        let start = 0;
        for (let k = 1; k <= inner; k++) {
          const t = at(o, start);
          if (k < inner && t >= 0 && at(o, k) === t) continue;
          if (t >= 0 && k - start >= 3) {
            const cells = [];
            for (let j = start; j < k; j++) cells.push(dir === 'h' ? o * this.w + j : j * this.w + o);
            runs.push({ type: t, cells, dir });
          }
          start = k;
        }
      }
    };
    scan(this.h, this.w, (y, x) => this.typeAt(x, y), 'h');
    scan(this.w, this.h, (x, y) => this.typeAt(x, y), 'v');
    for (let y = 0; y + 1 < this.h; y++) for (let x = 0; x + 1 < this.w; x++) if (this.squareAt(x, y)) { const i = y * this.w + x; runs.push({ type: this.typeAt(x, y), cells: [i, i + 1, i + this.w, i + this.w + 1], sq: true }); }

    const groups = [];
    for (const r of runs) {
      const hit = groups.filter((g) => r.cells.some((c) => g.cells.has(c)));
      const g = { type: r.type, cells: new Set(r.cells), h: 0, v: 0, sq: !!r.sq };
      if (r.dir) g[r.dir] = r.cells.length;
      for (const o of hit) {
        o.cells.forEach((c) => g.cells.add(c));
        g.h = Math.max(g.h, o.h); g.v = Math.max(g.v, o.v); g.sq ||= o.sq;
        groups.splice(groups.indexOf(o), 1);
      }
      groups.push(g);
    }
    return groups;
  }

  squareAt(x, y) { const t = this.typeAt(x, y); return t >= 0 && this.typeAt(x + 1, y) === t && this.typeAt(x, y + 1) === t && this.typeAt(x + 1, y + 1) === t; }

  swapRaw(a, b) {
    const A = this.cells[a], B = this.cells[b];
    [A.piece, B.piece] = [B.piece, A.piece];
  }

  isCombo(a, b) {
    const p = this.cells[a].piece, q = this.cells[b].piece;
    if (p.type === RELIC || q.type === RELIC) return false;
    return p.type === PRISM || q.type === PRISM || !!(p.special && q.special);
  }

  validSwap(a, b) {
    if (!this.movable(a) || !this.movable(b) || !this.adjacent(a, b)) return false;
    if (this.isCombo(a, b)) return true;
    if (this.cells[a].piece.type === this.cells[b].piece.type) return false;
    this.swapRaw(a, b);
    const ok = this.lineThrough(a) || this.lineThrough(b);
    this.swapRaw(a, b);
    return ok;
  }

  lineThrough(i) {
    const [x, y] = this.xy(i), t = this.typeAt(x, y);
    if (t < 0) return false;
    const run = (dx, dy) => { let n = 0; while (this.typeAt(x + dx * (n + 1), y + dy * (n + 1)) === t) n++; return n; };
    return run(-1, 0) + run(1, 0) >= 2 || run(0, -1) + run(0, 1) >= 2 || this.squareAt(x, y) || this.squareAt(x - 1, y) || this.squareAt(x, y - 1) || this.squareAt(x - 1, y - 1);
  }

  possibleMoves(limit = Infinity) {
    const out = [];
    for (let i = 0; i < this.cells.length && out.length < limit; i++) {
      const [x, y] = this.xy(i);
      for (const j of [this.idx(x + 1, y), this.idx(x, y + 1)]) if (j >= 0 && this.validSwap(i, j)) out.push([i, j]);
    }
    return out;
  }

  // ---------- explosões ----------
  // Processa acertos em ordem cronológica; cada especial atingido agenda novos acertos.
  blast({ groups = [], seeds = null, swap = null, cast = null }) {
    const ev = { k: 'blast', chain: this.chain, clears: [], fx: [], damage: [], runes: [], converts: [], created: [], popups: [], ground: [], reactions: [] };
    const sow = this.living && this.sow; this.sow = false; // só a jogada do jogador semeia o chão
    const queue = [];
    const hurt = new Set();
    const shielded = new Set();
    const mult = Math.min(this.chain, 8);

    const push = (i, t, el, src) => { if (i >= 0) queue.push({ i, t, el, src }); };
    const pop = () => {
      let m = 0;
      for (let k = 1; k < queue.length; k++) if (queue[k].t < queue[m].t) m = k;
      return queue.splice(m, 1)[0];
    };
    const clearFog = (i, t, el) => {
      this.cells[i].fog = false; shielded.add(i); this.count.fog++; this.score += 100;
      ev.damage.push({ i, kind: 'fog', hp: 0, t, el });
    };
    const damage = (i, t, el, src) => {
      const key = i + ':' + src;
      if (hurt.has(key)) return;
      hurt.add(key);
      const c = this.cells[i], kind = c.blocker;
      if (kind === 'spring') { // não se quebra: cada golpe a faz verter
        const free = this.around(i).filter((n) => this.bare(n) && !settled.has(n));
        if (free.length) { setGround(free[Math.floor(this.rng() * free.length)], c.source, t + 0.12); ev.damage.push({ i, kind, hp: 1, t, el }); }
        return;
      }
      if (kind === 'seal' && src[0] !== 'r' && src !== 'hammer') return; // só cede a reações do chão
      c.hp = Math.max(0, c.hp - (WEAKNESS[kind] === el ? 2 : 1));
      if (kind === 'lava') this.lavaHit = true;
      if (!c.hp) { c.blocker = null; this.count[kind]++; shielded.add(i); if (this.living && TRACE[kind]) setGround(i, TRACE[kind], t + 0.12); }
      this.score += 100;
      ev.damage.push({ i, kind, hp: c.hp, t, el, weak: WEAKNESS[kind] === el });
    };
    const settled = new Set(); // chão que mudou nesta explosão só volta a reagir na próxima
    const setGround = (i, to, t) => {
      const c = this.cells[i]; settled.add(i); c.ground = to; c.life = to === 'ember' ? EMBER_TURNS : 0;
      if (to === 'plant') this.count.plant++;
      ev.ground.push({ i, to, t });
    };
    const react = (i, t) => {
      const kind = this.cells[i].ground, { el, kind: name } = REACTION[kind], src = 'r' + i + '@' + t;
      const cells = this.patch(i, kind === 'puddle').map((q) => ({ i: q.i, t: t + 0.12 + q.d * 0.07 }));
      ev.reactions.push({ kind: name, el, at: i, t, cells }); this.reacts++;
      this.count[name] += cells.length; this.score += 60 * cells.length;
      for (const q of cells) {
        setGround(q.i, name === 'burn' ? 'ember' : null, q.t);
        push(q.i, q.t, el, src);
        const [x, y] = this.xy(q.i);
        if (name === 'steam') for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) push(this.idx(x + dx, y + dy), q.t + 0.06, el, src);
        else for (const n of this.neighbors(q.i)) if (this.cells[n].blocker) push(n, q.t + 0.06, el, src);
      }
    };
    const spread = (i, t, max) => {
      const kind = this.cells[i].ground, free = this.neighbors(i).filter((n) => this.bare(n));
      for (const n of free.slice(0, max)) setGround(n, kind, t + 0.12);
    };
    // elemento `el` tocou o chão da casa
    const touch = (i, t, el, own) => {
      if (settled.has(i)) return;
      const g = this.cells[i].ground;
      if (g && REACTION[g].el === el) react(i, t);
      else if (g === 'plant' && (el === WATER || el === AIR) && own) spread(i, t, 2);
      else if (g === 'ember' && el === AIR && own) spread(i, t, 2);
      else if (own && (sow || cast) && GROUND[el] && GROUND[el] !== g) setGround(i, GROUND[el], t + 0.1);
    };
    const remove = (i, t, el, src) => {
      const c = this.cells[i], p = c.piece;
      c.piece = null;
      if (isElement(p)) {
        this.count[ELEMENTS[p.type]]++;
        const lit = this.star?.id === p.id;
        if (lit) { this.star = null; ev.star = { i, el: p.type, t }; }
        if (this.power && !cast) this.power[p.type] = Math.min(CHARGE, this.power[p.type] + (lit ? STAR_GIFT : 1));
      }
      const pts = 20 * (mult + 1);
      this.score += pts;
      ev.clears.push({ i, piece: p, t, el });
      if (c.rune) {
        c.rune--; this.score += 100;
        if (!c.rune) this.count.rune++;
        ev.runes.push({ i, left: c.rune, t });
      }
      if (this.living) touch(i, t, el, src?.[0] === 'g' || src?.[0] === 'c');
      return p;
    };
    const line = (i, dir, t, el) => {
      const [x, y] = this.xy(i);
      ev.fx.push({ kind: 'line', dir, x, y, t, el });
      const n = dir === 'h' ? this.w : this.h, o = dir === 'h' ? x : y;
      for (let k = 0; k < n; k++) push(dir === 'h' ? this.idx(k, y) : this.idx(x, k), t + Math.abs(k - o) * LINE_STEP, el, `l${dir}${i}@${t}`);
    };
    const bomb = (i, r, t, el, el2, tag = 'b') => {
      const [x, y] = this.xy(i);
      ev.fx.push({ kind: 'bomb', x, y, r, t, el, el2 });
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) push(this.idx(x + dx, y + dy), t + 0.06 + 0.04 * dist(dx, dy), el, `${tag}${i}@${t}`);
    };
    const ofType = (type) => this.cells.flatMap((c, i) => (c.piece?.type === type ? [i] : []));
    const chainBolts = (i, type, t, each) => {
      const [x, y] = this.xy(i);
      const targets = ofType(type).filter((j) => j !== i);
      targets.sort((a, b) => a - b);
      ev.fx.push({ kind: 'prism', x, y, t, el: type, targets, step: 0.035 });
      targets.forEach((j, k) => each(j, t + 0.15 + k * 0.035));
    };
    const commonest = () => {
      const n = [0, 0, 0, 0];
      for (const c of this.cells) if (isElement(c.piece)) n[c.piece.type]++;
      return n.indexOf(Math.max(...n));
    };
    // essência: sacode as casas ao lado e voa até onde mais ajuda; o alvo é escolhido na chegada
    const aimed = new Set();
    const spirit = (i, t, el, carry = null, k = 0) => {
      const [x, y] = this.xy(i), at = t + FLIGHT + k * 0.12, f = { kind: 'spirit', x, y, t: t + k * 0.12, el, carry, dur: FLIGHT, tx: x, ty: y };
      ev.fx.push(f); if (!k) for (const n of this.neighbors(i)) push(n, t + 0.05, el, `s${i}@${t}`);
      queue.push({ i, t: at, el, src: `s${i}@${at}`, fly: f });
    };
    const land = (q) => {
      const i = this.target(q.el, aimed, settled); if (i < 0) return false;
      aimed.add(i); [q.fly.tx, q.fly.ty] = this.xy(i); q.i = i;
      const c = q.fly.carry; if (c === 'b') bomb(i, 1, q.t, q.el); else if (c) line(i, c, q.t, q.el);
      return true;
    };
    const trigger = (i, p, t) => {
      if (p.special === 'h' || p.special === 'v') line(i, p.special, t, p.type);
      else if (p.special === 'b') bomb(i, 1, t, p.type);
      else if (p.special === 's') spirit(i, t, p.type);
      else if (p.type === PRISM) { const el = commonest(); chainBolts(i, el, t, (j, tj) => push(j, tj, el, 'p' + i)); }
    };

    if (seeds) seeds.forEach(([i, t, el, src]) => push(i, t, el, src ?? 'seed'));

    if (cast) { const [i, el] = cast; ev.cast = { i, el }; bomb(i, 1, 0.3, el, undefined, 'c'); }

    if (swap) {
      const [a, b] = swap;
      const p = this.cells[a].piece, q = this.cells[b].piece; // já trocadas: q é a peça arrastada
      const [bx, by] = this.xy(b);
      ev.combo = p.type <= AIR && q.type <= AIR ? [p.type, q.type] : [PRISM, p.type === PRISM ? q.type : p.type];
      remove(a, 0, p.type); remove(b, 0, q.type);
      if (p.type === PRISM && q.type === PRISM) {
        ev.fx.push({ kind: 'nova', x: bx, y: by, t: 0 });
        this.cells.forEach((_, i) => { const [x, y] = this.xy(i); push(i, 0.45 + 0.07 * dist(x - bx, y - by), PRISM, 'nova'); });
      } else if (p.type === PRISM || q.type === PRISM) {
        const o = p.type === PRISM ? q : p;
        if (!o.special) chainBolts(b, o.type, 0, (j, t) => push(j, t, o.type, 'p'));
        else chainBolts(b, o.type, 0, (j, t) => {
          const cp = this.cells[j].piece;
          if (!cp.special) {
            const special = o.special === 'b' || o.special === 's' ? o.special : this.rng() < 0.5 ? 'h' : 'v';
            cp.special = special;
            ev.converts.push({ i: j, id: cp.id, special, t });
          }
          push(j, t + 0.7, o.type, 'p');
          // névoa protegeria a peça convertida do primeiro acerto; o segundo a detona
        });
      } else if (p.special === 's' || q.special === 's') {
        if (p.special === q.special) for (let k = 0; k < 3; k++) spirit(b, 0.1, k % 2 ? p.type : q.type, null, k);
        else { const o = p.special === 's' ? q : p; spirit(b, 0.1, o.type, o.special); } // leva a varredura ou a bomba junto
      } else {
        const bombs = (p.special === 'b') + (q.special === 'b');
        if (bombs === 2) bomb(b, 2, 0, q.type, p.type);
        else if (bombs === 1) {
          ev.fx.push({ kind: 'charge', x: bx, y: by, t: 0, el: q.type, el2: p.type });
          for (let d = -1; d <= 1; d++) {
            const r = this.idx(bx, by + d), c = this.idx(bx + d, by);
            if (r >= 0) line(r, 'h', 0.2, d ? p.type : q.type);
            if (c >= 0) line(c, 'v', 0.35, d ? q.type : p.type);
          }
        } else { line(b, 'h', 0.05, q.type); line(b, 'v', 0.05, p.type); }
      }
    }

    const creations = [];
    groups.forEach((g, gi) => {
      const cells = [...g.cells];
      for (const i of cells) push(i, 0, g.type, 'g' + gi);
      let special = null;
      if (Math.max(g.h, g.v) >= 5) special = 'p';
      else if (g.h && g.v) special = 'b';
      else if (Math.max(g.h, g.v) === 4) special = this.lastDir ?? (this.rng() < 0.5 ? 'h' : 'v');
      else if (g.sq) special = 's';
      if (special) {
        const free = cells.filter((i) => !this.cells[i].fog);
        const at = free.find((i) => this.lastSwap?.includes(i)) ?? free[Math.floor(free.length / 2)];
        if (at !== undefined) creations.push({ i: at, special, type: g.type, from: cells });
      }
      const pts = cells.length * 20 * (mult + 1) + (special ? 200 : 0);
      if (special) this.score += 200;
      const mid = cells.reduce((s, i) => { const [x, y] = this.xy(i); return [s[0] + x / cells.length, s[1] + y / cells.length]; }, [0, 0]);
      ev.popups.push({ x: mid[0], y: mid[1], pts, el: g.type });
      const near = new Set(cells.flatMap((i) => this.neighbors(i)).filter((i) => !g.cells.has(i)));
      for (const i of near) {
        if (this.cells[i].blocker) damage(i, 0.05, g.type, 'g' + gi);
        else if (this.cells[i].fog && g.type === AIR) clearFog(i, 0.05, g.type);
      }
    });

    while (queue.length) {
      const q = pop(); if (q.fly && !land(q)) continue;
      const { i, t, el, src } = q;
      const c = this.cells[i];
      if (c.void) continue;
      if (c.blocker) { damage(i, t, el, src); continue; }
      if (c.fog) { clearFog(i, t, el); continue; }
      if (shielded.has(i) || !c.piece || c.piece.type === RELIC) continue;
      const p = remove(i, t, el, src);
      if (p.special || p.type === PRISM) trigger(i, p, t);
    }

    for (const { i, special, type, from } of creations) {
      if (this.cells[i].piece || this.cells[i].blocker) continue;
      const piece = special === 'p' ? this.make(PRISM) : this.make(type, special);
      this.cells[i].piece = piece;
      ev.created.push({ i, piece, from, el: type });
    }
    this.lastDir = null; this.lastSwap = null;
    return ev;
  }

  // melhor alvo para uma essência do elemento `el`: primeiro o que falta para vencer
  target(el, taken, settled) {
    const need = new Set(this.goals.filter((g) => this.goalLeft(g) > 0).map((g) => g.k)); let best = -1, top = -1;
    this.cells.forEach((c, i) => {
      if (c.void || c.source || taken.has(i) || c.piece?.type === RELIC || (!c.blocker && !c.piece)) return;
      if (c.blocker === 'seal') return; // o selo só cede a reações
      const kind = c.blocker ?? (c.fog ? 'fog' : null), r = !kind && this.living && c.ground && !settled.has(i) && REACTION[c.ground].el === el ? REACTION[c.ground].kind : null;
      let v = this.rng();
      if (kind) v += (need.has(kind) ? 10 : 3) + (WEAKNESS[kind] === el ? 1 : 0);
      if (!kind && c.rune) v += need.has('rune') ? 10 : 0;
      if (r) v += need.has(r) ? 11 : 2;
      if (r && need.has('seal') && this.neighbors(i).some((n) => this.cells[n].blocker === 'seal')) v += 12;
      if (!kind && c.piece.type <= AIR && need.has(ELEMENTS[c.piece.type])) v += 4;
      if (need.has('relic')) { const [x, y] = this.xy(i); for (let k = y - 1; k >= 0; k--) if (this.cells[k * this.w + x].piece?.type === RELIC) { v += 9 - (y - k); break; } }
      if (v > top) { top = v; best = i; }
    });
    return best;
  }

  // ---------- chão vivo ----------
  around(i) { const [x, y] = this.xy(i), out = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const n = this.idx(x + a, y + b); if (n >= 0 && n !== i) out.push(n); } return out; }
  bare(i) { const c = this.cells[i]; return !c.void && !c.blocker && !c.ground; }
  // mancha ligada à casa i, com a distância d; all: todas as manchas do mesmo tipo
  patch(i, all = false) {
    const kind = this.cells[i].ground, seen = new Map([[i, 0]]), q = [i];
    while (q.length) { const a = q.shift(); for (const n of this.neighbors(a)) if (!seen.has(n) && this.cells[n].ground === kind) { seen.set(n, seen.get(a) + 1); q.push(n); } }
    if (all) { const [x, y] = this.xy(i); this.cells.forEach((c, j) => { if (c.ground === kind && !seen.has(j)) { const [a, b] = this.xy(j); seen.set(j, Math.abs(a - x) + Math.abs(b - y)); } }); }
    return [...seen].map(([j, d]) => ({ i: j, d }));
  }
  // fim do turno: brasas esfriam e uma planta se alastra
  live() {
    const changes = [], plants = [];
    this.cells.forEach((c, i) => {
      if (c.source && ++c.life >= SPRING_TURNS) {
        c.life = 0; const free = this.around(i).filter((n) => this.bare(n));
        if (free.length) { const n = free[Math.floor(this.rng() * free.length)], q = this.cells[n]; q.ground = c.source; q.life = EMBER_TURNS + 1; if (c.source === 'plant') this.count.plant++; changes.push({ i: n, to: c.source, t: 0 }); }
      }
      if (c.ground === 'ember' && --c.life <= 0) { c.ground = null; changes.push({ i, to: null, t: 0 }); }
      if (c.ground === 'plant') for (const n of this.neighbors(i)) if (this.bare(n)) plants.push(n);
    });
    if (plants.length) { const n = plants[Math.floor(this.rng() * plants.length)]; this.cells[n].ground = 'plant'; this.count.plant++; changes.push({ i: n, to: 'plant', t: 0 }); }
    return changes;
  }

  // ---------- gravidade ----------
  // Simula em "ticks": cada peça anda no máximo uma célula por tick.
  settle() {
    const paths = new Map();
    const fresh = [];
    const log = (p, x, y, tick, from) => {
      if (!paths.has(p.id)) paths.set(p.id, { piece: p, path: [[from[0], from[1], tick]] });
      const path = paths.get(p.id).path, last = path[path.length - 1];
      if (last[2] < tick) path.push([last[0], last[1], tick]);
      path.push([x, y, tick + 1]);
    };
    // Procura quem alimenta a célula: índice, 'spawn', 'wait' ou 'dry' (coluna bloqueada)
    const feeder = (x, y) => {
      let gap = false;
      for (let k = y - 1; k >= 0; k--) {
        const c = this.cells[k * this.w + x];
        if (c.void) continue;
        if (c.blocker || c.fog) return 'dry';
        if (c.piece) return gap ? 'wait' : k * this.w + x;
        gap = true;
      }
      return gap ? 'wait' : 'spawn';
    };
    let tick = 0;
    for (; tick < 200; tick++) {
      let moved = false;
      const done = new Set();
      for (let y = this.h - 1; y >= 0; y--) for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x, c = this.cells[i];
        if (c.void || c.blocker || c.piece) continue;
        let f = feeder(x, y);
        if (f === 'wait') { moved = true; continue; }
        if (f === 'spawn') {
          c.piece = this.make(this.randType());
          fresh.push(c.piece);
          log(c.piece, x, y, tick, [x, y - 1]);
          done.add(c.piece.id); moved = true; continue;
        }
        if (f === 'dry') {
          const opts = [this.idx(x - 1, y - 1), this.idx(x + 1, y - 1)].filter((j) => j >= 0 && this.movable(j) && !done.has(this.cells[j].piece.id));
          if (!opts.length) continue;
          f = opts[Math.floor(this.rng() * opts.length)];
        }
        const p = this.cells[f].piece;
        if (done.has(p.id)) { moved = true; continue; }
        this.cells[f].piece = null; c.piece = p;
        log(p, x, y, tick, this.xy(f));
        done.add(p.id); moved = true;
      }
      if (!moved) break;
    }
    // Com só 4 elementos as cascatas não teriam fim: a maioria das peças novas
    // que cairia já combinada é sorteada de novo.
    const freshAt = new Map();
    this.cells.forEach((c, i) => { if (c.piece && fresh.includes(c.piece)) freshAt.set(i, c.piece); });
    for (const [i, p] of freshAt) {
      if (this.lineThrough(i) && this.rng() < 0.8) {
        const s = this.randType();
        for (let k = 0; k < 4 && this.lineThrough(i); k++) p.type = (s + k) % 4;
      }
    }
    return { k: 'fall', paths: [...paths.values()], ticks: tick };
  }

  takeRelics() {
    const out = [];
    this.cells.forEach((c, i) => {
      if (c.piece?.type !== RELIC) return;
      const [x, y] = this.xy(i);
      for (let k = y + 1; k < this.h; k++) if (!this.cells[k * this.w + x].void) return;
      out.push({ i, piece: c.piece });
      c.piece = null; this.count.relic++; this.score += 1000;
    });
    return out;
  }

  *fall() {
    for (;;) {
      const f = this.settle();
      if (f.paths.length) yield f;
      const relics = this.takeRelics();
      if (!relics.length) return;
      yield { k: 'relics', relics };
    }
  }

  *cascade() {
    for (;;) {
      const groups = this.findMatches();
      if (!groups.length) return;
      yield this.blast({ groups });
      this.chain++;
      yield* this.fall();
    }
  }

  // ---------- turnos ----------
  *play(a, b, free = false) {
    if (!this.movable(a) || !this.movable(b) || !this.adjacent(a, b)) return false;
    const valid = this.validSwap(a, b);
    if (!valid && !free) { yield { k: 'swap', a, b, ok: false }; return false; }
    const combo = this.isCombo(a, b);
    this.swapRaw(a, b);
    if (!free) this.moves--;
    this.chain = 0; this.lavaHit = false; this.reacts = 0;
    yield { k: 'swap', a, b, ok: true };
    this.sow = true;
    this.lastSwap = [b, a];
    this.lastDir = Math.abs(a - b) === 1 ? 'h' : 'v';
    if (combo) {
      yield this.blast({ swap: [a, b] });
      this.chain++;
    }
    yield* this.fall();
    yield* this.cascade();
    yield* this.endTurn(free);
    return true;
  }

  // Martelo: atinge uma célula qualquer (quebra o obstáculo inteiro).
  *smash(i) {
    const c = this.cells[i];
    if (c.void || c.source || c.piece?.type === RELIC) return false;
    this.chain = 0;
    if (c.blocker) c.hp = 1;
    yield this.blast({ seeds: [[i, 0.05, c.piece ? Math.min(c.piece.type, PRISM) : EARTH, 'hammer']] });
    this.chain++;
    yield* this.fall();
    yield* this.cascade();
    yield* this.endTurn(true);
    return true;
  }

  // Poder: explosão 3x3 do elemento na casa escolhida, sem gastar jogada. Acende as reações e marca o chão.
  canCast(i, el) { const c = this.cells[i]; return !!c && !c.void && this.power?.[el] >= CHARGE; }
  *cast(i, el) {
    if (!this.canCast(i, el)) return false;
    this.power[el] = 0; this.chain = 0; this.reacts = 0;
    yield this.blast({ cast: [i, el] });
    this.chain++;
    yield* this.fall();
    yield* this.cascade();
    yield* this.endTurn(true);
    return true;
  }

  // a peça radiante perde força a cada jogada; apagada ou usada, outra surge depois
  twinkle() {
    if (this.star) {
      const alive = this.cells.some((c) => c.piece?.id === this.star.id);
      if (alive && --this.star.left > 0) return { k: 'star', id: this.star.id, left: this.star.left };
      this.star = null; this.starIn = STAR_EVERY; return { k: 'star', id: null };
    }
    if (--this.starIn > 0) return null;
    const pool = this.cells.flatMap((c, i) => (this.movable(i) && isElement(c.piece) && !c.piece.special && !(this.power?.[c.piece.type] >= CHARGE) ? [i] : []));
    if (!pool.length) return null;
    const i = pool[Math.floor(this.rng() * pool.length)]; this.star = { id: this.cells[i].piece.id, left: STAR_TURNS }; this.starIn = STAR_EVERY;
    return { k: 'star', id: this.star.id, left: STAR_TURNS, fresh: true, i };
  }

  *endTurn(free) {
    if (this.won()) return;
    // reação em cadeia: a partir da segunda na mesma jogada, ganha jogadas (até 2)
    if (!free && this.reacts > 1) { const n = Math.min(this.reacts - 1, 2); this.moves += n; yield { k: 'bonus', n }; }
    if (!free && this.living) { const changes = this.live(); if (changes.length) yield { k: 'ground', changes }; if (this.won()) return; }
    if (!free && !this.lavaHit) {
      const opts = [];
      this.cells.forEach((c, i) => {
        if (c.blocker !== 'lava') return;
        for (const n of this.neighbors(i)) if (this.movable(n) && isElement(this.cells[n].piece) && !this.cells[n].piece.special) opts.push([i, n]);
      });
      if (opts.length) {
        const [from, to] = opts[Math.floor(this.rng() * opts.length)];
        const c = this.cells[to], piece = c.piece;
        c.piece = null; c.blocker = 'lava'; c.hp = 2; c.ground = null;
        yield { k: 'lava', from, to, piece };
      }
    }
    if (!free) { const s = this.twinkle(); if (s) yield s; }
    if (!this.possibleMoves(1).length) yield* this.shuffle();
  }

  // presente de início de fase: transforma peças comuns em especiais ('h' = linha ou coluna)
  gift(list) {
    const free = this.cells.flatMap((c, i) => (c.piece && isElement(c.piece) && !c.piece.special && !c.fog ? [i] : [])), got = [];
    for (const s of list) {
      if (!free.length) break; const i = free.splice(Math.floor(this.rng() * free.length), 1)[0], c = this.cells[i];
      if (s === 'p') c.piece = this.make(PRISM); else c.piece.special = s === 'h' && this.rng() < 0.5 ? 'v' : s;
      got.push(i);
    }
    return got;
  }

  *shuffle() {
    const slots = [];
    this.cells.forEach((c, i) => { if (this.movable(i) && c.piece.type !== RELIC) slots.push(i); });
    const pieces = slots.map((i) => this.cells[i].piece);
    for (let tries = 0; tries < 300; tries++) {
      for (let k = pieces.length - 1; k > 0; k--) {
        const j = Math.floor(this.rng() * (k + 1));
        [pieces[k], pieces[j]] = [pieces[j], pieces[k]];
      }
      // tabuleiros muito fechados podem não ter solução só permutando
      if (tries > 150) for (const p of pieces) if (isElement(p) && !p.special) p.type = this.randType();
      slots.forEach((i, k) => { this.cells[i].piece = pieces[k]; });
      if (!this.findMatches().length && this.possibleMoves(1).length) break;
    }
    yield { k: 'shuffle', at: slots.map((i) => ({ i, piece: this.cells[i].piece })) };
    this.chain = 0;
    yield* this.cascade();
  }

  // Bônus final: jogadas restantes viram especiais e tudo explode.
  *finale() {
    this.star = null; this.power = null;
    this.chain = 1;
    if (this.moves > 0) {
      const pool = this.cells.flatMap((c, i) => (this.movable(i) && isElement(c.piece) && !c.piece.special ? [i] : []));
      const picks = [];
      while (this.moves > 0 && pool.length && picks.length < 14) {
        const i = pool.splice(Math.floor(this.rng() * pool.length), 1)[0];
        const r = this.rng(), p = this.cells[i].piece;
        p.special = r < 0.4 ? 'h' : r < 0.8 ? 'v' : 'b';
        picks.push({ i, id: p.id, special: p.special, t: picks.length * 0.09 });
        this.moves--; this.score += 500;
      }
      this.score += this.moves * 500; this.moves = 0;
      yield { k: 'finale', picks };
    }
    for (let guard = 0; guard < 12; guard++) {
      const s = this.cells.flatMap((c, i) => (c.piece && !c.fog && (c.piece.special || c.piece.type === PRISM) ? [i] : []));
      if (!s.length) break;
      yield this.blast({ seeds: s.map((i, k) => [i, k * 0.12, this.cells[i].piece.type, 'end' + k]) });
      yield* this.fall();
      yield* this.cascade();
    }
  }
}
