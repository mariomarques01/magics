const KEY = 'magics.v1';
const base = { stars: [], best: [], boosters: { hammer: 3, wind: 3, tide: 3 }, sound: true, music: true, streak: 0 };
let data = base;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) data = { ...base, ...s, boosters: { ...base.boosters, ...s.boosters } }; } catch { /* sem armazenamento: joga normalmente */ }
export const save = data;
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* idem */ } }
export const unlocked = () => data.stars.filter((s) => s > 0).length;
