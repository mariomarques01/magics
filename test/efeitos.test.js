import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches: false });
const { Effects } = await import('../src/gfx/effects.js');
const palco = () => ({ fx: [], waves: [], edge: [1, 1, 1, 0], flash: [1, 1, 1, 0], zoom: 0, chroma: 0, night: 0, time: 0, W: 400, H: 800, addFx() {}, wave() {} });

test('o segundo tempo de um golpe segue o relógio do jogo, não o real', () => {
  const fx = new Effects(palco()); const saiu = [];
  fx.later(() => { saiu.push('a'); fx.later(() => saiu.push('b'), 100); }, 200);
  fx.update(0.1); assert.deepEqual(saiu, []);
  fx.update(0.11); assert.deepEqual(saiu, ['a']);
  fx.update(0.05); assert.deepEqual(saiu, ['a']);
  fx.update(0.06); assert.deepEqual(saiu, ['a', 'b']); assert.equal(fx.queue.length, 0);
});

test('o foguete estoura uma vez, avisa o som e devolve a luz da cena', () => {
  const r = palco(), fx = new Effects(r); let sons = 0; fx.firework(200, 200, () => sons++);
  for (let i = 0; i < 30; i++) fx.update(0.033);
  assert.equal(sons, 1); assert.equal(fx.rockets.length, 0); assert.ok(r.night > 0.3);
  for (let i = 0; i < 150; i++) fx.update(0.033);
  assert.ok(r.night < 0.01); assert.equal(fx.p.length, 0);
});

test('trocar de partida apaga a festa da vitória, inclusive os fogos que ainda iam sair', () => {
  const r = palco(), fx = new Effects(r); let sons = 0;
  fx.confetti(400, 800); fx.firework(200, 200, () => sons++); for (let i = 1; i < 6; i++) fx.later(() => fx.firework(200, 200, () => sons++), i * 260);
  for (let i = 0; i < 12; i++) fx.update(0.033);
  assert.ok(fx.p.length > 50 && r.night > 0.1);
  fx.clear(); for (let i = 0; i < 90; i++) { fx.update(0.033); assert.equal(fx.p.length + fx.rockets.length + r.night, 0); }
  assert.equal(sons, 0);
});
