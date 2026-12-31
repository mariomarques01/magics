// Recalibra objetivos, jogadas e estrelas de todas as fases e desafios sem mexer nos mapas.
// Rode sempre que uma regra do tabuleiro mudar:  node scripts/calibrar.js  (e depois npm run nuvem)
// Com "--fases" não mexe nos desafios do dia. As três primeiras fases são o tutorial: ficam fáceis de propósito.
// Primeiro aumenta os objetivos em número; só então corta jogadas, para a partida não ficar curta demais.
import fs from 'node:fs';
import { isMainThread, Worker, parentPort, workerData } from 'node:worker_threads';
process.env.TIGHT = 1; // mede sem o aperto geral (src/core/levelkit.js)
const { LEVELS } = await import('../src/core/levels.js');
const { DAILY } = await import('../src/core/dailies.js');
import { autoplay } from '../src/core/bot.js';

const NOVAS = process.argv.includes('--novas') || workerData?.novas; // só as fases 151 em diante
const RUNS = 80, SHORT = 15, SAW = [0.04, 0, -0.03, -0.07, 0, -0.05, -0.09, -0.12]; // cada capítulo respira no começo e aperta no fim
const SET = [...LEVELS.map((lv, n) => ({ lv, ease: lv.ease ?? (n < 3 ? 0.96 : 0.74 - 0.1 * (n / 100) + SAW[n % 8]) })), ...(NOVAS || process.argv.includes('--fases') || workerData?.fases ? [] : DAILY.map((lv) => ({ lv, ease: 0.74 })))];
const at = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))], r500 = (v) => Math.round(v / 500) * 500;
const movesFor = (lv, ease, runs) => at(Array.from({ length: runs }, (_, s) => autoplay(lv, 100 + s, 0.55, 50)).map((r) => (r.won ? r.used : 99)).sort((a, b) => a - b), ease);

function fit({ lv, ease }) {
  let k = 1, goals = lv.goals;
  while (lv.goals.some((g) => g[1]) && movesFor({ ...lv, goals }, ease, 30) < SHORT && k < 2.2) { k += 0.15; goals = lv.goals.map(([g, n]) => (n ? [g, Math.max(n, Math.min(90, Math.round((n * k) / 5) * 5))] : [g])); }
  // jogadas demais cansam: se o robô empaca, fica no teto de 28
  const moves = Math.min(28, Math.max(9, movesFor({ ...lv, goals }, ease, RUNS))), wins = [];
  for (let s = 0; s < RUNS; s++) { const r = autoplay({ ...lv, goals, moves }, 7000 + s, 0.55); if (r.won) { for (const _ of r.board.finale()) { /* bônus */ } wins.push(r.board.score); } }
  wins.sort((a, b) => a - b); const s2 = r500(at(wins, 0.3) * 0.9);
  return { goals, moves, stars: [Math.max(500, r500(s2 * 0.45)), s2, Math.max(s2 + 1000, r500(at(wins, 0.7)))], win: wins.length / RUNS };
}
if (!isMainThread) { for (const i of workerData.list) parentPort.postMessage([i, i < 3 || (NOVAS && i < 150) ? { ...SET[i].lv, map: 0 } : fit(SET[i])]); } else {
  const out = [], W = 4;
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const t = new Worker(new URL(import.meta.url), { workerData: { novas: NOVAS, fases: SET.length === LEVELS.length, list: SET.map((_, i) => i).filter((i) => i % W === w) } }); t.on('message', ([i, o]) => { out[i] = o; }); t.on('error', no); t.on('exit', ok); })));
  let k = 0; const show = (o, q) => '[' + o.goals.map(([g, n]) => `[${q}${g}${q}${n ? `, ${n}` : ''}]`).join(', ') + ']';
  const edit = (name, re, make) => { const f = new URL(`../src/core/${name}.js`, import.meta.url); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(re, () => make(out[k++]))); };
  for (const f of ['levels', 'levels2', 'levels3', 'levels4']) edit(f, /\bL\(\d+, \[\[.*?\]\], \[[\d, ]+\],/g, (o) => `L(${o.moves}, ${show(o, "'")}, [${o.stars.join(', ')}],`);
  if (k !== LEVELS.length) throw new Error(`${k} fases encontradas`);
  if (out.length > k) edit('dailies', /\bD\(\d+, \[\[.*?\]\], \[[\d, ]+\],/g, (o) => `D(${o.moves}, ${show(o, '"')}, [${o.stars.join(', ')}],`);
  if (k !== out.length) throw new Error(`${k} de ${out.length}`);
  const m = (l) => `${Math.min(...l)} a ${Math.max(...l)}, média ${(l.reduce((a, b) => a + b) / l.length).toFixed(1)}`;
  console.log('fases: jogadas', m(out.slice(0, LEVELS.length).map((o) => o.moves)), out.length > LEVELS.length ? '| desafios: ' + m(out.slice(LEVELS.length).map((o) => o.moves)) : '');
}
