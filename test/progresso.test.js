import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, mulberry, FIRE, EARTH } from '../src/core/board.js';
import { LEVELS, WORLDS, chapterOf, chapterEnd } from '../src/core/levels.js';
import { DAILY } from '../src/core/dailies.js';
import { evaluate } from '../src/core/bot.js';
import * as D from '../src/core/daily.js';
import { merge, clean, portable, toCode, fromCode } from '../src/core/merge.js';

const blank = (map) => new Board({ moves: 9, goals: [['burn', 99]], stars: [1, 2, 3], map, living: true }, mulberry(3));
const seal = (b) => b.cells.findIndex((c) => c.blocker === 'seal');

test('100 fases em 12 capítulos, sem mapas repetidos', () => {
  assert.equal(LEVELS.length, 100); assert.equal(new Set(LEVELS.map((l) => l.map.join())).size, 100);
  assert.equal(chapterOf(0), 0); assert.equal(chapterOf(8), 1); assert.equal(chapterOf(99), 11);
  let n = 0; WORLDS.forEach((_, c) => { assert.equal(chapterOf(n), c); n = chapterEnd(c); }); assert.equal(n, 100);
});

test('selo: combinação não quebra, reação quebra', () => {
  const b = blank(['........', '........', '...s....', '........', '........', '........', '........', '........']), i = seal(b);
  b.sow = false; b.chain = 0; b.reacts = 0;
  b.blast({ seeds: [[i, 0, FIRE, 'seed']] }); assert.equal(b.cells[i].hp, 1);
  b.cells[i + 1].ground = 'plant'; b.blast({ seeds: [[i + 1, 0, FIRE, 'seed']] });
  assert.equal(b.cells[i].blocker, null); assert.equal(b.count.seal, 1);
});

test('nascente: não quebra, verte ao ser atingida e a cada dois turnos', () => {
  const b = blank(['........', '........', '...P....', '........', '........', '........', '........', '........']), i = b.cells.findIndex((c) => c.source);
  const plants = () => b.cells.filter((c) => c.ground === 'plant').length;
  b.chain = 0; b.reacts = 0; b.blast({ seeds: [[i, 0, EARTH, 'seed']] }); assert.equal(plants(), 1); assert.equal(b.cells[i].blocker, 'spring');
  const c = blank(['........', '........', '...W....', '........', '........', '........', '........', '........']), n = () => c.cells.filter((q) => q.ground === 'puddle').length;
  c.live(); assert.equal(n(), 0); c.live(); assert.equal(n(), 1);
  assert.equal([...b.smash(i)].length, 0);
});

test('desafio do dia: igual para todos, muda a cada dia, válido por um ano', () => {
  const key = '2026-12-28', look = (k) => D.dailyBoard(k).cells.map((c) => c.piece?.type ?? '-').join('');
  assert.equal(look(key), look(key)); assert.notEqual(look(key), look(D.addDays(key, 1))); assert.equal(D.weekday(key), 0);
  for (let i = 0; i < 366; i++) { const b = D.dailyBoard(D.addDays(key, i)); assert.ok(b.possibleMoves(1).length); assert.equal(b.findMatches().length, 0); }
  assert.equal(D.addDays('2027-02-28', 1), '2027-03-01'); assert.equal(D.weekKey('2027-01-03'), '2026-12-28');
});

test('replay: refaz a partida com a mesma pontuação e recusa trapaças', () => {
  let won = 0;
  for (let d = 0; d < 12; d++) {
    const key = D.addDays('2026-12-28', d), b = D.dailyBoard(key), log = [];
    while (b.moves > 0 && !b.won()) { const m = b.possibleMoves().map((x) => [evaluate(b, x), x]).sort((p, q) => q[0] - p[0])[0][1]; log.push(m); [...b.play(...m)]; }
    if (b.won()) { [...b.finale()]; won++; }
    assert.deepEqual(D.replay(key, JSON.parse(JSON.stringify(log))), { won: b.won(), score: b.score });
    assert.ok(!D.replay(key, log.slice(0, 1))?.won || log.length === 1);
    assert.equal(D.replay(key, [[0, 63]]), null); assert.equal(D.replay(key, 'x'), null); assert.equal(D.replay(key, [...log, log[0], ...Array(60).fill([0, 1])]), null);
  }
  assert.ok(won >= 6);
});

test('sequência diária e prêmios', () => {
  const d = D.emptyDaily(); let k = '2026-12-28'; const gifts = [];
  for (let i = 0; i < 7; i++) { gifts.push(D.winDaily(d, k, 1000 + i).gifts.length); assert.equal(D.winDaily(d, k, 5).gifts.length, 0); k = D.addDays(k, 1); }
  assert.deepEqual(gifts, [1, 1, 2, 1, 1, 1, 4]); assert.equal(d.streak, 7); assert.equal(D.streakNow(d, k), 7);
  k = D.addDays(k, 1); assert.equal(D.streakNow(d, k), 0); D.winDaily(d, k, 10); assert.equal(d.streak, 1); assert.equal(d.best['2026-12-28'], 1000);
});

test('evento da semana: prêmios uma vez só e recomeço na segunda', () => {
  const w = { id: null, pts: 0, got: 0 };
  assert.deepEqual(D.addWeek(w, '2026-12-28', 249), []); assert.deepEqual(D.addWeek(w, '2027-01-03', 1), ['hammer']); assert.deepEqual(D.addWeek(w, '2027-01-03', 5), []);
  assert.deepEqual(D.addWeek(w, '2027-01-04', 1500), ['hammer', 'wind', 'tide', 'hammer']); assert.equal(w.pts, 1500);
  assert.notEqual(D.eventOf('2026-12-28').el, D.eventOf('2027-01-04').el);
});

test('união de progressos: nada se perde e o código volta igual', () => {
  const a = { stars: [3, 1], best: [900, 100], boosters: { hammer: 1, wind: 0, tide: 2 }, streak: 4, daily: { best: { '2026-12-28': 5 }, last: '2026-12-28', streak: 1, top: 5 }, week: { id: '2026-12-28', pts: 300, got: 1 }, paid: [7], at: 20 };
  const b = { stars: [1, 2, 1], best: [500, 700, 50], boosters: { hammer: 9, wind: 9, tide: 9 }, streak: 0, daily: { best: { '2026-12-28': 9, '2026-12-27': 2 }, last: '2026-12-28', streak: 2, top: 9 }, week: { id: '2026-12-28', pts: 200, got: 0 }, at: 10 };
  const m = merge(a, b); assert.deepEqual(m.stars, [3, 2, 1]); assert.deepEqual(m.best, [900, 700, 50]); assert.deepEqual(m.boosters, a.boosters); assert.equal(m.daily.best['2026-12-28'], 9); assert.equal(m.daily.streak, 2); assert.equal(m.week.pts, 300);
  assert.deepEqual(merge(b, a).stars, m.stars); assert.deepEqual(portable(merge(m, m)), portable(m));
  assert.deepEqual(fromCode(toCode(a)), portable(a)); assert.equal(fromCode('MG1.x.abc'), null); assert.equal(fromCode('oi'), null);
  assert.deepEqual(clean({ stars: ['x', 99, -1], boosters: { hammer: 1e9 }, daily: { best: { '<b>': 1 } } }).stars, [0, 3, 0]); assert.equal(clean(null), null);
});
