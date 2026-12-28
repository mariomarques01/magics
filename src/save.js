import { emptyDaily } from './core/daily.js';
import { merge, clean, portable } from './core/merge.js';

const KEY = 'magics.v1';
const base = { stars: [], best: [], boosters: { hammer: 3, wind: 3, tide: 3 }, sound: true, music: true, light: false, buzz: true, streak: 0, daily: emptyDaily(), week: { id: null, pts: 0, got: 0 }, fails: {}, stats: {}, tips: {}, quality: 1, paid: [], at: 0 };
let data = base;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) data = { ...base, ...s, boosters: { ...base.boosters, ...s.boosters }, daily: { ...base.daily, ...s.daily }, week: { ...base.week, ...s.week } }; } catch { /* sem armazenamento: joga normalmente */ }
export const save = data;
const listeners = [];
export const onSave = (fn) => listeners.push(fn);
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* idem */ } };
export function persist() { data.at = Date.now(); write(); listeners.forEach((f) => f()); }
export const persistLocal = write; // preferências: não contam como progresso novo
export const unlocked = () => { let n = 0; while (data.stars[n] > 0) n++; return n; };
// junta um progresso vindo de fora (nuvem ou código)
export function absorb(other) { const o = clean(other); if (!o) return false; Object.assign(data, merge(portable(data), o)); write(); return true; }
