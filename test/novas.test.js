import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, mulberry, FIRE, WATER, EARTH, PRISM } from '../src/core/board.js';
import { LEVELS, WORLDS, chapterOf, chapterStart, chapterEnd } from '../src/core/levels.js';
import { autoplay } from '../src/core/bot.js';

const run = (it) => [...it], NEW = LEVELS.slice(100);
const mirror = (m) => m.map((r) => [...r].reverse().join(''));

test('200 fases, nenhuma repetida, nem espelhada', () => {
  assert.equal(LEVELS.length, 200);
  const seen = new Map(), key = (l, m) => [m.join('/'), l.mix, JSON.stringify(l.arm)].join('|');
  LEVELS.forEach((l, n) => {
    const a = key(l, l.map), b = key(l, mirror(l.map)); for (const k of n < 100 ? [a] : [a, b]) assert.ok(!seen.has(k), `fase ${n + 1} repete a ${seen.get(k)}`); seen.set(a, n + 1);
  });
  assert.equal(new Set(NEW.map((l) => l.name)).size, 100);
  for (const [n, l] of NEW.entries()) { assert.ok(l.map.every((r) => r.length === l.map[0].length), `mapa torto: ${n + 101}`); assert.ok(l.map.length <= 8 && l.map[0].length <= 8); }
});

test('os capítulos cobrem todas as fases, sem buraco', () => {
  let n = 0; for (let c = 0; c < WORLDS.length; c++) { assert.equal(chapterStart(c), n); for (; n < chapterEnd(c); n++) assert.equal(chapterOf(n), c); } assert.equal(n, LEVELS.length);
});

test('o selo só cede ao próprio elemento, ao martelo e à suprema', () => {
  const mk = () => new Board({ map: ['....', '.4..', '....', '....'], moves: 9, goals: [['seal']] }, mulberry(3)), hit = (el, src = 'l') => { const b = mk(); b.blast({ seeds: [[5, 0, el, src]] }); return b.count.seal; };
  assert.deepEqual([hit(WATER), hit(EARTH), hit(FIRE), hit(PRISM)], [0, 0, 1, 1]); assert.equal(hit(EARTH, 'hammer'), 1); assert.equal(hit(EARTH, 'x3@0'), 1);
});

test('elemento raro ou ausente e peças já colocadas', () => {
  for (const l of NEW.filter((q) => q.mix || q.arm)) {
    const b = new Board(l, mulberry(5)); for (const [x, y, s] of l.arm ?? []) { const p = b.cells[b.idx(x, y)].piece; assert.ok(s === 'p' ? p.type === PRISM : p.special === s, l.name); }
    if (l.mix) for (let k = 0; k < 3; k++) { run(b.play(...b.possibleMoves()[0])); for (const c of b.cells) if (c.piece && c.piece.type < 4) assert.ok(l.mix.includes(c.piece.type), l.name); }
  }
});

test('as fases novas podem ser vencidas', () => {
  for (const l of NEW) assert.ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some((s) => autoplay(l, s, 0.85).won), l.name);
});

test('o que fazer muda a cada fase nova: nenhuma combinação de metas se repete', () => {
  const S = NEW.map((l) => l.goals.map((g) => g[0]).sort().join('+')); assert.equal(new Set(S).size, 100);
});

test('cada capítulo tem um cenário só dele, com imagem e profundidade', async () => {
  const { existsSync } = await import('node:fs'); assert.equal(new Set(WORLDS.map((w) => w.plate)).size, WORLDS.length); const kind = (p) => (p < 4 ? p : p < 12 ? 0 : p < 17 ? 1 : p < 23 ? 2 : 3);
  WORLDS.forEach((w, c) => { assert.equal(kind(w.plate), w.w, w.name); for (const f of ['', 'd']) assert.ok(existsSync(new URL(`../src/assets/w${w.plate}${f}.webp`, import.meta.url)), w.name); if (c) assert.notEqual(w.w, WORLDS[c - 1].w); });
});
