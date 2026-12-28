// Desafio do dia e evento da semana. Tudo sai da data: não depende de servidor,
// e a mesma data dá o mesmo tabuleiro a todos.
import { AIR, Board, mulberry } from './board.js';
import { DAILY } from './dailies.js';

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utc = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const dayNumber = (key) => Math.round(utc(key) / 864e5);
export const addDays = (key, n) => new Date(utc(key) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (key) => (dayNumber(key) + 3) % 7; // 0 = segunda
export const weekKey = (key) => addDays(key, -weekday(key));

export function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function dailyOf(key) {
  const n = dayNumber(key), lv = DAILY[((n + 3) % DAILY.length + DAILY.length) % DAILY.length]; // segunda sempre cai em tema de segunda
  return { lv, index: n, chapter: n % 12, seed: seedOf('magics ' + key) };
}
export const dailyBoard = (key) => { const { lv, seed } = dailyOf(key); return new Board(lv, mulberry(seed)); };

// Refaz a partida a partir das ações, trocas [a, b] e poderes [casa, -1 - elemento]: é assim que o servidor confere um resultado.
export function replay(key, log) {
  const b = dailyBoard(key);
  if (!Array.isArray(log) || log.length > 160) return null;
  for (const m of log) {
    if (!Array.isArray(m) || m.length !== 2 || !m.every((i) => Number.isInteger(i) && i < b.cells.length) || m[0] < 0) return null;
    if (m[1] < 0) {
      const el = -1 - m[1]; if (el > AIR || b.moves <= 0 || b.won() || !b.canCast(m[0], el)) return null;
      for (const _ of b.cast(m[0], el)) { /* consome as fases */ } continue;
    }
    if (b.moves <= 0 || b.won() || !b.movable(m[0]) || !b.movable(m[1]) || !b.validSwap(m[0], m[1])) return null;
    for (const _ of b.play(m[0], m[1])) { /* consome as fases */ }
  }
  if (!b.won()) return { won: false, score: b.score };
  for (const _ of b.finale()) { /* bônus */ }
  return { won: true, score: b.score };
}

// ---------- progresso do dia (funções puras sobre save.daily) ----------
export const emptyDaily = () => ({ best: {}, last: null, streak: 0, top: 0 });
export const streakNow = (d, today) => (d.last === today || d.last === addDays(today, -1) ? d.streak : 0);
// registra uma vitória; devolve os prêmios da primeira vitória do dia
export function winDaily(d, today, score) {
  const first = !d.best[today], record = score > (d.best[today] || 0);
  d.best[today] = Math.max(d.best[today] || 0, score); d.top = Math.max(d.top || 0, score);
  for (const k of Object.keys(d.best)) if (k < addDays(today, -30)) delete d.best[k];
  if (!first) return { first, record, gifts: [] };
  d.streak = streakNow(d, today) + 1; d.last = today;
  const all = ['hammer', 'wind', 'tide'], gifts = [all[dayNumber(today) % 3]];
  if (d.streak % 7 === 0) gifts.push(...all); else if (d.streak % 7 === 3) gifts.push(all[(dayNumber(today) + 1) % 3]);
  return { first, record, gifts };
}

// ---------- evento da semana ----------
export const EVENTS = [
  { el: 'fire', name: 'Semana das Chamas' }, { el: 'water', name: 'Semana das Marés' },
  { el: 'earth', name: 'Semana das Raízes' }, { el: 'air', name: 'Semana dos Ventos' },
];
export const STEPS = [[250, ['hammer']], [700, ['wind']], [1400, ['tide', 'hammer']], [2400, ['hammer', 'wind', 'tide']]];
export const eventOf = (key) => EVENTS[((Math.floor((dayNumber(key) + 3) / 7) % 4) + 4) % 4];
export const weekLeft = (key) => 7 - weekday(key);
export function addWeek(w, key, n) { // soma pontos e devolve os prêmios alcançados
  const id = weekKey(key); if (w.id !== id) { w.id = id; w.pts = 0; w.got = 0; }
  w.pts += n; const gifts = [];
  while (w.got < STEPS.length && w.pts >= STEPS[w.got][0]) gifts.push(...STEPS[w.got++][1]);
  return gifts;
}
