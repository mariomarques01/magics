// Une dois progressos (este aparelho e a nuvem, ou um código de backup) sem perder nada.
// Recordes: fica o maior. Ferramentas: ficam as do progresso salvo por último, porque são gastas.
const maxAll = (a = [], b = []) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => Math.max(a[i] || 0, b[i] || 0));
export function merge(a, b) {
  const [old, now] = (a.at || 0) <= (b.at || 0) ? [a, b] : [b, a], best = { ...old.daily?.best };
  for (const [k, v] of Object.entries(now.daily?.best ?? {})) best[k] = Math.max(best[k] || 0, v);
  const da = a.daily ?? {}, db = b.daily ?? {}, d = (da.last ?? '') > (db.last ?? '') ? da : (da.last ?? '') < (db.last ?? '') ? db : (da.streak || 0) >= (db.streak || 0) ? da : db;
  const wa = a.week ?? {}, wb = b.week ?? {}, week = (wa.id ?? '') > (wb.id ?? '') ? wa : (wa.id ?? '') < (wb.id ?? '') ? wb : { id: wa.id ?? null, pts: Math.max(wa.pts || 0, wb.pts || 0), got: Math.max(wa.got || 0, wb.got || 0) };
  return { ...old, ...now, stars: maxAll(a.stars, b.stars), best: maxAll(a.best, b.best), boosters: { ...old.boosters, ...now.boosters }, daily: { best, last: d.last ?? null, streak: d.streak || 0, top: Math.max(da.top || 0, db.top || 0) }, week: { ...week }, paid: [...new Set([...(a.paid ?? []), ...(b.paid ?? [])])] };
}

// Só o que é progresso viaja; volume, música e medições ficam no aparelho.
const KEYS = ['stars', 'best', 'boosters', 'streak', 'daily', 'week', 'paid', 'at'];
export const portable = (s) => Object.fromEntries(KEYS.map((k) => [k, s[k]]));
const int = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
// aceita apenas o formato conhecido: o código pode vir de qualquer lugar
export function clean(s) {
  if (!s || typeof s !== 'object') return null;
  const day = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k), list = (a, max) => (Array.isArray(a) ? a.slice(0, 400).map((v) => int(v, max)) : []);
  return {
    stars: list(s.stars, 3), best: list(s.best, 1e8), boosters: Object.fromEntries(['hammer', 'wind', 'tide'].map((k) => [k, int(s.boosters?.[k], 999)])), streak: int(s.streak, 9999), at: int(s.at, 1e14),
    daily: { best: Object.fromEntries(Object.entries(s.daily?.best ?? {}).filter(([k]) => day(k)).slice(-40).map(([k, v]) => [k, int(v, 1e8)])), last: day(s.daily?.last) ? s.daily.last : null, streak: int(s.daily?.streak, 9999), top: int(s.daily?.top, 1e8) },
    week: { id: day(s.week?.id) ? s.week.id : null, pts: int(s.week?.pts, 1e6), got: int(s.week?.got, 4) },
    paid: Array.isArray(s.paid) ? s.paid.filter((v) => Number.isSafeInteger(v) || (typeof v === 'string' && /^[\w.:-]{1,120}$/.test(v))).slice(0, 2000) : [],
  };
}
const sum = (t) => { let h = 7; for (const c of t) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h.toString(36); };
export const toCode = (s) => { const t = btoa(JSON.stringify(portable(s))); return `MG1.${sum(t)}.${t}`; };
export function fromCode(code) {
  const [v, h, t] = String(code).replace(/\s/g, '').split('.');
  if (v !== 'MG1' || !t || sum(t) !== h) return null;
  try { return clean(JSON.parse(atob(t))); } catch { return null; }
}
