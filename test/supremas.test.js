import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, mulberry, FIRE, WATER, EARTH, AIR, PRISM } from '../src/core/board.js';

// tabuleiro 8x8 sem combinações prontas
const make = (map) => { const b = new Board({ map: map ?? Array(8).fill('........'), moves: 20, goals: [['fire', 99]], stars: [1, 2, 3] }, mulberry(5)); b.cells.forEach((c, i) => { if (c.piece) { const x = i % 8, y = Math.floor(i / 8); c.piece.type = (x + (y % 2) * 2) % 4; } }); return b; };
const set = (b, type, list) => list.forEach(([x, y]) => { b.cells[b.idx(x, y)].piece.type = type; });
const sup = (b, x, y, type, special = 'x') => { const p = b.cells[b.idx(x, y)].piece; p.type = type; p.special = type === PRISM ? null : special; };
const fire = (b, a, c) => { b.swapRaw(a, c); return b.blast({ swap: [a, c] }); };

test('6 ligadas criam a suprema do elemento; 5 em linha seguem criando prisma', () => {
  for (const shape of [[[2, 2], [3, 2], [4, 2], [5, 2], [2, 3], [2, 4]], [[2, 2], [3, 2], [4, 2], [2, 3], [3, 3], [4, 3]]]) for (const el of [FIRE, WATER, EARTH, AIR]) {
    const b = make(); b.cells.forEach((c, i) => { c.piece.type = (el + 1 + (((i % 8) + Math.floor(i / 8)) % 3)) % 4; }); set(b, el, shape);
    const g = b.findMatches().filter((q) => q.type === el); const ev = b.blast({ groups: g });
    assert.equal(ev.created.length, 1); assert.equal(ev.created[0].piece.special, 'x'); assert.equal(ev.created[0].piece.type, el);
  }
  const b = make(); b.cells.forEach((c, i) => { c.piece.type = (WATER + 1 + (((i % 8) + Math.floor(i / 8)) % 3)) % 4; }); set(b, WATER, [[1, 4], [2, 4], [3, 4], [4, 4], [5, 4]]); const g = b.findMatches().find((q) => q.type === WATER);
  assert.equal(g.cells.size, 5); assert.equal(b.blast({ groups: [g] }).created[0].piece.type, PRISM);
});

test('cada suprema tem o seu poder, mais forte que o prisma, e age com qualquer vizinha', () => {
  const p = make(); sup(p, 3, 3, PRISM); const prism = fire(p, p.idx(4, 3), p.idx(3, 3)).clears.length;
  for (const el of [FIRE, WATER, EARTH, AIR]) {
    const b = make(); sup(b, 3, 3, el); assert.ok(b.validSwap(b.idx(3, 3), b.idx(4, 3)));
    const ev = fire(b, b.idx(4, 3), b.idx(3, 3)); assert.ok(ev.fx.some((f) => f.kind === 'supreme' && f.el === el)); assert.ok(ev.clears.length > prism, `${el}: ${ev.clears.length} x ${prism}`);
  }
});

test('Cataclismo atinge todo obstáculo e Ciclone sopra toda a névoa', () => {
  const map = ['a......a', '........', 'f......f', '........', '........', '........', '..f.....', '1.......'];
  let b = make(map); sup(b, 3, 3, EARTH); let ev = fire(b, b.idx(4, 3), b.idx(3, 3)); assert.equal(ev.damage.filter((d) => d.kind === 'stone').length, 2); assert.ok(ev.damage.some((d) => d.kind === 'ice'));
  b = make(map); sup(b, 3, 3, AIR); ev = fire(b, b.idx(4, 3), b.idx(3, 3)); assert.equal(ev.damage.filter((d) => d.kind === 'fog').length, 3);
});

test('suprema com suprema ou com prisma varre o tabuleiro inteiro', () => {
  for (const o of [PRISM, AIR]) { const b = make(); sup(b, 3, 3, FIRE); sup(b, 4, 3, o); fire(b, b.idx(3, 3), b.idx(4, 3)); assert.ok(b.cells.every((c) => !c.piece)); }
});

test('partidas inteiras com supremas terminam sem travar', async () => {
  const { autoplay } = await import('../src/core/bot.js'), { LEVELS } = await import('../src/core/levels.js');
  for (const n of [4, 23, 60, 99]) for (let k = 0; k < 3; k++) { const { board } = autoplay(LEVELS[n], 100 + k); assert.ok(board.cells.every((c) => c.void || c.blocker || c.piece)); }
});
