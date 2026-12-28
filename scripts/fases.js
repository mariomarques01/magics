// Cria as fases 33 a 100 e grava src/core/levels2.js:  node scripts/fases.js
// Cada fase nasce de vários candidatos; fica o que melhor atende ao ritmo desejado.
import fs from 'node:fs';
import { isMainThread, Worker, parentPort, workerData } from 'node:worker_threads';
import { mulberry } from '../src/core/board.js';
import { makeLevel, calibrate } from '../src/core/gen.js';
import { autoplay } from '../src/core/bot.js';

// temas de cada capítulo: a primeira fase ensina, a última junta tudo
const PLAN = [
  [['spring', 'burn'], ['stone', 'earth'], ['burn', 'rune'], ['spring', 'ice', 'shock'], ['relic', 'stone'], ['fog', 'burn'], ['spring', 'stone', 'burn'], ['rune', 'relic', 'burn']],
  [['spring', 'shock'], ['ice', 'water'], ['shock', 'rune'], ['ice', 'fog'], ['spring', 'shock', 'stone'], ['relic', 'ice'], ['shock', 'ice', 'air'], ['spring', 'shock', 'rune', 'ice']],
  [['fog', 'air'], ['spring', 'steam'], ['fog', 'shock'], ['relic', 'fog'], ['stone', 'rune'], ['spring', 'steam', 'fog'], ['air', 'ice', 'fog'], ['relic', 'fog', 'shock']],
  [['lava', 'fire'], ['spring', 'steam', 'stone'], ['lava', 'rune'], ['steam', 'ice'], ['lava', 'relic'], ['spring', 'steam', 'lava'], ['lava', 'fog', 'fire'], ['lava', 'stone', 'steam']],
  [['seal', 'burn'], ['spring', 'seal'], ['rune', 'earth'], ['seal', 'stone'], ['relic', 'burn'], ['spring', 'seal', 'burn'], ['fog', 'seal'], ['seal', 'rune', 'burn']],
  [['seal', 'shock'], ['ice', 'rune'], ['spring', 'seal', 'shock'], ['relic', 'water'], ['ice', 'seal'], ['shock', 'fog', 'stone'], ['spring', 'ice', 'seal'], ['seal', 'relic', 'shock']],
  [['seal', 'fog'], ['spring', 'steam', 'rune'], ['air', 'stone', 'ice'], ['seal', 'steam'], ['relic', 'fog', 'rune'], ['spring', 'seal', 'air'], ['fog', 'shock', 'stone'], ['seal', 'fog', 'steam']],
  [['lava', 'seal'], ['spring', 'steam', 'ice'], ['fire', 'stone', 'lava'], ['seal', 'rune', 'steam'], ['relic', 'lava', 'ice'], ['spring', 'seal', 'burn'], ['fog', 'lava', 'rune'], ['seal', 'stone', 'steam'], ['relic', 'seal', 'burn'], ['spring', 'lava', 'shock'], ['seal', 'ice', 'fog', 'fire'], ['relic', 'seal', 'rune', 'steam']],
];
const TIPS = { 32: ['springP', 'A nascente nunca seca: ela espalha plantas em volta. Combine ao lado para ela verter na hora.'], 40: ['springW', 'Esta nascente verte água. Deixe as poças crescerem e solte uma descarga.'], 49: ['springE', 'Esta nascente cospe brasas. Junte Água em cima delas!'], 64: ['seal', 'O selo ignora combinações: só um incêndio, uma descarga ou um vapor ao lado o quebra.'], 99: [null, 'A última forja: domine os quatro elementos!'] };
const LIST = PLAN.flat();
const SAW = [0.04, 0, -0.04, -0.08, 0, -0.06, -0.1, -0.13]; // respira no começo do capítulo e aperta no fim
const easeOf = (n) => 0.9 - 0.14 * (n / 100) + SAW[n % 8];

function build(k) {
  const n = 32 + k, hard = 0.35 + 0.5 * (k / LIST.length), target = 18 + 7 * ((n % 8) / 7); let best = null;
  for (let c = 0; c < 26 && !(best && c > 13); c++) {
    const lv = makeLevel(mulberry(9000 + n * 97 + c), LIST[k], hard), blocked = lv.map.join('').replace(/[^123abclsSPWE]/g, '').length;
    const wanted = LIST[k].filter((q) => q !== 'spring').length; if (blocked > 26 || lv.goals.length < Math.min(4, wanted)) continue;
    const q = calibrate(lv, easeOf(n), 14); if (!q) continue;
    const cost = Math.abs(q.moves - target) + q.spreadOut * 0.35; if (!best || cost < best.cost) best = { lv, cost };
  }
  if (!best) return { k, fail: true };
  let { lv } = best, q = calibrate(lv, easeOf(n), 60, 500) ?? calibrate(lv, 0.7, 60, 500);
  if (!q) return { k, fail: true };
  let win; do { win = Array.from({ length: 50 }, (_, s) => autoplay({ ...lv, moves: q.moves }, 3000 + s, 0.55).won).filter(Boolean).length / 50; } while (win < 0.62 && ++q.moves);
  return { k, lv, ...q, win };
}
if (!isMainThread) { for (const k of workerData) parentPort.postMessage(build(k)); } else {
  const out = [], W = 4;
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const t = new Worker(new URL(import.meta.url), { workerData: LIST.map((_, k) => k).filter((k) => k % W === w) }); t.on('message', (m) => { out[m.k] = m; }); t.on('error', no); t.on('exit', ok); })));
  const bad = out.filter((o) => o.fail).map((o) => o.k + 33); if (bad.length) console.log('SEM SOLUÇÃO:', bad.join(' '));
  let s = "// Fases 33 a 100, geradas por scripts/fases.js. Para mudar uma, edite o plano lá e gere de novo.\nimport { L, V } from './levelkit.js';\n\nexport const MORE = [\n";
  out.forEach((o) => { if (o.fail) return; const n = o.k + 32, t = TIPS[n], body = `L(${o.moves}, ${JSON.stringify(o.lv.goals).replace(/"/g, "'").replace(/,/g, ', ')}, [${o.stars.join(', ')}], \`\n    ${o.lv.map.join('\n    ')}\`${t ? `, '${t[1]}'` : ''})`; s += `  // ${n + 1}\n  ${t?.[0] ? `V('${t[0]}', ${body})` : body},\n`; });
  fs.writeFileSync(new URL('../src/core/levels2.js', import.meta.url), s + '];\n');
  console.log(out.map((o) => `${o.k + 33}: ${o.moves}j ${Math.round(o.win * 100)}%`).join('  '));
}
