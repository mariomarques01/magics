// Calibra jogadas e pontuações de estrelas simulando partidas.
//   npm run tune            -> mostra a taxa de vitória atual
//   npm run tune -- --ate=8 -> só as 8 primeiras fases
//   npm run tune -- --write -> regrava src/core/levels.js
import fs from 'node:fs';
process.env.TIGHT = 1; // mede sem o aperto geral (src/core/levelkit.js)
const { LEVELS } = await import('../src/core/levels.js');
import { autoplay } from '../src/core/bot.js';

const upto = +(process.argv.find((a) => a.startsWith('--ate='))?.slice(6) ?? 99); // --ate=8: só as 8 primeiras
const N = 60, write = process.argv.includes('--write');
const q = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))];
const round = (v) => Math.round(v / 500) * 500;
const out = LEVELS.map((lv, n) => {
  if (n >= upto) return lv;
  // jogador imperfeito: 55% das jogadas são boas, o resto é aleatório
  let moves = lv.moves;
  if (write) {
    const used = Array.from({ length: N }, (_, s) => autoplay(lv, s + 1, 0.55, 90)).map((r) => (r.won ? r.used : 90)).sort((a, b) => a - b);
    moves = Math.max(15, Math.ceil(q(used, 0.86 - 0.3 * (n / LEVELS.length))) + 1);
  }
  const run = () => Array.from({ length: N }, (_, s) => autoplay({ ...lv, moves }, s + 1000, 0.55)).filter((r) => r.won);
  let wins = run();
  while (write && wins.length < N * 0.6 && moves < 45) { moves++; wins = run(); } // nenhuma fase abaixo de 60%
  for (const r of wins) for (const _ of r.board.finale()) { /* bônus */ }
  const sc = wins.map((r) => r.board.score).sort((a, b) => a - b);
  const stars = sc.length ? [round(q(sc, 0) * 0.6), round(q(sc, 0.35)), round(q(sc, 0.75))] : [1000, 2000, 3000];
  console.log(`fase ${n + 1}: ${moves} jogadas, vitória ${(100 * wins.length / N).toFixed(0)}%, estrelas ${stars}`);
  return { moves, stars };
});
if (write) {
  const f = new URL('../src/core/levels.js', import.meta.url);
  let k = 0;
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/L\(\d+, (\[\[.*?\]\]), \[[\d, ]+\],/g, (_, g) => { const o = out[k++]; return `L(${o.moves}, ${g}, [${o.stars.join(', ')}],`; }));
}
