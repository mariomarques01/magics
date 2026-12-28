// Cria os 140 desafios diários (20 semanas) e grava src/core/dailies.js:  node scripts/desafios.js
import fs from 'node:fs';
import { isMainThread, Worker, parentPort, workerData } from 'node:worker_threads';
import { mulberry } from '../src/core/board.js';
import { makeLevel, calibrate } from '../src/core/gen.js';
import { autoplay } from '../src/core/bot.js';

const WEEK = [ // um clima para cada dia, de segunda a domingo
  [['burn', 'earth'], ['burn', 'rune'], ['spring', 'burn', 'stone']], [['shock', 'water'], ['shock', 'ice'], ['spring', 'shock', 'rune']], [['relic', 'fog'], ['relic', 'stone'], ['relic', 'ice']],
  [['steam', 'rune'], ['spring', 'steam', 'stone'], ['steam', 'ice']], [['lava', 'fire'], ['fog', 'air', 'stone'], ['lava', 'rune']], [['seal', 'burn'], ['seal', 'shock'], ['spring', 'seal', 'steam']], [['relic', 'seal', 'burn'], ['ice', 'rune', 'shock'], ['stone', 'fog', 'steam']],
];
const TOTAL = 140;
if (!isMainThread) for (const n of workerData) {
  const kinds = WEEK[n % 7][Math.floor(n / 7) % 3], hard = 0.45 + 0.35 * ((n % 7) / 6); let best = null;
  for (let c = 0; c < 24 && !(best && c > 9); c++) {
    const lv = makeLevel(mulberry(70001 + n * 131 + c), kinds, hard); if (lv.map.join('').replace(/[^123abclsSPWE]/g, '').length > 26) continue;
    const q = calibrate(lv, 0.72, 20); if (!q) continue;
    const cost = Math.abs(q.moves - 23) + q.spreadOut * 0.4; if (!best || cost < best.cost) best = { cost, lv: { ...lv, moves: q.moves, stars: q.stars } };
  }
  // nenhum dia abaixo de 65% de vitórias para um jogador médio
  const wins = () => Array.from({ length: 60 }, (_, s) => autoplay(best.lv, 5000 + s, 0.55).won).filter(Boolean).length / 60;
  if (best) while (wins() < 0.65) best.lv.moves++;
  parentPort.postMessage({ n, ...best });
} else {
  const out = [], W = 4;
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const t = new Worker(new URL(import.meta.url), { workerData: Array.from({ length: TOTAL }, (_, k) => k).filter((k) => k % W === w) }); t.on('message', (m) => { out[m.n] = m.lv; }); t.on('error', no); t.on('exit', ok); })));
  const bad = out.flatMap((l, i) => (l ? [] : [i])); if (bad.length) throw new Error('sem solução: ' + bad);
  fs.writeFileSync(new URL('../src/core/dailies.js', import.meta.url), '// Desafios diários, gerados por scripts/desafios.js. A ordem é a semana: segunda a domingo.\nconst D = (moves, goals, stars, map) => ({ moves, goals, stars, map: map.split(\' \'), living: true, power: true, radiant: true });\nexport const DAILY = [\n' + out.map((l) => `  D(${l.moves}, ${JSON.stringify(l.goals)}, ${JSON.stringify(l.stars)}, '${l.map.join(' ')}'),`).join('\n') + '\n];\n');
  console.log(out.length, 'desafios; jogadas', Math.min(...out.map((l) => l.moves)), 'a', Math.max(...out.map((l) => l.moves)));
}
