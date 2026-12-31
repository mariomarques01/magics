// Tela de carregamento: aparece na hora (está no index.html) e prepara o jogo em etapas curtas,
// para a barra andar de verdade. Só sai quando a abertura já está desenhada por baixo.
import { stage, ICONS, STILLS } from './stage.js';

const $ = (s) => document.querySelector('#boot ' + s), root = document.querySelector('#boot');
const pause = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
const painted = () => new Promise((ok) => { const t = setTimeout(ok, 120); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); ok(); })); });
const SAY = ['Acendendo o Fogo', 'Enchendo as Águas', 'Erguendo a Terra', 'Soprando os Ventos', 'Abrindo o portal'];

let done = 0, total = 1, shown = 0, watch;
function paint(k) {
  shown = Math.max(shown, Math.min(1, k)); $('.b-bar b').style.transform = `translateX(${(shown - 1) * 100}%)`; $('.pct').textContent = Math.round(shown * 100) + '%';
  const n = Math.min(4, Math.floor(shown * 4.2)); $('.say span').textContent = SAY[n]; root.querySelectorAll('.el').forEach((e, i) => e.classList.toggle('on', shown * 4.2 >= i + 1));
}
const tick = (n = 1) => { done += n; paint(done / total); alive(); };
// se algo parar por muito tempo, oferece um botão em vez de deixar a pessoa presa
function alive() { clearTimeout(watch); if (root.hidden) return; watch = setTimeout(() => { $('.again').hidden = false; }, 12000); }
function fail(e) { console.error(e); clearTimeout(watch); $('.say').textContent = /WebGL2/.test(e?.message) ? 'Este jogo precisa de WebGL2. Atualize o sistema ou o navegador.' : 'Não foi possível abrir o jogo.'; $('.again').hidden = false; }
async function leave() { paint(1); clearTimeout(watch); await painted(); await pause(260); root.classList.add('out'); await pause(620); root.hidden = true; $('.again').hidden = true; }

// etapas do renderizador, devolvendo a vez ao navegador a cada ~12 ms para a animação não travar
async function build(r) { let t = performance.now(); for (const s of r.init()) { if (s.wait) { await pause(s.wait); t = performance.now(); continue; } tick(s.n); if (performance.now() - t > 12) { await pause(); t = performance.now(); } } }

async function open() {
  alive(); paint(0.02); await painted();
  const world = pause().then(() => import('./save.js')).then(({ unlocked }) => unlocked()).catch(() => 0);
  const [{ Renderer }, audio, , levels] = await Promise.all([import('./gfx/renderer.js'), import('./audio.js'), import('./visual.js'), import('./core/levels.js')]);
  const r = (stage.r = new Renderer(document.querySelector('#gl'))), names = Object.values(ICONS), sounds = audio.prepare(() => tick(0.6));
  total = Renderer.STEPS + 3 * 3 + names.length + 16 + STILLS.length + 5 + sounds.total * 0.6 + 4; tick(2);
  const n = Math.min(await world, levels.LEVELS.length - 1), ch = levels.chapterOf(n), at = levels.WORLDS[ch].plate, next = levels.WORLDS[ch + 1]?.plate ?? 0;
  const plates = [4, at, next].map((w) => r.plate(w).ready.then(() => tick(3)));
  const fonts = Promise.all(['900 20px Cinzel', '700 20px Cinzel', '600 16px Figtree', '700 16px Figtree', '900 20px Numerais'].map((f) => document.fonts.load(f, 'Ação 10'))).catch(() => {}).then(() => { root.classList.add('ft'); tick(2); });
  await build(r);
  const each = async (f) => { f(); tick(); await pause(); };
  for (const k of names) await each(() => r.icon(k));
  for (const f of [0, 1, 2, 3]) { r.setForms([f, f, f, f]); for (let e = 0; e < 4; e++) await each(() => r.icon(e + '_0')); }
  for (const [, k, f] of STILLS) await each(() => r.still(k, 176, f)); r.setForms([0, 0, 0, 0]);
  for (let k = 0; k < 5; k++) await each(() => r.still('medal' + k, 200));
  // cenários, letras e sons: espera, mas uma rede lenta não segura o jogo (o resto chega depois)
  await Promise.race([Promise.all([...plates, fonts, sounds.ready]), pause(9000)]);
  await import('./main.js'); await leave();
}

// o iPhone pode desligar a parte gráfica com o jogo em segundo plano (tela preta): refaz tudo sem perder a partida
export function guard(r, back) {
  let t; const reload = () => { clearTimeout(t); t = setTimeout(() => { if (r.lost && !document.hidden) location.reload(); }, 5000); };
  const show = () => { r.lost = true; done = shown = 0; total = r.constructor.STEPS + 12; root.hidden = false; $('.again').hidden = true; root.classList.remove('out'); paint(0.02); alive(); };
  r.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); show(); reload(); });
  r.canvas.addEventListener('webglcontextrestored', async () => { clearTimeout(t); try { const w = r.reset(); await build(r); await Promise.race([Promise.all(w.map((k) => r.plate(k).ready.then(() => tick(12 / w.length)))), pause(9000)]); r.lost = false; back(); await leave(); } catch (e) { fail(e); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (r.lost || r.gl.isContextLost())) { if (!r.lost) show(); reload(); } });
}

open().catch(fail);
