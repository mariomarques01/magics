import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR, governor } from '../src/gfx/quality.js';

const run = (g, cost, n = 60) => { for (let i = 0; i < n; i++) g.measure(cost(g.q)); return g.q; };

test('aparelho rápido recupera a resolução perdida', () => assert.equal(run(governor(0.5), () => 16.7), 1));
test('trava de 30 quadros (economia de bateria) não borra o jogo', () => assert.equal(run(governor(1), () => 33.4), 1));
test('aparelho lento desce e fica no mínimo', () => assert.equal(run(governor(1), (q) => 60 * q * q), FLOOR));
test('aparelho médio estabiliza sem oscilar', () => { const g = governor(1), c = (q) => Math.max(16.7, 26 * q * q); run(g, c); const q = g.q; let n = 0; for (let i = 0; i < 60; i++) n += g.measure(c(g.q)); assert.equal(n, 0); assert.ok(q >= FLOOR && q < 1); });
