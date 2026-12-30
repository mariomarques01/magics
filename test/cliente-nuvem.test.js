import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUD } from '../src/config.js';

test('de fábrica a nuvem vem desligada', () => { assert.equal(CLOUD.project, ''); assert.equal(CLOUD.key, ''); assert.equal(CLOUD.functions, false); });

// servidor simulado: confere o que o jogo envia e o que faz com as respostas (o de verdade é testado em firebase/teste.mjs)
test('nuvem: entra, junta os progressos, entrega compra uma vez, envia o dia e vincula o Google', async () => {
  const box = new Map(), calls = []; let n = 0, linked = false;
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
  localStorage.setItem('magics.v1', JSON.stringify({ stars: [3, 1], best: [900, 10], boosters: { hammer: 1, wind: 1, tide: 1 }, at: 50 }));
  const docs = { u1: JSON.stringify({ stars: [1, 3, 2], best: [5, 700, 60], boosters: { hammer: 9, wind: 9, tide: 9 }, at: 10 }) };
  const session = (localId, email) => ({ idToken: 'tok' + ++n, refreshToken: 'ref' + n, expiresIn: '3600', localId, email });
  const ok = (d, status = 200) => new Response(JSON.stringify(d), { status }), S = (v) => ({ stringValue: v });
  globalThis.fetch = async (url, { method, headers, body }) => {
    const b = body && JSON.parse(body), what = url.replace(/^https:\/\/|\?.*$/g, ''); calls.push(method + ' ' + what);
    if (what.endsWith('accounts:signUp')) { assert.ok(!headers.Authorization); return ok(session('u' + (calls.filter((c) => c.endsWith('signUp')).length === 1 ? 1 : 9))); }
    if (what.startsWith('securetoken')) return ok({ id_token: 'novo', refresh_token: 'r', expires_in: '3600', user_id: 'u2' });
    if (what.endsWith('signInWithIdp')) { assert.match(b.postBody, /id_token=g%2B1&/); return b.idToken && linked ? ok({ error: { message: 'FEDERATED_USER_ID_ALREADY_LINKED' } }, 400) : ok(session(b.idToken ? 'u1' : 'u2', 'a@b.c')); }
    assert.match(headers.Authorization, /^Bearer (tok|novo)/);
    if (what.endsWith('documents:runQuery')) return ok([{ document: { name: 'x/purchases/play_1', fields: { product: S('bolsa'), status: S('paid') } } }]);
    if (what.endsWith(':runQuery')) return ok([{ document: { name: 'x/a', fields: { name: S('Onça da Lua 1234'), score: { integerValue: '10' } } } }, { document: { name: 'x/b', fields: { name: S('Outra'), score: { integerValue: '5' } } } }]);
    if (what.includes('/progress/')) { const id = what.split('/').pop(); if (method === 'PATCH') docs[id] = b.fields.data.stringValue; return docs[id] ? ok({ name: id, fields: { data: S(docs[id]) } }) : ok({}, 404); }
    if (what === 'southamerica-east1-magics-t.cloudfunctions.net/placar') { assert.deepEqual(JSON.parse(b.data.moves), [[0, 1]]); return ok({ result: { name: 'Onça da Lua 1234', score: 10 } }); }
    return ok({}, 404);
  };
  Object.assign(CLOUD, { project: 'magics-t', key: 'AIzaTeste', functions: true });
  const cloud = await import('../src/cloud.js'), { save } = await import('../src/save.js'), ses = () => JSON.parse(box.get('magics.nuvem'));
  assert.equal(await cloud.sync(), true);
  const sent = JSON.parse(docs.u1); assert.deepEqual(save.stars, [3, 3, 2]); assert.deepEqual(save.boosters, { hammer: 4, wind: 4, tide: 4 }); assert.deepEqual(sent.stars, [3, 3, 2]); assert.ok(!('sound' in sent));
  await cloud.sync(); assert.equal(save.boosters.hammer, 4); assert.equal(calls.filter((c) => c.endsWith('signUp')).length, 1);
  await cloud.sendDaily('2026-12-28', [[0, 1]]); assert.equal(ses().pending, null); assert.deepEqual((await cloud.top('2026-12-28')).map((r) => [r.score, r.me]), [[10, true], [5, false]]);
  assert.equal(await cloud.linkGoogle('g+1'), true); assert.equal(ses().id, 'u1'); assert.equal(cloud.email(), 'a@b.c'); assert.equal(ses().name, 'Onça da Lua 1234');
  linked = true; assert.equal(await cloud.linkGoogle('g+1'), true); assert.equal(ses().id, 'u2'); assert.equal(ses().name, undefined); assert.deepEqual(JSON.parse(docs.u2).stars, [3, 3, 2]);
  globalThis.fetch = async () => { throw new Error('sem rede'); }; assert.equal(await cloud.sync(), false); assert.equal(await cloud.top('2026-12-28'), null); assert.equal(await cloud.linkGoogle('g+1'), false); assert.deepEqual(save.stars, [3, 3, 2]);
});
