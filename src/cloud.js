// Nuvem (Supabase, por REST). Sem CLOUD.url em config.js nada aqui é usado e o jogo segue local.
// O progresso local sempre manda na tela; a nuvem junta os dois lados sem apagar nada.
import { CLOUD } from './config.js';
import { save, absorb, onSave, persist } from './save.js';
import { portable } from './core/merge.js';
import { credit } from './shop.js';

export const on = !!(CLOUD.url && CLOUD.key);
const KEY = 'magics.nuvem';
let ses = null; try { ses = JSON.parse(localStorage.getItem(KEY)); } catch { /* sem armazenamento */ }
const keep = (s) => { ses = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* idem */ } };

async function call(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
  const h = { apikey: CLOUD.key, 'Content-Type': 'application/json', ...headers }; if (auth) h.Authorization = `Bearer ${ses.access_token}`;
  const r = await fetch(CLOUD.url + path, { method, headers: h, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  const t = await r.text(); if (!r.ok) { const e = new Error(t.slice(0, 200)); e.status = r.status; throw e; } return t ? JSON.parse(t) : null;
}
const store = (d) => keep({ ...ses, access_token: d.access_token, refresh_token: d.refresh_token, exp: Date.now() + (d.expires_in - 60) * 1000, id: d.user.id, email: d.user.email || null });
let entering = null; // duas renovações ao mesmo tempo invalidariam a sessão
const enter = () => (entering ??= (async () => {
  if (ses?.access_token && Date.now() < ses.exp) return;
  if (ses?.refresh_token) { try { return store(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: ses.refresh_token } })); } catch (e) { if (!e.status || e.status >= 500 || ses.email) throw e; } } // com e-mail vinculado nunca troca de conta sozinho
  store(await call('/auth/v1/signup', { method: 'POST', auth: false, body: { data: {} } })); // jogador anônimo
})().finally(() => { entering = null; }));

let busy = null, again = false;
export function sync() {
  if (!on) return Promise.resolve(false); if (busy) { again = true; return busy; }
  return (busy = (async () => {
    try {
      await enter();
      const [row] = await call('/rest/v1/progress?select=data'); if (row) absorb(row.data);
      const paid = await call('/rest/v1/purchases?select=id,product&status=eq.paid'); if (credit(save, paid)) persist();
      await call('/rest/v1/progress?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: ses.id, data: portable(save) } });
      if (ses.pending) await push();
      return true;
    } catch { return false; } finally { busy = null; if (again) { again = false; later(); } }
  })());
}
let timer; const later = () => { clearTimeout(timer); timer = setTimeout(sync, 4000); };

export const email = () => ses?.email ?? null;
export function begin(done) { if (!on) return; sync().then((ok) => ok && done()); onSave(later); addEventListener('online', later); }

// resultado do dia: vai com a lista de trocas, e o servidor refaz a partida para conferir
async function push() { const p = ses.pending, r = await call('/functions/v1/placar', { method: 'POST', body: p }); keep({ ...ses, name: r?.name ?? ses.name, pending: ses.pending === p ? null : ses.pending }); }
export async function sendDaily(day, moves) { if (!on) return; try { await enter(); keep({ ...ses, pending: { day, moves } }); await push(); } catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 401) keep({ ...ses, pending: null }); } }
export async function top(day) {
  try { await enter(); return (await call(`/rest/v1/daily_scores?select=name,score&day=eq.${day}&order=score.desc&limit=20`)).map((r) => ({ ...r, me: r.name === ses.name })); } catch { return null; }
}

// e-mail: vincula ao jogador atual; se o e-mail já tem conta (outro aparelho), entra nela
export async function sendCode(mail) {
  try { await enter(); await call('/auth/v1/user', { method: 'PUT', body: { email: mail } }); return 'email_change'; } catch (e) { if (e.status !== 422) return null; }
  try { await call('/auth/v1/otp', { method: 'POST', auth: false, body: { email: mail, create_user: false } }); return 'email'; } catch { return null; }
}
export async function confirmCode(mail, token, type) {
  try { store(await call('/auth/v1/verify', { method: 'POST', auth: false, body: { email: mail, token, type } })); await sync(); return true; } catch { return false; }
}
export async function erase() { try { await enter(); await call('/functions/v1/apagar-conta', { method: 'POST', body: {} }); keep(null); return true; } catch { return false; } }
