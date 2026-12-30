import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board } from '../src/core/board.js';
import { LEVELS } from '../src/core/levels.js';
import { guide, serves } from '../src/core/guide.js';

test('todo objetivo de toda fase tem um próximo passo', () => {
  for (const [n, l] of LEVELS.entries()) { const b = new Board(l); for (const g of b.goals) if (g.k !== 'score') { const s = guide(b, g.k); assert.ok(s?.text, `fase ${n + 1}: ${g.k}`); assert.ok(s.cells.length, `fase ${n + 1}: ${g.k} sem casas`); } }
});
test('conferir uma troca não mexe no tabuleiro', () => { const b = new Board(LEVELS[11]), s = JSON.stringify(b.cells); for (const m of b.possibleMoves()) serves(b, m, { el: 0 }); assert.equal(JSON.stringify(b.cells), s); });
