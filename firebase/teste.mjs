// Prova de ponta a ponta nos emuladores oficiais, com o código real do jogo, as regras do banco e as funções:
//   npm --prefix firebase/functions install
//   npx firebase-tools emulators:exec --project demo-magics "node firebase/teste.mjs"
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { CLOUD } from '../src/config.js';
import * as D from '../src/core/daily.js';
import { evaluate } from '../src/core/bot.js';

const P = 'demo-magics', { initializeApp } = createRequire(new URL('./functions/index.js', import.meta.url))('firebase-admin/app'), { getFirestore } = createRequire(new URL('./functions/index.js', import.meta.url))('firebase-admin/firestore');
assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'rode pelo emulators:exec'); initializeApp({ projectId: P }); const db = getFirestore();
const real = fetch, HOSTS = [['https://identitytoolkit.googleapis.com', 'http://127.0.0.1:9099/identitytoolkit.googleapis.com'], ['https://securetoken.googleapis.com', 'http://127.0.0.1:9099/securetoken.googleapis.com'], ['https://firestore.googleapis.com', 'http://127.0.0.1:8085'], [`https://southamerica-east1-${P}.cloudfunctions.net`, `http://127.0.0.1:5001/${P}/southamerica-east1`]];
globalThis.fetch = (u, o) => { const h = HOSTS.find(([a]) => String(u).startsWith(a)); return real(h ? h[1] + String(u).slice(h[0].length) : u, o); };
const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
Object.assign(CLOUD, { project: P, key: 'AIzaTeste', functions: true });
let turn = 0; const { save } = await import('../src/save.js'); // cada `aparelho` é uma cópia nova do módulo da nuvem
const phone = async (more = {}) => { box.delete('magics.nuvem'); Object.assign(CLOUD, { functions: true }, more); return import(`../src/cloud.js?${++turn}`); };
const ses = () => JSON.parse(box.get('magics.nuvem')), ok = (m) => console.log('ok  ' + m), google = (sub) => JSON.stringify({ sub, email: sub + '@exemplo.com', email_verified: true });
const raw = (path, method = 'GET', body, token = ses().token) => fetch(`https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents${path}`, { method, headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }).then((r) => r.status);

let c = await phone(); save.stars = [3, 2]; save.boosters = { hammer: 0, wind: 0, tide: 0 }; save.at = 5;
assert.equal(await c.sync(), true); const a = ses().id; assert.deepEqual(JSON.parse((await db.doc(`progress/${a}`).get()).data().data).stars, [3, 2]); ok('jogador anônimo grava o progresso');
await db.doc('purchases/play_1').set({ uid: a, product: 'bolsa', status: 'paid' }); await db.doc('purchases/play_2').set({ uid: a, product: 'bau', status: 'pending' }); await db.doc('purchases/play_3').set({ uid: 'outro', product: 'bau', status: 'paid' });
await c.sync(); await c.sync(); assert.equal(save.boosters.hammer, 3); assert.deepEqual(save.paid, ['play_1']); ok('compra paga é entregue uma vez; pendente e alheia, nunca');
{ const s = ses(); box.set('magics.nuvem', JSON.stringify({ ...s, exp: 0 })); const d = await import(`../src/cloud.js?${++turn}`); assert.equal(await d.sync(), true); assert.equal(ses().id, a); c = d; ok('sessão vencida é renovada sem trocar de jogador'); }

const today = new Date().toISOString().slice(0, 10); let day, log;
const play = (key, pick) => { const b = D.dailyBoard(key), l = []; while (b.moves > 0 && !b.won()) { const m = b.possibleMoves().map((x) => [evaluate(b, x), x]).sort((p, q) => q[0] - p[0]); const x = m[Math.min(pick && Math.random() < pick ? 1 : 0, m.length - 1)][1]; l.push(x); [...b.play(...x)]; } return l; };
for (let i = 0; i < 90 && !log; i++) { day = D.addDays(today, [0, -1, 1][i % 3]); const l = play(day, i < 3 ? 0 : 0.35); if (D.replay(day, l)?.won) log = l; } assert.ok(log, 'nenhum desafio vencido pelo robô');
await c.sendDaily(day, [[0, 1]]); assert.equal(ses().pending, null); assert.deepEqual(await c.top(day), []); ok('partida falsa é recusada e não fica insistindo');
await c.sendDaily(day, log); const top = await c.top(day); assert.equal(top.length, 1); assert.equal(top[0].score, D.replay(day, log).score); assert.equal(top[0].me, true); ok('partida real entra no ranking com os pontos refeitos no servidor');
assert.ok(!JSON.stringify((await db.collection(`days/${day}/scores`).get()).docs.map((d) => [d.id, d.data()])).includes(a)); ok('o ranking não revela o identificador do jogador');

const mine = ses().token, text = (v) => ({ fields: { data: { stringValue: v } } });
await c.linkGoogle(google('ana')); assert.equal(ses().id, a); assert.equal(c.email(), 'ana@exemplo.com'); ok('Google vincula à mesma conta');
c = await phone(); save.stars = [1, 1, 3]; save.paid = []; await c.sync(); const b = ses().id, other = ses().token; assert.notEqual(b, a);
assert.equal(await raw(`/progress/${a}`), 403); assert.equal(await raw(`/progress/${a}`, 'PATCH', text('{}')), 403); assert.equal(await raw(`/progress/${a}`, 'DELETE'), 403); assert.equal(await raw('/purchases/play_1'), 403);
assert.equal(await raw(`/progress/${b}`, 'PATCH', text('x'.repeat(40000))), 403); assert.equal(await raw(`/progress/${b}`, 'PATCH', { fields: { extra: { booleanValue: true } } }), 403);
assert.equal(await raw('/purchases/x', 'PATCH', { fields: { uid: { stringValue: b }, product: { stringValue: 'bau' }, status: { stringValue: 'paid' } } }), 403); assert.equal(await raw(`/days/${day}/scores/x`, 'PATCH', { fields: { score: { integerValue: '9' } } }), 403);
assert.equal(await raw(`/plays/${a}_${day}`), 403); assert.equal(await raw(`/days/${day}/scores`), 403); assert.equal(await raw(`/progress/${b}`, 'GET', null, null), 403); ok('ninguém lê nem altera dados alheios, compras, ranking ou partidas');
assert.equal(await c.linkGoogle(google('ana')), true); assert.equal(ses().id, a); assert.deepEqual(save.stars, [3, 2, 3]); assert.deepEqual(save.paid, ['play_1']); ok('outro aparelho entra com o Google e os progressos se juntam');

assert.equal(await c.erase(), true); assert.equal(box.get('magics.nuvem'), undefined);
const left = await Promise.all([db.doc(`progress/${a}`).get(), db.doc(`plays/${a}_${day}`).get(), db.doc('purchases/play_1').get()]); assert.ok(left.every((d) => !d.exists)); assert.equal((await db.collection(`days/${day}/scores`).get()).size, 0); assert.ok((await db.doc('purchases/play_3').get()).exists);
assert.equal((await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: mine }) })).ok, false); ok('apagar conta remove tudo do jogador e só dele'); void other;

c = await phone({ functions: false }); assert.equal(c.ranked, false); await c.sync(); const e = ses().id; assert.ok((await db.doc(`progress/${e}`).get()).exists);
assert.equal(await c.erase(), true); assert.ok(!(await db.doc(`progress/${e}`).get()).exists); ok('no plano grátis, sem funções: salva e apaga do mesmo jeito'); process.exit(0);
