// Mede a taxa de vitória de cada fase para três jogadores: iniciante, médio e bom.
//   npm run curva            -> tabela          npm run curva -- --diarios -> desafios do dia
import { isMainThread, Worker, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../src/core/levels.js';
import { DAILY } from '../src/core/dailies.js';
import { autoplay } from '../src/core/bot.js';

const daily = process.argv.includes('--diarios') || workerData?.daily, SET = daily ? DAILY : LEVELS, N = 50, SKILL = [0.25, 0.55, 0.85];
if (!isMainThread) { for (const n of workerData.list) parentPort.postMessage([n, ...SKILL.map((k) => Array.from({ length: N }, (_, s) => autoplay(SET[n], s + 9000, k).won).filter(Boolean).length / N)]); } else {
  const out = [], W = 4;
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const t = new Worker(new URL(import.meta.url), { workerData: { daily, list: SET.map((_, i) => i).filter((i) => i % W === w) } }); t.on('message', (m) => { out[m[0]] = m.slice(1); }); t.on('error', no); t.on('exit', ok); })));
  const pc = (v) => String(Math.round(v * 100)).padStart(3);
  for (let c = 0; c < SET.length; c += 8) console.log(`${String(c + 1).padStart(3)}: ` + out.slice(c, c + 8).map((o) => o.map(pc).join('/')).join('  '));
  console.log('média iniciante/médio/bom:', SKILL.map((_, k) => pc(out.reduce((a, o) => a + o[k], 0) / out.length)).join(' /'));
  const hard = out.flatMap((o, i) => (o[1] < 0.5 ? [i + 1] : [])); console.log('abaixo de 50% para o médio:', hard.join(' ') || 'nenhuma');
}
