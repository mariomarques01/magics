import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, CHARGE, mulberry, FIRE, WATER, EARTH, AIR, PRISM } from '../src/core/board.js';
import { LEVELS, POWER_FROM, RADIANT_FROM } from '../src/core/levels.js';
import { addDays, dailyBoard, replay } from '../src/core/daily.js';

const CH = { F: FIRE, W: WATER, E: EARTH, A: AIR };
function board(rows, more = {}) {
  const b = new Board({ map: rows.map((r) => r.replace(/[FWEA]/g, '.')), moves: 20, goals: [['score', 1e9]], ...more }, mulberry(1));
  rows.join('').split('').forEach((ch, i) => { if (ch in CH) b.cells[i].piece = b.make(CH[ch]); });
  return b;
}
const run = (it) => [...it];

test('quadrado de 4 cria uma essência; linha de 4 e L continuam valendo mais', () => {
  const b = board(['FFWA', 'FWEA', 'WFAE', 'EAWE']), it = b.play(b.idx(1, 1), b.idx(1, 2)); it.next();
  const ev = it.next().value; assert.equal(ev.clears.length, 4); assert.equal(ev.created[0].piece.special, 's'); assert.equal(ev.created[0].i, b.idx(1, 1));
  const c = board(['FFFF', 'FFWA', 'WEAE', 'EAWE']); assert.notEqual(c.blast({ groups: c.findMatches() }).created[0].piece.special, 's');
});

test('tabuleiro novo não traz quadrados prontos', () => {
  for (let s = 0; s < 40; s++) { const b = new Board(LEVELS[s], mulberry(s)); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) assert.ok(!b.squareAt(x, y)); }
});

test('essência vai ao que falta para vencer', () => {
  const b = board(['FWEA', 'WEAF', 'EAFW', 'AFW3'], { goals: [['ice', 1]] }); b.cells[0].piece.special = 's';
  const ev = b.blast({ seeds: [[0, 0, FIRE, 'x']] }), f = ev.fx.find((q) => q.kind === 'spirit');
  assert.deepEqual([f.tx, f.ty], [3, 3]); assert.equal(b.cells[15].hp, 1); // fogo tira duas camadas
});

test('fusões da essência: leva a bomba, trio e com prisma', () => {
  const mk = (p, q) => { const b = board(['FWEA', 'WEAF', 'EAFW', 'AFWE']); Object.assign(b.cells[0], { piece: b.make(...p) }); b.cells[1].piece = b.make(...q); b.swapRaw(0, 1); return b.blast({ swap: [0, 1] }); };
  let ev = mk([FIRE, 's'], [WATER, 'b']); assert.equal(ev.fx.filter((f) => f.kind === 'spirit').length, 1); assert.ok(ev.fx.some((f) => f.kind === 'bomb'));
  ev = mk([FIRE, 's'], [WATER, 's']); const t = ev.fx.filter((f) => f.kind === 'spirit').map((f) => f.tx + ',' + f.ty); assert.equal(new Set(t).size, 3);
  ev = mk([FIRE, 's'], [PRISM, null]); assert.ok(ev.converts.length && ev.converts.every((c) => c.special === 's'));
});

test('poder: enche com peças destruídas, não gasta jogada, acerta fraqueza e esvazia', () => {
  const b = board(['EAEA', 'AEAE', 'EAEA', 'AEA2'], { power: true }); assert.deepEqual(run(b.cast(0, FIRE)), []);
  b.power[FIRE] = CHARGE; const ev = b.cast(b.idx(2, 2), FIRE).next().value;
  assert.equal(b.power[FIRE], 0); assert.equal(b.moves, 20); assert.equal(b.cells[15].blocker, null); assert.equal(ev.clears.length, 8); assert.deepEqual(b.power, [0, 0, 0, 0]); // o próprio golpe não recarrega
  b.blast({ seeds: [[0, 0, EARTH, 'x']] }); assert.equal(b.power[EARTH], 1);
});

test('poder acende reações do chão', () => {
  const b = board(['EAEA', 'AEAE', 'EAEA', 'AEAE'], { power: true, living: true }); b.cells[5].ground = 'plant'; b.cells[6].ground = 'plant'; b.power[FIRE] = CHARGE;
  assert.equal(b.cast(5, FIRE).next().value.reactions[0].kind, 'burn'); assert.equal(b.count.burn, 2);
});

test('peça radiante: surge, conta, apaga e vale meio poder', () => {
  const b = board(['EAEA', 'AEAE', 'EAEA', 'AEAE'], { power: true, radiant: true }); let s; do s = b.twinkle(); while (!s);
  assert.ok(s.fresh); const i = b.cells.findIndex((c) => c.piece.id === s.id), el = b.cells[i].piece.type;
  assert.deepEqual([b.twinkle().left, b.twinkle().left, b.twinkle().left, b.twinkle().id], [3, 2, 1, null]);
  do s = b.twinkle(); while (!s); const j = b.cells.findIndex((c) => c.piece.id === s.id), e2 = b.cells[j].piece.type, ev = b.blast({ seeds: [[j, 0, FIRE, 'x']] });
  assert.equal(ev.star.el, e2); assert.equal(b.power[e2], Math.ceil(CHARGE / 2)); assert.equal(b.star, null); assert.ok(el <= AIR);
});

test('mecânicas entram aos poucos', () => {
  assert.ok(!LEVELS[POWER_FROM - 1].power && LEVELS[POWER_FROM].power && !LEVELS[RADIANT_FROM - 1].radiant && LEVELS[RADIANT_FROM].radiant);
});

test('desafio do dia: poderes entram no registro e só valem cheios', () => {
  let casts = 0; const key = '2027-01-05';
  for (let d = 0; d < 12; d++) {
    const k = addDays(key, d), b = dailyBoard(k), log = [];
    while (b.moves > 0 && !b.won()) {
      const el = b.power.findIndex((v) => v >= CHARGE), i = b.cells.findIndex((_, c) => el >= 0 && b.canCast(c, el));
      if (i >= 0) { log.push([i, -1 - el]); casts++; run(b.cast(i, el)); } else { const m = b.possibleMoves().at(-1); log.push(m); run(b.play(...m)); }
    }
    const won = b.won(), r = replay(k, log); assert.equal(r.won, won); if (!won) assert.equal(r.score, b.score);
  }
  assert.ok(casts > 0);
  assert.equal(replay(key, [[0, -1]]), null); assert.equal(replay(key, [[0, -9]]), null);
});
