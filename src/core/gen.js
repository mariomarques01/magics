// Gerador de fases: usado para criar as fases 33 a 100 (scripts/fases.js)
// e, em tempo de jogo, o desafio do dia. Mesma semente, mesma fase.
import { autoplay } from './bot.js';

const N = 8;
// recortes do tabuleiro (casas vazias), sempre simétricos
const MASKS = [
  () => false, () => false,
  (x, y) => x + y < 2 || x + (7 - y) < 2,
  (x, y) => (y === 0 || y === 7) && x === 3,
  (x, y) => x === 0 && (y === 3 || y === 4),
  (x, y) => (y < 2 || y > 5) && x === 0,
  (x, y) => (y === 3 || y === 4) && x === 3,
  (x, y) => y < 2 && x > 2,
  (x, y) => y > 5 && x === 0,
  (x, y) => (y === 0 || y === 7) && x < 2,
  (x, y) => x === 3 && (y === 2 || y === 5),
];
// lugares onde os obstáculos se agrupam (metade esquerda; a direita espelha)
const SPOTS = [
  (x, y) => x >= 2 && y >= 3 && y <= 4, (x, y) => x >= 2 && y >= 2 && y <= 5, (x, y) => x < 2 && y >= 5, (x, y) => x < 2 && y >= 2 && y <= 3,
  (x, y) => y === 7, (x, y) => y === 4, (x, y) => x === 0 && y > 1, (x, y) => x === 3 && y > 1, (x, y) => (x + y) % 2 === 0 && y > 2,
  (x, y) => x + y === 5 || x + y === 6, (x, y) => (x === 1 || x === 2) && (y === 2 || y === 5), (x, y) => y >= 6, (x, y) => x === 1 && y > 1, (x, y) => (y === 3 || y === 5) && x > 0,
  (x, y) => Math.abs(x - 3.5) + Math.abs(y - 4) < 2.6, (x, y) => x >= 1 && x <= 2 && y >= 4 && y <= 5,
];
// [letra leve, letra pesada, casas no mínimo, no máximo]
const KINDS = { ice: ['1', '2', 6, 18], stone: ['a', 'b', 4, 14], fog: ['f', 'f', 6, 18], rune: ['r', 'R', 8, 22], lava: ['l', 'l', 2, 6] };

export function makeLevel(rng, list, hard = 0.5) {
  const kinds = [...new Set(list)];
  const pick = (a) => a[Math.floor(rng() * a.length)], mask = pick(MASKS), g = Array.from({ length: N }, () => Array(N).fill('.')), goals = [];
  const set = (x, y, ch) => { if (g[y][x] === '.') { g[y][x] = ch; g[y][N - 1 - x] = ch; return 2; } return 0; };
  for (let y = 0; y < N; y++) for (let x = 0; x < 4; x++) if (mask(x, y)) set(x, y, '#');
  if (kinds.includes('relic')) { for (const x of rng() < 0.5 ? [1] : [1, 3]) { let y = 0; while (g[y][x] === '#') y++; if (y < 3) set(x, y, 'o'); } goals.push(['relic']); }
  for (const k of kinds) if (KINDS[k]) {
    const [soft, heavy, min, max] = KINDS[k], want = Math.round(min + (max - min) * (0.25 + 0.75 * rng()) * (0.55 + 0.45 * hard)); let n = 0;
    for (let tries = 0; tries < 12 && n < min; tries++) {
      const spot = pick(SPOTS), ch = rng() < hard * 0.6 ? heavy : soft;
      for (let y = 1; y < N && n < want; y++) for (let x = 0; x < 4 && n < want; x++) if (spot(x, y)) n += set(x, y, ch);
    }
    if (n) goals.push([k]);
  }
  for (const k of kinds) if (['fire', 'water', 'earth', 'air'].includes(k)) goals.push([k, 5 * Math.round((24 + 22 * hard * rng()) / 5)]);
  return { map: g.map((r) => r.join('')), goals: goals.slice(0, 4), power: true, radiant: true };
}

const at = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))], r500 = (v) => Math.round(v / 500) * 500;
// jogadas e estrelas a partir de partidas simuladas; `ease`: fração das partidas que deve vencer
export function calibrate(lv, ease, runs = 24, from = 1) {
  const used = [], score = [];
  for (let s = 0; s < runs; s++) { const r = autoplay(lv, from + s, 0.55, 48); used.push(r.won ? r.used : 99); if (r.won) { for (const _ of r.board.finale()) { /* bônus */ } score.push(r.board.score); } }
  used.sort((a, b) => a - b); score.sort((a, b) => a - b); const m = at(used, ease);
  if (m > 40 || score.length < runs * 0.6) return null; // longa ou travada demais
  const s2 = r500(at(score, 0.3) * 0.72);
  return { moves: Math.max(12, m + 1), stars: [Math.max(500, r500(s2 * 0.42)), s2, r500(at(score, 0.7) * 0.82)].map((v, i) => v + i * 500), spreadOut: at(used, 0.85) - at(used, 0.15) };
}
