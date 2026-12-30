import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as D from '../src/core/daily.js';
import { evaluate } from '../src/core/bot.js';
import { check, nameOf } from '../firebase/functions/regras.js';
import { replay as served } from '../firebase/functions/jogo.js';
import { clean } from '../src/core/merge.js';
import { credit } from '../src/shop.js';
import { CLOUD } from '../src/config.js';

function playDay(key) { const b = D.dailyBoard(key), log = []; while (b.moves > 0 && !b.won()) { const m = b.possibleMoves().map((x) => [evaluate(b, x), x]).sort((p, q) => q[0] - p[0])[0][1]; log.push(m); [...b.play(...m)]; } return log; }

test('servidor: as regras empacotadas são as mesmas do jogo (rode "npm run nuvem" se falhar)', () => {
  let won = 0;
  for (let i = 0; i < 20; i++) { const k = D.addDays('2026-12-28', i), log = playDay(k), a = D.replay(k, log); assert.deepEqual(served(k, log), a); won += a.won; }
  assert.ok(won > 8);
});

test('servidor: só aceita partida real, vencida e do dia', () => {
  let k = '2026-12-28', log; do { k = D.addDays(k, 1); log = playDay(k); } while (!D.replay(k, log).won);
  const noon = new Date(k + 'T12:00:00Z');
  assert.equal(check({ day: k, moves: log }, noon).score, D.replay(k, log).score);
  assert.ok(check({ day: k, moves: log, score: 9e9 }, noon).score < 1e7);
  for (const bad of [null, {}, { day: k }, { day: k, moves: [[0, 1, 2]] }, { day: k, moves: [] }, { day: 'ontem', moves: log }, { day: '2026-99-99', moves: log }]) assert.ok(check(bad, noon).error);
  assert.equal(check({ day: k, moves: log }, new Date(noon.getTime() + 3 * 864e5)).error, 'fora do prazo');
  assert.match(nameOf('a1b2'), /^\S+ d[aoe] \S+ \d{4}$/); assert.equal(nameOf('x'), nameOf('x'));
});

test('compras: cada uma é entregue uma única vez', () => {
  const s = { boosters: { hammer: 0, wind: 0, tide: 0 } }, buy = [{ id: 'play_GPA.1-2', product: 'bolsa' }, { id: 'x', product: 'nada' }];
  assert.equal(credit(s, buy), 1); assert.equal(credit(s, buy), 0); assert.deepEqual(s.boosters, { hammer: 3, wind: 3, tide: 3 }); assert.deepEqual(s.paid, ['play_GPA.1-2']); assert.deepEqual(clean({ paid: ['play_GPA.1-2', 7, '<b>', {}] }).paid, ['play_GPA.1-2', 7]);
});

test('nenhuma chave secreta no código do jogo', () => {
  assert.ok(!CLOUD.key || /^AIza/.test(CLOUD.key));
  for (const f of fs.readdirSync('src').filter((n) => n.endsWith('.js'))) assert.ok(!/BEGIN PRIVATE KEY|"private_key"|sk_live_|APP_USR-/.test(fs.readFileSync('src/' + f, 'utf8')), f);
});
