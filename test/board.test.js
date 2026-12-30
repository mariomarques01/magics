import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, mulberry, FIRE, WATER, EARTH, AIR, PRISM, RELIC } from '../src/core/board.js';
import { LEVELS } from '../src/core/levels.js';
import { autoplay } from '../src/core/bot.js';

const CH = { F: FIRE, W: WATER, E: EARTH, A: AIR };
// monta um tabuleiro com peças exatas; '#' = vazio
function board(rows, seed = 1) {
  const b = new Board({ map: rows.map((r) => r.replace(/[FWEA]/g, '.')), moves: 20, goals: [['score', 1e9]] }, mulberry(seed));
  rows.join('').split('').forEach((ch, i) => { if (ch in CH) b.cells[i].piece = b.make(CH[ch]); });
  return b;
}
const at = (b, x, y) => b.cells[b.idx(x, y)];

test('combinação de 4 cria especial de linha, 5 cria prisma, L cria bomba, 6 cria suprema', () => {
  let b = board(['FFWF', 'WEFE', 'EAWA', 'AWEW']);
  let it = b.play(b.idx(2, 0), b.idx(2, 1));
  it.next();
  let ev = it.next().value;
  assert.equal(ev.created[0].piece.special, 'v');

  b = board(['FFWFF', 'WEFEA', 'EAWAE', 'AWEWA', 'WEAEW']);
  it = b.play(b.idx(2, 0), b.idx(2, 1)); it.next(); ev = it.next().value;
  assert.equal(ev.created[0].piece.type, PRISM);

  b = board(['WFEA', 'AFWE', 'FEFA', 'EFAW']);
  it = b.play(b.idx(1, 2), b.idx(1, 3)); it.next(); ev = it.next().value;
  assert.equal(ev.created[0].piece.special, 'b');

  // o mesmo L com uma peça a mais soma 6: suprema
  b = board(['WFEA', 'AFWE', 'FEFF', 'EFAW']);
  it = b.play(b.idx(1, 2), b.idx(1, 3)); it.next(); ev = it.next().value;
  assert.equal(ev.created[0].piece.special, 'x');
});

test('troca sem combinação não gasta jogada e não altera o tabuleiro', () => {
  const b = board(['FWEA', 'EAFW', 'FWEA', 'EAFW']);
  const before = b.cells.map((c) => c.piece.id).join();
  const phases = [...b.play(0, 1)];
  assert.deepEqual(phases.map((p) => p.ok), [false]);
  assert.equal(b.moves, 20);
  assert.equal(b.cells.map((c) => c.piece.id).join(), before);
});

test('fraquezas: fogo tira 2 camadas de gelo, água tira 1', () => {
  for (const [ch, left] of [['F', 1], ['W', 2]]) {
    const b = board(['EAEA', 'AEAE', 'EAEA', '...3'].map((r) => r));
    for (let x = 0; x < 3; x++) at(b, x, 3).piece = b.make(CH[ch]);
    b.blast({ groups: b.findMatches().filter((g) => g.type === CH[ch]) });
    assert.equal(at(b, 3, 3).hp, left);
  }
});

test('névoa protege a peça uma vez e relíquia não é destruída', () => {
  const b = board(['EAEA', 'AEAE', 'EAEA', 'AEAE']);
  at(b, 0, 0).fog = true; at(b, 1, 0).piece = b.make(RELIC);
  b.blast({ seeds: [[0, 0, FIRE, 'a'], [1, 0, FIRE, 'a']] });
  assert.equal(at(b, 0, 0).fog, false);
  assert.ok(at(b, 0, 0).piece);
  assert.equal(at(b, 1, 0).piece.type, RELIC);
});

test('prisma + prisma limpa o tabuleiro', () => {
  const b = board(['EAEA', 'AEAE', 'EAEA', 'AEAE']);
  at(b, 0, 0).piece = b.make(PRISM); at(b, 1, 0).piece = b.make(PRISM);
  const it = b.play(0, 1); it.next();
  assert.equal(it.next().value.clears.length, 16);
});

test('todas as fases: tabuleiro válido, sem buracos após cada turno, vencíveis', () => {
  LEVELS.forEach((lv, n) => {
    assert.ok(lv.map.every((r) => r.length === lv.map[0].length), `mapa ${n + 1}`);
    const b = new Board(lv, mulberry(n + 1));
    assert.equal(b.findMatches().length, 0);
    for (let k = 0; k < 15 && b.moves && !b.won(); k++) {
      const mv = b.possibleMoves();
      assert.ok(mv.length, `fase ${n + 1} sem jogadas`);
      [...b.play(...mv[Math.floor(b.rng() * mv.length)])];
      assert.equal(b.findMatches().length, 0);
    }
    [...b.finale()];
    let wins = 0;
    for (let s = 0; s < 12; s++) wins += autoplay(lv, s, 0.8).won;
    assert.ok(wins >= 2, `fase ${n + 1}: ${wins}/12 vitórias`);
  });
});

test('formas dos elementos mudam a cada fase', async () => {
  const { formsOf, FORMS } = await import('../src/core/forms.js');
  for (let n = 0; n < LEVELS.length; n++) {
    assert.ok(formsOf(n).every((f, e) => FORMS[e][f]));
    if (n) assert.notDeepEqual(formsOf(n), formsOf(n - 1));
  }
});

test('sons: sem estouro, sem falhas numéricas e com duração razoável', async () => {
  const { SOUNDS, render } = await import('../src/synth.js');
  for (const n of Object.keys(SOUNDS)) for (const c of render(n)) {
    let p = 0; for (const v of c) { assert.ok(Number.isFinite(v), n); p = Math.max(p, Math.abs(v)); }
    assert.ok(p > 0.3 && p <= 0.86, `${n}: ${p}`);
    if (n.startsWith('amb')) { let d = 0; for (let i = 1; i < c.length; i++) d += (c[i] - c[i - 1]) ** 2; assert.ok(Math.abs(c[c.length - 1] - c[0]) < 3.5 * Math.sqrt(d / c.length), `${n}: emenda audível`); } // contínuo: a volta não pode saltar mais que o próprio ruído
    else assert.ok(Math.abs(c[c.length - 1]) < 0.01, `${n} termina com clique`);
  }
});

test('sequência de vitórias: as peças especiais entram sem mexer no resto', () => {
  for (let n = 0; n < LEVELS.length; n++) {
    const b = new Board(LEVELS[n], mulberry(n + 5)), before = b.cells.map((c) => c.piece?.id), got = b.gift(['h', 'b', 'p']);
    assert.equal(new Set(got).size, 3, `fase ${n + 1}`);
    assert.ok(['h', 'v'].includes(b.cells[got[0]].piece.special)); assert.equal(b.cells[got[1]].piece.special, 'b'); assert.equal(b.cells[got[2]].piece.kind ?? b.cells[got[2]].piece.type ?? b.cells[got[2]].piece.el, PRISM);
    b.cells.forEach((c, i) => { if (!got.includes(i)) assert.equal(c.piece?.id, before[i]); });
    assert.ok(b.possibleMoves().length > 0);
  }
});

test('o fundo do tabuleiro nunca muda com combinações', () => {
  for (const [n, lv] of LEVELS.entries()) assert.ok(!/[pweWPEsS]/.test(lv.map.join('')), `fase ${n + 1}`);
  const b = new Board(LEVELS[0], mulberry(2)), keys = Object.keys(b.cells[0]).sort();
  for (let k = 0; k < 6; k++) [...b.play(...b.possibleMoves(1)[0])];
  assert.deepEqual(keys, ['blocker', 'fog', 'hp', 'piece', 'rune', 'void']); assert.ok(b.cells.every((c) => !c.rune && !c.blocker));
});

test('fases de materiais não têm obstáculos que falam dos elementos e nunca são seguidas', async () => {
  const { MATERIALS, FORMS, formsOf, namesOf } = await import('../src/core/forms.js'), { LEVELS } = await import('../src/core/levels.js');
  for (const n of MATERIALS) { const b = new Board(LEVELS[n - 1], mulberry(n)); assert.doesNotMatch(JSON.stringify(b.goals) + b.cells.map((c) => c.blocker), /stone|lava|seal/, `fase ${n}`); assert.doesNotMatch(LEVELS[n - 1].tip ?? '', /Fogo|Água|Terra|\bAr\b/); assert.ok(!MATERIALS.has(n + 1)); assert.deepEqual(namesOf(formsOf(n - 1)), FORMS.map((f) => f[3])); }
});

test('Aço e Madeira aparecem com frequência, mas não onde a dica fala de Água ou de Terra', async () => {
  const { formsOf, namesOf } = await import('../src/core/forms.js'), { LEVELS } = await import('../src/core/levels.js'), { DAILY } = await import('../src/core/dailies.js');
  const cases = [...LEVELS.map((lv, n) => [formsOf(n), lv, n + 1]), ...DAILY.map((lv, i) => [formsOf(20800 + i, lv), lv, 'dia ' + i])]; let steel = 0, wood = 0, any = 0;
  for (const [f, lv, n] of cases) {
    const b = new Board(lv, mulberry(1)), has = (k, el) => b.cells.some((c) => c.blocker === k && (el == null || c.el === el)), S = f[1] === 3, W = f[2] === 3;
    if (S) assert.ok(!has('lava') && !has('seal', 1) && !/Água/.test(lv.tip ?? ''), `aço, fase ${n}`); if (W) assert.ok(!has('stone') && !has('seal', 2) && !/Terra/.test(lv.tip ?? ''), `madeira, fase ${n}`);
    if (n > 50) { steel += S; wood += W; any += S || W; } if (n < 21) assert.ok(!S && !W);
  }
  assert.ok(steel >= 45 && wood >= 35 && any >= 60, `${steel} ${wood} ${any}`); assert.deepEqual(namesOf([0, 3, 1, 2]), ['Fogo', 'Aço', 'Terra', 'Ar']);
});
