// Nuvem (Firebase, por REST: sem o SDK, que pesaria mais que o jogo). Sem CLOUD.project em config.js
// nada aqui é usado e o jogo segue local. A nuvem junta os dois lados sem apagar nada.
import { CLOUD } from './config.js';
import { save, absorb, onSave, persist } from './save.js';
import { portable } from './core/merge.js';
import { credit } from './shop.js';

export const on = !!(CLOUD.project && CLOUD.key);
export const ranked = on && CLOUD.functions; // o ranking depende das funções
const KEY = 'magics.nuvem', DOCS = `projects/${CLOUD.project}/databases/(default)/documents`, STORE = `https://firestore.googleapis.com/v1/${DOCS}`;
let ses = null; try { ses = JSON.parse(localStorage.getItem(KEY)); } catch { /* sem armazenamento */ }
const keep = (s) => { ses = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* idem */ } };

async function call(url, { method = 'POST', body, auth = true } = {}) {
  const h = { 'Content-Type': 'application/json' }; if (auth) h.Authorization = `Bearer ${ses.token}`;
  const r = await fetch(url, { method, headers: h, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  const t = await r.text(); if (!r.ok) { const e = new Error(t.slice(0, 400)); e.status = r.status; throw e; } return t ? JSON.parse(t) : null;
}
const account = (what, body) => call(`https://identitytoolkit.googleapis.com/v1/accounts:${what}?key=${CLOUD.key}`, { auth: false, body: { returnSecureToken: true, ...body } });
const fn = async (name, data = {}) => (await call(`https://${CLOUD.region}-${CLOUD.project}.cloudfunctions.net/${name}`, { body: { data } })).result;
const store = (token, refresh, secs, id, email) => keep({ ...(ses?.id === id ? ses : {}), token, refresh, exp: Date.now() + (secs - 60) * 1000, id, email: email || null });

let entering = null; // uma entrada por vez, senão nasceriam dois jogadores
const enter = () => (entering ??= (async () => {
  if (ses?.token && Date.now() < ses.exp) return;
  if (ses?.refresh) {
    try { const d = await call(`https://securetoken.googleapis.com/v1/token?key=${CLOUD.key}`, { auth: false, body: { grant_type: 'refresh_token', refresh_token: ses.refresh } }); return store(d.id_token, d.refresh_token, d.expires_in, d.user_id, ses.email); } catch (e) {
      // só recomeça do zero se a conta anônima deixou de existir; com Google vinculado nunca troca sozinho
      if (ses.email || !/TOKEN_EXPIRED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.message)) throw e;
    }
  }
  const d = await account('signUp', {}); store(d.idToken, d.refreshToken, d.expiresIn, d.localId); // jogador anônimo
})().finally(() => { entering = null; }));

// o banco devolve cada campo com o tipo ({ stringValue }, { integerValue }...)
const plain = (doc) => Object.fromEntries(Object.entries(doc?.fields ?? {}).map(([k, v]) => [k, 'integerValue' in v ? +v.integerValue : Object.values(v)[0]]));
const query = async (parent, q) => (await call(`${STORE}${parent}:runQuery`, { body: { structuredQuery: q } })).filter((r) => r.document).map((r) => ({ id: r.document.name.split('/').pop(), ...plain(r.document) }));
const is = (f, v) => ({ fieldFilter: { field: { fieldPath: f }, op: 'EQUAL', value: { stringValue: v } } });

let busy = null, again = false;
export function sync() {
  if (!on) return Promise.resolve(false); if (busy) { again = true; return busy; }
  return (busy = (async () => {
    try {
      await enter(); const mine = `${STORE}/progress/${ses.id}`;
      const row = await call(mine, { method: 'GET' }).catch((e) => { if (e.status === 404) return null; throw e; }); if (row) absorb(JSON.parse(plain(row).data));
      const paid = await query('', { from: [{ collectionId: 'purchases' }], where: { compositeFilter: { op: 'AND', filters: [is('uid', ses.id), is('status', 'paid')] } } }); if (credit(save, paid)) persist();
      await call(mine, { method: 'PATCH', body: { fields: { data: { stringValue: JSON.stringify(portable(save)) } } } });
      if (ses.pending && ranked) await push();
      return true;
    } catch { return false; } finally { busy = null; if (again) { again = false; later(); } }
  })());
}
let timer; const later = () => { clearTimeout(timer); timer = setTimeout(sync, 4000); };

export const email = () => ses?.email ?? null;
export function begin(done) { if (!on) return; sync().then((ok) => ok && done()); onSave(later); addEventListener('online', later); }

// resultado do dia: vai com a lista de trocas, e o servidor refaz a partida para conferir
async function push() { const p = ses.pending, r = await fn('placar', { day: p.day, moves: JSON.stringify(p.moves) }); keep({ ...ses, name: r?.name ?? ses.name, pending: ses.pending === p ? null : ses.pending }); }
export async function sendDaily(day, moves) { if (!ranked) return; try { await enter(); keep({ ...ses, pending: { day, moves } }); await push(); } catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) keep({ ...ses, pending: null }); } }
export async function top(day) {
  try { await enter(); return (await query(`/days/${day}`, { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }], limit: 20 })).map(({ name, score }) => ({ name, score, me: name === ses.name })); } catch { return null; }
}

// Google: vincula ao jogador atual; se essa conta já tem jogo (outro aparelho), entra nela e junta os progressos
export async function linkGoogle(token) {
  try {
    await enter(); const go = (more) => account('signInWithIdp', { postBody: `id_token=${encodeURIComponent(token)}&providerId=google.com`, requestUri: 'http://localhost', returnIdpCredential: true, ...more });
    let d = null; try { d = await go({ idToken: ses.token }); } catch (e) { if (!/FEDERATED_USER_ID_ALREADY_LINKED|EMAIL_EXISTS/.test(e.message)) throw e; }
    if (!d?.idToken) d = await go({}); // o servidor também pode avisar do conflito com resposta 200, sem idToken
    if (!d.idToken) return false; store(d.idToken, d.refreshToken, d.expiresIn, d.localId, d.email); if (busy) await busy; await sync(); return true;
  } catch { return false; }
}
// Apaga a conta e os dados: true, false ou 'login' (o Firebase quer uma entrada recente; repita com o token do Google).
// Com as funções ligadas o servidor apaga tudo; sem elas só existe o progresso, que o próprio jogador pode apagar.
export async function erase(token) {
  try {
    await enter(); if (busy) await busy; clearTimeout(timer);
    if (token) { const d = await account('signInWithIdp', { postBody: `id_token=${encodeURIComponent(token)}&providerId=google.com`, requestUri: 'http://localhost' }); if (d.localId !== ses.id) return false; store(d.idToken, d.refreshToken, d.expiresIn, d.localId, d.email); }
    if (ranked) await fn('apagarConta');
    else {
      await call(`${STORE}/progress/${ses.id}`, { method: 'DELETE' });
      try { await account('delete', { idToken: ses.token }); } catch (e) { if (!/CREDENTIAL_TOO_OLD/.test(e.message)) throw e; if (ses.email) return 'login'; } // anônima e já vazia: não guarda nada da pessoa
    }
    keep(null); return true;
  } catch { return false; }
}
