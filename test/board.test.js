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

test('combinação de 4 cria especial de linha, 5 cria prisma, L cria bomba', () => {
  let b = board(['FFWF', 'WEFE', 'EAWA', 'AWEW']);
  let it = b.play(b.idx(2, 0), b.idx(2, 1));
  it.next();
  let ev = it.next().value;
  assert.equal(ev.created[0].piece.special, 'v');

  b = board(['FFWFF', 'WEFEA', 'EAWAE', 'AWEWA', 'WEAEW']);
  it = b.play(b.idx(2, 0), b.idx(2, 1)); it.next(); ev = it.next().value;
  assert.equal(ev.created[0].piece.type, PRISM);

  b = board(['WFEA', 'AFWE', 'FEFF', 'EFAW']);
  it = b.play(b.idx(1, 2), b.idx(1, 3)); it.next(); ev = it.next().value;
  assert.equal(ev.created[0].piece.special, 'b');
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

const alive = (rows, ground, seed) => { const b = board(rows, seed); b.living = true; for (const [x, y, g] of ground) { at(b, x, y).ground = g; at(b, x, y).life = 9; } return b; };
const first = (b, a, z) => { const it = b.play(a, z); it.next(); return it.next().value; };

test('chão vivo: a jogada semeia, e só fora do mundo vivo nada muda', () => {
  let b = alive(['EEWE', 'WAEA', 'AWAW', 'WAWA'], []);
  let ev = first(b, b.idx(2, 0), b.idx(2, 1));
  assert.ok(ev.ground.length >= 3 && ev.ground.every((g) => g.to === 'plant'));
  b = board(['EEWE', 'WAEA', 'AWAW', 'WAWA']);
  ev = first(b, b.idx(2, 0), b.idx(2, 1));
  assert.equal(ev.ground.length + ev.reactions.length, 0);
});

test('incêndio queima a mancha ligada, quebra pedra vizinha e deixa brasas', () => {
  const b = alive(['FFWA', 'WAFA', 'AWEW', 'WAEa'], [[1, 0, 'plant'], [1, 1, 'plant'], [1, 2, 'plant'], [2, 2, 'plant'], [2, 3, 'plant'], [0, 3, 'plant']]);
  const ev = first(b, b.idx(2, 0), b.idx(2, 1));
  assert.equal(ev.reactions[0].kind, 'burn');
  assert.equal(ev.reactions[0].cells.length, 5); // a planta solta em (0,3) não queima
  assert.equal(at(b, 0, 3).ground, 'plant');
  assert.equal(at(b, 2, 3).ground, 'ember');
  assert.ok(ev.damage.some((d) => d.kind === 'stone'));
  assert.equal(b.count.burn, 5);
});

test('descarga atinge todas as poças e vapor atinge a vizinhança', () => {
  let b = alive(['AAWE', 'WEAE', 'EWEW', 'WEWE'], [[0, 0, 'puddle'], [3, 3, 'puddle']]);
  let ev = first(b, b.idx(2, 0), b.idx(2, 1));
  assert.equal(ev.reactions[0].kind, 'shock');
  assert.ok(ev.clears.some((c) => c.i === b.idx(3, 3)));
  assert.equal(at(b, 3, 3).ground, null);

  b = alive(['WWAE', 'AEWE', 'EAEA', 'AEAE'], [[0, 0, 'ember']]);
  ev = first(b, b.idx(2, 0), b.idx(2, 1));
  assert.equal(ev.reactions[0].kind, 'steam');
  assert.ok(ev.clears.some((c) => c.i === b.idx(1, 1)));
});

test('brasa recém-criada não vira vapor na mesma explosão', () => {
  const b = alive(['FFWA', 'WWFW', 'AEAE', 'EAEA'], [[0, 0, 'plant'], [0, 1, 'plant']]);
  const ev = first(b, b.idx(2, 0), b.idx(2, 1));
  assert.deepEqual(ev.reactions.map((r) => r.kind), ['burn']);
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

test('chão vivo em todos os mundos: gelo vira poça e lava vira brasa', () => {
  assert.ok(LEVELS.every((l) => l.living));
  for (const [kind, el, ground] of [['ice', FIRE, 'puddle'], ['lava', WATER, 'ember']]) {
    const ch = 'FWEA'[el], o = 'FWEA'.replace(ch, ''), b = board([ch + ch + o[0] + o[1], o[1] + o[2] + ch + o[2], o[0] + o[1] + o[2] + o[0], o[2] + o[0] + o[1] + o[2]]);
    b.living = true; const c = at(b, 0, 1); c.blocker = kind; c.hp = 1; c.piece = null;
    const it = b.play(b.idx(2, 0), b.idx(2, 1)); it.next(); it.next();
    assert.equal(c.blocker, null, kind); assert.equal(c.ground, ground, kind);
  }
});

test('reações em cadeia rendem no máximo 2 jogadas e só na jogada do jogador', () => {
  for (const [reacts, free, n] of [[0, false, 0], [1, false, 0], [2, false, 1], [3, false, 2], [9, false, 2], [9, true, 0]]) {
    const b = board(['FFWF', 'WEFE', 'EAWA', 'AWEW']); b.reacts = reacts; const m = b.moves;
    const evs = []; for (const e of b.endTurn(free)) { evs.push(e); if (evs.length > 3) break; }
    assert.equal(b.moves - m, n); assert.equal(evs.find((e) => e.k === 'bonus')?.n ?? 0, n);
  }
});
