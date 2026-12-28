import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUD } from '../src/config.js';

// servidor simulado: confere o que o jogo envia e o que faz com as respostas
test('nuvem: entra, junta os progressos, entrega compra uma vez, envia o dia e vincula e-mail', async () => {
  const box = new Map(), rows = [], calls = []; let n = 0, mailTaken = false;
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
  localStorage.setItem('magics.v1', JSON.stringify({ stars: [3, 1], best: [900, 10], boosters: { hammer: 1, wind: 1, tide: 1 }, at: 50 }));
  rows.push({ data: { stars: [1, 3, 2], best: [5, 700, 60], boosters: { hammer: 9, wind: 9, tide: 9 }, at: 10 } });
  const session = (id, email = '') => ({ access_token: 'tok' + ++n, refresh_token: 'ref' + n, expires_in: 3600, user: { id, email } });
  globalThis.fetch = async (url, { method, headers, body }) => {
    const p = url.replace('https://x.test', ''), b = body && JSON.parse(body); calls.push(method + ' ' + p); assert.equal(headers.apikey, 'pub');
    const ok = (d, status = 200) => new Response(d === null ? '' : JSON.stringify(d), { status });
    if (p === '/auth/v1/signup') { assert.ok(!headers.Authorization); return ok(session('u1')); }
    if (p === '/auth/v1/user') return mailTaken ? ok({ code: 'email_exists' }, 422) : ok({});
    if (p === '/auth/v1/otp') { assert.equal(b.create_user, false); return ok({}); }
    if (p === '/auth/v1/verify') return b.token === '123456' ? ok(session('u2', b.email)) : ok({}, 403);
    assert.match(headers.Authorization, /^Bearer tok/);
    if (p.startsWith('/rest/v1/purchases')) return ok([{ id: 5, product: 'bolsa' }]);
    if (p.startsWith('/rest/v1/progress')) { if (method === 'GET') return ok(rows); rows[0] = { data: b.data }; return ok(null, 201); }
    if (p === '/functions/v1/placar') return ok({ name: 'Onça da Lua 1234', score: 10 });
    if (p.startsWith('/rest/v1/daily_scores')) return ok([{ name: 'Onça da Lua 1234', score: 10 }, { name: 'Outra', score: 5 }]);
    return ok({}, 404);
  };
  CLOUD.url = 'https://x.test'; CLOUD.key = 'pub';
  const cloud = await import('../src/cloud.js'), { save } = await import('../src/save.js');
  assert.equal(await cloud.sync(), true);
  assert.deepEqual(save.stars, [3, 3, 2]); assert.deepEqual(save.boosters, { hammer: 4, wind: 4, tide: 4 }); assert.deepEqual(rows[0].data.stars, [3, 3, 2]); assert.ok(!('sound' in rows[0].data));
  await cloud.sync(); assert.equal(save.boosters.hammer, 4); assert.equal(calls.filter((c) => c.includes('signup')).length, 1);
  await cloud.sendDaily('2026-12-28', [[0, 1]]); assert.deepEqual((await cloud.top('2026-12-28')).map((r) => r.me), [true, false]);
  assert.equal(await cloud.sendCode('a@b.c'), 'email_change'); mailTaken = true; assert.equal(await cloud.sendCode('a@b.c'), 'email');
  assert.equal(await cloud.confirmCode('a@b.c', '000', 'email'), false); assert.equal(await cloud.confirmCode('a@b.c', '123456', 'email'), true); assert.equal(cloud.email(), 'a@b.c');
  globalThis.fetch = async () => { throw new Error('sem rede'); }; assert.equal(await cloud.sync(), false); assert.equal(await cloud.top('2026-12-28'), null); assert.deepEqual(save.stars, [3, 3, 2]);
});
