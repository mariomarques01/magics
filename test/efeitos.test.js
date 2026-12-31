import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches: false });
const { Effects } = await import('../src/gfx/effects.js'), { PT } = await import('../src/gfx/renderer.js');
const palco = () => ({ fx: [], waves: [], edge: [1, 1, 1, 0], flash: [1, 1, 1, 0], zoom: 0, chroma: 0, time: 0, W: 400, H: 800, addFx() {}, wave() {} });

test('o segundo tempo de um golpe segue o relógio do jogo, não o real', () => {
  const fx = new Effects(palco()); const saiu = [];
  fx.later(() => { saiu.push('a'); fx.later(() => saiu.push('b'), 100); }, 200);
  fx.update(0.1); assert.deepEqual(saiu, []);
  fx.update(0.11); assert.deepEqual(saiu, ['a']);
  fx.update(0.05); assert.deepEqual(saiu, ['a']);
  fx.update(0.06); assert.deepEqual(saiu, ['a', 'b']); assert.equal(fx.queue.length, 0);
});

test('vitória: cada elemento, em qualquer forma, irrompe com a própria matéria e some sozinho', () => {
  for (const f of [0, 1, 2, 3]) for (let el = 0; el < 4; el++) {
    const r = palco(), fx = new Effects(r); fx.setForms?.([f, f, f, f]); fx.forms = [f, f, f, f]; fx.triumph(el, 200, 700, 40); fx.drift(el, 400, 800);
    assert.ok(fx.p.length > 60); assert.ok(fx.p.every((p) => p.k !== PT.paper && [p.x, p.y, p.vx, p.vy, p.s0, p.life].every(Number.isFinite)));
    for (let i = 0; i < 180; i++) fx.update(0.033); assert.equal(fx.p.length, 0);
  }
});

test('combinação de 3: toda forma e todo material solta a própria figura, sem sobras', () => {
  for (const mat of [false, true]) for (const f of [0, 1, 2]) for (let el = 0; el < 4; el++) for (const [h, v] of [[true, false], [false, true], [true, true]]) {
    const r = palco(), usados = []; r.addFx = (o) => usados.push(o.el); const fx = new Effects(r); fx.forms = [f, f, f, f]; fx.mat = [mat, mat, mat, mat]; fx.match(el, 200, 300, 40, h, v, 1);
    for (let i = 0; i < 8; i++) fx.update(0.033); assert.ok(fx.p.length > 8); assert.equal(usados.includes(42 + el), mat && (el === 1 || el === 2)); assert.ok(fx.p.every((p) => [p.x, p.y, p.vx, p.vy, p.s0].every(Number.isFinite)));
    for (let i = 0; i < 90; i++) fx.update(0.033); assert.equal(fx.p.length + fx.queue.length, 0);
  }
});

test('trocar de partida apaga a festa da vitória, inclusive o que ainda ia sair', () => {
  const fx = new Effects(palco()); let tarde = 0;
  fx.triumph(0, 200, 700, 40); fx.drift(0, 400, 800); fx.later(() => { tarde++; fx.triumph(1, 200, 700, 40); }, 600);
  for (let i = 0; i < 12; i++) fx.update(0.033);
  assert.ok(fx.p.length > 50);
  fx.clear(); for (let i = 0; i < 90; i++) { fx.update(0.033); assert.equal(fx.p.length + fx.lights.length, 0); }
  assert.equal(tarde, 0);
});

test('rastro, sinal de vida e carga: miúdos, da matéria certa e sem sobras em toda forma e material', () => {
  for (const mat of [false, true]) for (const f of [0, 1, 2]) for (let el = 0; el < 5; el++) {
    const fx = new Effects(palco()); fx.forms = [f, f, f, f]; fx.mat = [mat, mat, mat, mat];
    fx.trail(el, 100, 100, 40, 1, 0); fx.breath(el, 100, 100, 40);
    assert.equal(fx.p.length > 0, el < 4); assert.ok(fx.p.every((p) => p.k !== PT.paper && Math.max(p.s0, p.s1) <= 40 * 0.55 && [p.x, p.y, p.vx, p.vy].every(Number.isFinite)));
    if (el < 4) { fx.p = []; fx.gather(el, 100, 100, 40); assert.ok(fx.p.length); if (mat && el === 1) assert.ok(fx.p.every((p) => p.k !== PT.drop)); } // aço não chove
    for (let i = 0; i < 60; i++) fx.update(0.033); assert.equal(fx.p.length, 0);
  }
});
