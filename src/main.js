import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/figtree/latin-600.css';
import '@fontsource/figtree/latin-700.css';
import './style.css';
import { Renderer } from './gfx/renderer.js';
import { Effects, COLORS } from './gfx/effects.js';
import { BoardView } from './view.js';
import { Board, ELEMENTS, PRISM } from './core/board.js';
import { LEVELS, WORLDS, PER_WORLD } from './core/levels.js';
import { FORMS, formsOf, SET_COUNT } from './core/forms.js';
import { evaluate } from './core/bot.js';
import { save, persist, unlocked } from './save.js';
import { unlockAudio, applyVolumes, setMusicWorld, setScene, setSoundForms, play } from './audio.js';

const $ = (s) => document.querySelector(s);
const ui = $('#ui');

let r;
try { r = new Renderer($('#gl')); } catch (e) {
  console.error(e);
  ui.innerHTML = '<div id="veil"><div id="dialog"><h2>Ops!</h2><p>Este jogo precisa de WebGL2. Atualize o navegador ou ative a aceleração gráfica.</p></div></div>';
  throw e;
}
const fx = new Effects(r), view = new BoardView(r, fx);

const icons = {};
for (const [k, t] of Object.entries({ fire: '0_0', water: '1_0', earth: '2_0', air: '3_0', ice: 'ice1', stone: 'stone1', lava: 'lava2', fog: 'fog', rune: 'rune1', relic: 'relic', line: '0h', bomb: '1b', prism: 'prism', plant: 'plant', puddle: 'puddle', ember: 'ember' })) icons[k] = r.icon(t);
Object.assign(icons, { burn: r.icon('plant', '0_0'), shock: r.icon('puddle', '3_0'), steam: r.icon('ember', '1_0') });
// ícones das três formas de cada elemento
const formIcons = [0, 1, 2].map((f) => { r.setForms([f, f, f, f]); return ELEMENTS.map((_, e) => r.icon(e + '_0')); });
let forms = [0, 0, 0, 0];
function setForms(f) { forms = f; r.setForms(f); fx.forms = f; setSoundForms(f); ELEMENTS.forEach((k, e) => { icons[k] = formIcons[f[e]][e]; }); }
setForms(forms);
// ferramentas e cenas do mapa usam os mesmos objetos do jogo, em tamanho grande
for (const [k, n, f] of [['hammer', 'hammer'], ['wind', '3_0'], ['tide', '1_0', [0, 2, 0, 0]]]) { icons['t_' + k] = r.still(n, 176, f); document.querySelector(`[data-boost=${k}] img`).src = icons['t_' + k]; }
const medals = [0, 1, 2, 3, 4].map((k) => r.still('medal' + k, 200));
let marks = null;
const landmarks = () => (marks ??= [['2_0', '2_1', '2_2', '3_0'], ['1_0', '1_1', '1_2', 'puddle'], ['3_0', '3_1', '3_2', '2_0'], ['0_0', '0_1', '0_2', 'relic']].map((l) => l.map((n) => { const f = +n[2] || 0; return r.still(/^\d/.test(n) ? n[0] + '_0' : n, 340, [f, f, f, f]); })));
const NAME = { fire: 'Fogo', water: 'Água', earth: 'Terra', air: 'Ar', ice: 'Gelo', stone: 'Pedra', lava: 'Lava', fog: 'Névoa', rune: 'Runa', relic: 'Relíquia', plant: 'Plantas', burn: 'Plantas queimadas', shock: 'Poças em descarga', steam: 'Brasas em vapor' };
// reações do tabuleiro vivo: [elemento, chão, nome]
const REACT = { plant: ['earth', 'plant', 'A Terra deixa plantas'], burn: ['fire', 'plant', 'Incêndio'], shock: ['air', 'puddle', 'Descarga'], steam: ['water', 'ember', 'Vapor'] };
const recipe = (k) => { const [e, g, t] = REACT[k]; return `<div class="recipe"><img src="${icons[e]}" alt=""><i>${k === 'plant' ? '→' : '+'}</i><img src="${icons[g]}" alt="">${k === 'plant' ? '' : '<i>=</i>'}<b>${t}</b></div>`; };
const TOOL = { hammer: 'Martelo de Pedra', wind: 'Mão do Vento', tide: 'Maré' };
const WCOL = [['#5fae5a', '#123d2c'], ['#3f93d8', '#0b2a63'], ['#9d8be0', '#352766'], ['#d8622c', '#4d1218']];
const TINT = [['rgba(10,30,28,.84)', 'rgba(150,230,150,.09)'], ['rgba(6,18,50,.84)', 'rgba(120,200,255,.09)'], ['rgba(34,26,72,.82)', 'rgba(225,215,255,.09)'], ['rgba(30,8,22,.86)', 'rgba(255,150,90,.08)']];
const PCOL = ['#e0480c', '#1a6fe0', '#2f9a35', '#8265e0', '#b07a1c', '#c08a24'];
const star = (on) => `<svg class="${on ? 'on' : 'off'}"><use href="#i-star"/></svg>`;

let screen = 'title', level = 0, board = null, busy = false, tool = null, idle = 0, world = 0;

// ---------------------------------------------------------------- telas
function show(name) {
  screen = name;
  for (const s of ['title', 'map', 'game']) $('#' + s).hidden = s !== name;
  document.body.dataset.screen = name; setScene(name === 'game' ? 'game' : 'menu');
  if (name !== 'game') { view.detach(); board = null; }
  if (name === 'map') buildMap(); if (name === 'title') titleInfo();
}
function titleInfo() {
  const n = unlocked(), t = save.stars.reduce((a, b) => a + (b || 0), 0);
  $('#btn-play').textContent = n ? 'Continuar' : 'Jogar!';
  $('#title-info').innerHTML = n ? `${n < LEVELS.length ? `Fase ${n + 1} · ${WORLDS[Math.floor(n / PER_WORLD)].name}` : 'Todas as fases vencidas'}<span><svg><use href="#i-star"/></svg>${t} de ${LEVELS.length * 3}</span>` : '';
}
function setWorld(w, instant) {
  setMusicWorld(w); document.body.style.setProperty('--w1', WCOL[w][0]); document.body.style.setProperty('--w2', WCOL[w][1]);
  if (w === world && !instant) return;
  world = w; const b = r.bg;
  if (instant) { b.a = b.b = w; b.m = 0; } else { if (b.m > 0.5) b.a = b.b; b.b = w; b.m = 0.001; }
}

function dialog(html, handlers = {}) {
  $('#dialog').innerHTML = html; $('#veil').hidden = false;
  const d = $('#dialog'); d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
  d.onclick = (e) => { const b = e.target.closest('[data-do]'); if (b) { play('click'); handlers[b.dataset.do]?.(b); } };
  d.querySelector('.btn:not(.alt)')?.focus({ preventScroll: true });
}
const close = () => { $('#veil').hidden = true; };

const HELP = [
  [['line'], 'Junte 4: varre a linha ou a coluna.'], [['bomb'], 'Junte em L ou T: explode ao redor.'], [['prism'], 'Junte 5 em linha: elimina um elemento inteiro.'],
  [['fire', 'ice'], 'O Fogo derrete duas camadas de gelo.'], [['earth', 'stone'], 'A Terra quebra duas camadas de pedra.'], [['water', 'lava'], 'A Água apaga a lava na hora.'], [['air', 'fog'], 'O Ar ao lado sopra a névoa.'],
];
const HELP_LIVE = [...HELP.slice(0, 3), [['fire', 'plant'], 'Incêndio: Fogo queima todas as plantas ligadas e deixa brasas.'], [['air', 'puddle'], 'Descarga: Ar eletrifica todas as poças de uma vez.'], [['water', 'ember'], 'Vapor: Água explode as brasas e tudo em volta.'], [['burn', 'steam'], 'Duas reações na mesma jogada: +1 jogada. Três ou mais: +2.']];
const HELP_FOES = [...HELP.slice(3), [['ice', 'puddle'], 'Gelo quebrado vira poça.'], [['lava', 'ember'], 'Lava apagada vira brasa.']];
function helpDialog(back) {
  const list = [...HELP_LIVE, ...((screen === 'game' ? level : unlocked()) < PER_WORLD ? [HELP[4]] : HELP_FOES)];
  dialog(`<h2>Como jogar</h2><div class="help">${list.map(([i, t]) => `<div><span style="width:${i.length * 42}px">${i.map((k) => `<img src="${icons[k]}" alt="">`).join('')}</span>${t}</div>`).join('')}</div><p>Troque dois especiais entre si para uma fusão!</p><div class="row"><button class="btn" data-do="ok">Entendi</button></div>`, { ok: back });
}
function settings() {
  const inGame = screen === 'game';
  const tog = (k, n) => `<button class="tog" data-do="${k}" aria-pressed="${save[k]}">${n}<i></i></button>`;
  const flip = (k) => (b) => { save[k] = !save[k]; b.setAttribute('aria-pressed', save[k]); applyVolumes(); persist(); };
  dialog(`<h2>${inGame ? 'Pausa' : 'Opções'}</h2>${tog('sound', 'Efeitos sonoros')}${tog('music', 'Música')}<button class="tog" data-do="help">Como jogar<i></i></button>
    <div class="row">${inGame ? '<button class="btn alt" data-do="quit">Sair</button>' : ''}<button class="btn" data-do="ok">${inGame ? 'Continuar' : 'Fechar'}</button></div>`, {
    sound: flip('sound'), music: flip('music'), help: () => helpDialog(settings), ok: close, quit: () => { close(); lost(); show('map'); },
  });
}

function buildMap() {
  const GAP = 104, n = LEVELS.length, cur = Math.min(unlocked(), n - 1), box = $('#map-in');
  const W = Math.min(innerWidth, 520), top = 190, H = top + n * GAP + 4 * 110 + 110;
  const pos = LEVELS.map((_, i) => [W / 2 + Math.sin(i * 0.95) * W * 0.29, H - 130 - i * GAP - (Math.floor(i / PER_WORLD) + 1) * 110]);
  const curve = (to) => { let d = `M${pos[0]}`; for (let i = 1; i <= to; i++) { const [a, b] = pos[i - 1], [x, y] = pos[i], m = (b + y) / 2; d += `C${a},${m} ${x},${m} ${x},${y}`; } return d; };
  const all = curve(n - 1), done = cur ? curve(cur) : '', art = landmarks(), line = (d, c, w, more = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" ${more}/>`;
  box.style.height = H + 'px';
  // caminho: trilho de pedra escura; a parte vencida vira ouro aceso
  box.innerHTML = `<svg width="${W}" height="${H}" fill="none" stroke-linecap="round"><defs><filter id="glow" x="-20%" width="140%"><feGaussianBlur stdDeviation="7"/></filter></defs>`
    + line(all, '#04050d', 24, 'stroke-opacity=".38" transform="translate(0 7)"') + line(all, '#0c0e1d', 18, 'stroke-opacity=".82"') + line(all, '#8f93b5', 1.5, 'stroke-opacity=".28"')
    + (done && line(done, '#ffb84a', 16, 'stroke-opacity=".5" filter="url(#glow)"') + line(done, '#7b5018', 13) + line(done, '#e6b45c', 9.500) + line(done, '#fff1c4', 3, 'stroke-opacity=".9"')) + '</svg>'
    // paisagem: objetos de cada mundo flutuando do lado livre do caminho
    + pos.map(([x], i) => { const w = Math.floor(i / PER_WORLD), k = i % PER_WORLD; if (k % 2 === 0 && k !== 4) return ''; const right = x < W / 2, sz = [0, 128, 0, 104, 88, 138, 0, 112][k], far = Math.abs(x - W / 2) < W * 0.1; if (far) return ''; const cx = right ? Math.min(W - sz * 0.36, x + W * 0.52) : Math.max(sz * 0.36, x - W * 0.52); return `<img class="mark" src="${art[w][(k * 3 + w) % 4]}" alt="" style="left:${cx}px;top:${pos[i][1]}px;width:${sz}px;height:${sz}px;margin:${-sz / 2}px;animation-delay:${-i * 0.7}s">`; }).join('')
    + WORLDS.map((w, k) => { const got = save.stars.slice(k * PER_WORLD, (k + 1) * PER_WORLD).reduce((a, b) => a + (b || 0), 0), shut = k * PER_WORLD > unlocked(); return `<div class="sign ${shut ? 'shut' : ''}" style="top:${pos[k * PER_WORLD][1] + 98}px;--c1:${WCOL[k][0]};--c2:${WCOL[k][1]}"><h2><img src="${formIcons[0][w.el]}" alt=""><span>${w.name}<small><svg><use href="#i-star"/></svg>${got} de ${PER_WORLD * 3}</small></span></h2></div>`; }).join('')
    + pos.map(([x, y], i) => { const s = save.stars[i] || 0, w = Math.floor(i / PER_WORLD), lock = i > unlocked();
      return `<button class="node ${i === unlocked() ? 'now' : ''}" data-level="${i}" ${lock ? 'disabled' : ''} aria-label="Fase ${i + 1}${lock ? ' bloqueada' : `, ${s} estrelas`}" style="left:${x}px;top:${y}px;--c1:${WCOL[w][0]};background-image:url(${medals[lock ? 4 : w]})">${i + 1}${s ? `<span class="st">${[1, 2, 3].map((k) => star(k <= s)).join('')}</span>` : ''}</button>`; }).join('');
  $('#btn-next').textContent = unlocked() < n ? `Jogar fase ${cur + 1}` : 'Rejogar a última fase'; $('#btn-next').dataset.level = cur;
  $('#star-total').textContent = save.stars.reduce((a, b) => a + (b || 0), 0);
  const sc = $('#map-scroll'); sc.scrollTop = pos[cur][1] - innerHeight * 0.55;
  sc.onscroll = () => {
    if (screen !== 'map') return; // ocultar o mapa também dispara scroll
    const mid = sc.scrollTop + innerHeight * 0.55; let w = 0;
    WORLDS.forEach((_, k) => { if (mid < pos[k * PER_WORLD][1] + 130) w = k; });
    r.bg.scroll = sc.scrollTop / 1400; setWorld(w); $('#world-name').textContent = WORLDS[w].name;
  };
  sc.onscroll();
}

// ---------------------------------------------------------------- partida
const goalImg = (g) => `<img src="${icons[g.k]}" alt="${NAME[g.k]}">`;
// vitórias seguidas dão peças especiais no começo da próxima fase
const PERK = { h: ['line', 'Varredura'], b: ['bomb', 'Explosão'], p: ['prism', 'Prisma'] };
const perks = () => ['h', 'b', 'p'].slice(0, Math.min(save.streak, 3));
function lost() { if (save.streak) { save.streak = 0; persist(); } }
function intro(n) {
  const lv = LEVELS[n], b = new Board(lv), f = formsOf(n); setForms(f);
  dialog(`<h2>Fase ${n + 1}</h2><p class="sub">Objetivo em ${lv.moves} jogadas</p><div class="dgoals">${b.goals.map((g) => `<div>${goalImg(g)}<b>${g.n}</b><br>${NAME[g.k]}</div>`).join('')}</div><div class="forms">${f.map((k, e) => `<div><img src="${formIcons[k][e]}" alt=""><span>${FORMS[e][k]}</span></div>`).join('')}</div>${save.streak ? `<div class="perks"><b>${save.streak} ${save.streak > 1 ? 'vitórias seguidas' : 'vitória'}!</b><span>Você começa com</span>${perks().map((k) => `<img src="${icons[PERK[k][0]]}" alt="${PERK[k][1]}">`).join('')}</div>` : ''}${lv.learn ? recipe(lv.learn) : ''}${lv.tip ? `<p>${lv.tip}</p>` : ''}
    <div class="row"><button class="btn alt" data-do="back">Voltar</button><button class="btn" data-do="go">Jogar!</button></div>`, {
    go: () => { close(); start(n, b); }, back: () => { close(); if (screen !== 'map') show('map'); },
  });
}
function start(n, b) {
  b.gift(perks()); level = n; board = b; busy = true; finishing = false; fast = false; tool = null; idle = 0; seen = new Set();
  setForms(formsOf(n)); fx.warm(); show('game'); setWorld(Math.floor(n / PER_WORLD));
  $('#lvl').textContent = 'Fase ' + (n + 1); $('#goals').dataset.n = board.goals.length;
  $('#goals').innerHTML = board.goals.map((g) => `<div class="goal" data-k="${g.k}">${goalImg(g)}<b></b></div>`).join('');
  document.querySelectorAll('.score em').forEach((e, i) => { e.style.left = STAR_AT[i] + '%'; e.className = ''; });
  shown = { score: 0, goals: board.goals.map((g) => g.n), moves: board.moves }; $('#score').textContent = 0; $('#bar').style.width = 0;
  view.attach(board, TINT[Math.floor(n / PER_WORLD)]); refit(); hud(); tools();
  const me = board; view.wait(0.9).then(() => { if (board === me) busy = false; });
}
let shown = {};
// estrelas em posições fixas e barra interpolada entre elas
const STAR_AT = [32, 63, 94];
function barAt(v, s) {
  let v0 = 0, p0 = 0;
  for (let i = 0; i < 3; i++) { if (v < s[i]) return p0 + ((STAR_AT[i] - p0) * (v - v0)) / (s[i] - v0); v0 = s[i]; p0 = STAR_AT[i]; }
  return 100;
}
function hud() {
  if (!board) return;
  $('#moves').textContent = shown.moves; $('#orb').style.setProperty('--p', Math.max(0, shown.moves) / LEVELS[level].moves); $('.moves').classList.toggle('low', shown.moves <= 5 && !board.won());
  board.goals.forEach((g, i) => {
    const el = $('#goals').children[i], left = board.goalLeft(g);
    shown.goals[i] = left;
    el.lastElementChild.textContent = left || '✓'; el.classList.toggle('ok', !left);
  });
  const s = LEVELS[level].stars; $('#bar').style.width = barAt(board.score, s) + '%';
  document.querySelectorAll('.score em').forEach((e, i) => { if (board.score >= s[i] && !e.className) { e.className = 'on'; play('star', i); } });
}
function tools() {
  document.querySelectorAll('.boost').forEach((b) => { const n = save.boosters[b.dataset.boost]; b.lastElementChild.textContent = n; b.classList.toggle('empty', !n); b.classList.toggle('on', tool === b.dataset.boost); });
}
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
function banner(text, c, mini) { const s = document.createElement('span'); s.textContent = text; if (mini) { s.className = 'mini'; s.style.top = Math.max(4, view.py(0) - view.cs * 0.5 - 46) + 'px'; } if (c) s.style.setProperty('--c', c); $('#banner').replaceChildren(s); setTimeout(() => s.remove(), 1500); }

const FUSION = { '00': 'Inferno!', 11: 'Tsunami!', 22: 'Terremoto!', 33: 'Furacão!', '01': 'Vapor!', '02': 'Magma!', '03': 'Tornado de Fogo!', 12: 'Selva Viva!', 13: 'Nevasca!', 23: 'Tempestade de Areia!' };
const FURY = ['Fúria do Fogo!', 'Fúria da Água!', 'Fúria da Terra!', 'Fúria do Ar!'];
view.onBlast = (ev) => {
  if (ev.combo) { const [a, b] = ev.combo; slow = 0.32; if (a < 4 && b < 4) play('fusion', a, b); if (a === PRISM && b === PRISM) banner('Harmonia Total!', '#8a2bc0', true); else if (a === PRISM) banner(FURY[b], PCOL[b], true); else banner(FUSION[[a, b].sort().join('')], PCOL[a], true); }
};
view.onImpact = (t) => { slow = Math.max(slow, t); }; // o golpe pesa por um instante
view.onBonus = (n) => { shown.moves = board.moves; const b = $('#orb').getBoundingClientRect(); for (let i = 0; i < n * 3; i++) fx.comet(r.W / 2, view.py(board.h / 2), b.left + b.width / 2, b.top + b.height / 2, COLORS[i % 4], i ? null : () => { hud(); play('relic'); }, i * 0.05); banner(`Reação em cadeia: +${n}`, PCOL[5], true); };
view.onBanner = (t) => banner(t);
view.onGoal = hud;
// a energia do que foi coletado voa até o objetivo correspondente
view.onCollect = (k, x, y, c) => {
  const el = document.querySelector(`.goal[data-k="${k}"]`); if (!el || el.classList.contains('ok') && finishing) return;
  const b = el.querySelector('img').getBoundingClientRect();
  fx.comet(x, y, b.left + b.width / 2, b.top + b.height / 2, c, () => { play('collect'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); });
};
// o nome de cada reação aparece só na primeira vez em cada fase
let seen = new Set();
view.onReaction = (k) => { slow = Math.max(slow, 0.18); if (!seen.has(k)) { seen.add(k); banner(REACT[k][2] + '!', { burn: PCOL[0], shock: PCOL[3], steam: PCOL[1] }[k], true); } };
let slow = 0; // câmera lenta (s) no instante da fusão
view.onSpendMove = () => { shown.moves = Math.max(0, shown.moves - 1); hud(); };
view.onPopup = (x, y, pts, el) => { const d = document.createElement('div'); d.className = 'pop'; d.textContent = pts; d.style.cssText = `left:${x}px;top:${y}px;--c:${PCOL[el]}`; $('#pops').append(d); setTimeout(() => d.remove(), 950); };

let finishing = false, fast = false; // fast: um toque acelera a contagem final
async function runPhases(it) {
  const me = board; busy = true; let used = false;
  for (;;) {
    const { value, done } = it.next();
    if (done) { used = value; break; }
    if (value.k === 'swap' && value.ok && !tool) shown.moves = board.moves;
    if (value.k === 'blast') hud();
    await view.run(value);
    if (board !== me) return false; // saiu da fase no meio da animação
    hud();
  }
  idle = 0; return used;
}
async function turn(it) {
  const me = board, ok = await runPhases(it);
  if (board !== me) return false;
  if (board.won()) await win();
  else if (board.moves <= 0) { play('lose'); await view.wait(0.5); if (board === me) lose(); }
  else busy = false;
  return ok;
}
async function win() {
  // os efeitos começam na hora; o anúncio entra 2 s depois, por cima deles
  const me = board; finishing = true;
  for (let i = 0; i < 7; i++) view.at(i * 0.28, () => { play('firework'); fx.firework(r.W * (0.15 + Math.random() * 0.7), r.H * (0.12 + Math.random() * 0.4)); });
  const announced = view.wait(2).then(() => { banner('Fase vencida!', '#2c7a12'); play('win'); fx.confetti(r.W, r.H); return view.wait(1.3); });
  await Promise.all([runPhases(board.finale()), announced]);
  finishing = false; if (board !== me) return;
  const st = LEVELS[level].stars, got = Math.max(1, st.filter((s) => board.score >= s).length), first = !save.stars[level];
  save.stars[level] = Math.max(save.stars[level] || 0, got); save.best[level] = Math.max(save.best[level] || 0, board.score);
  let gift = '';
  if (first) { const k = ['hammer', 'wind', 'tide'][level % 3]; save.boosters[k]++; gift = `<p class="gift"><img src="${icons['t_' + k]}" alt="">Você ganhou 1 ${TOOL[k]}!</p>`; }
  save.streak = (save.streak || 0) + 1; persist(); fx.confetti(r.W, r.H); for (let i = 0; i < 6; i++) setTimeout(() => fx.firework(r.W * (0.15 + Math.random() * 0.7), r.H * (0.1 + Math.random() * 0.4)), i * 260);
  const lastLv = level === LEVELS.length - 1;
  dialog(`<h2>Fase ${level + 1} vencida!</h2><div class="dstars">${star(0).repeat(3)}</div><div class="total">${board.score.toLocaleString('pt-BR')}</div><p>${lastLv ? 'Você dominou os quatro elementos!' : `Recorde: ${save.best[level].toLocaleString('pt-BR')}`}</p>${gift}
    <div class="row"><button class="btn alt" data-do="map">Mapa</button>${lastLv ? '' : '<button class="btn" data-do="next">Próxima</button>'}</div>`, {
    map: () => { close(); show('map'); }, next: () => { show('map'); intro(level + 1); },
  });
  const stars = document.querySelectorAll('.dstars svg');
  for (let i = 0; i < got; i++) setTimeout(() => { stars[i].setAttribute('class', 'on'); play('star', i); }, 350 + i * 380);
}
function lose() {
  const again = () => { close(); start(level, new Board(LEVELS[level])); }, me = board;
  const left = `<div class="dgoals">${board.goals.filter((g) => board.goalLeft(g)).map((g) => `<div>${goalImg(g)}<b>${board.goalLeft(g)}</b></div>`).join('')}</div>`;
  // segunda chance, uma vez por partida: troca a ferramenta mais abundante por 5 jogadas
  const k = Object.keys(TOOL).sort((a, b) => save.boosters[b] - save.boosters[a])[0];
  if (!board.extra && save.boosters[k] > 0) {
    dialog(`<h2>Quase lá!</h2><p>As jogadas acabaram. Ainda faltava:</p>${left}<div class="deal"><span><img src="${icons['t_' + k]}" alt="">1 ${TOOL[k]}</span><i>→</i><b>+5 jogadas</b></div>
      <div class="row"><button class="btn alt" data-do="no">Sair</button><button class="btn" data-do="more">Continuar</button></div>`, {
      no: () => { lost(); over(); },
      more: () => { if (board !== me) return; close(); save.boosters[k]--; persist(); board.extra = true; board.moves += 5; shown.moves = board.moves; tools(); hud(); play('relic'); fx.rays(r.W / 2, 60, [1, 0.85, 0.5], r.W, 1.2); busy = false; idle = 0; },
    });
  } else { lost(); over(); }
  function over() { dialog(`<h2>Não foi desta vez</h2><p>Ainda faltava:</p>${left}<div class="row"><button class="btn alt" data-do="map">Mapa</button><button class="btn" data-do="again">De novo</button></div>`, { map: () => { close(); show('map'); }, again }); }
}

// ---------------------------------------------------------------- entrada
let down = null;
const stage = $('#stage');
async function trySwap(a, b) {
  view.selected = -1; idle = 0;
  if (tool === 'wind') { if (!board.movable(a) || !board.movable(b)) return; spend('wind'); await turn(board.play(a, b, true)); tool = null; tools(); return; }
  turn(board.play(a, b));
}
function spend(k) { save.boosters[k]--; persist(); document.querySelectorAll('.boost').forEach((b) => b.classList.remove('on')); $('#toast').classList.remove('on'); }
stage.addEventListener('pointerdown', (e) => {
  if (busy || !board) return;
  const i = view.cellAt(e.clientX, e.clientY); idle = 0; view.hint = null;
  if (i < 0 || board.cells[i].void) { view.selected = -1; return; }
  if (tool === 'hammer') { if (board.cells[i].piece?.type === 5) { toast('A relíquia não pode ser quebrada.'); return; } tool = null; spend('hammer'); tools(); play('boom', 2); fx.bomb(2, view.px(board.xy(i)[0]), view.py(board.xy(i)[1]), view.cs, 0.5); turn(board.smash(i)); return; }
  if (!board.movable(i)) { if (board.cells[i].fog || board.cells[i].blocker) { view.cells[i].hit = 0.7; play('bad'); } return; }
  if (view.selected >= 0 && board.adjacent(view.selected, i)) { trySwap(view.selected, i); return; }
  down = { i, x: e.clientX, y: e.clientY }; view.selected = i;
  try { stage.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético */ }
});
stage.addEventListener('pointermove', (e) => {
  if (!down || busy) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y, far = Math.max(Math.abs(dx), Math.abs(dy)) / view.cs;
  const [x, y] = board.xy(down.i), h = Math.abs(dx) > Math.abs(dy), j = board.idx(x + (h ? Math.sign(dx) : 0), y + (h ? 0 : Math.sign(dy))), i = down.i;
  if (far < 0.4) { if (j >= 0 && board.movable(j)) view.dragTo(i, j, far); else view.drag = null; return; }
  down = null; if (j >= 0 && board.movable(j)) trySwap(i, j); else { view.drag = null; view.selected = -1; play('bad'); }
});
for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, () => { down = null; if (!busy) view.drag = null; });

document.addEventListener('pointerdown', unlockAudio, true); document.addEventListener('pointerdown', () => { if (finishing) fast = true; }); document.addEventListener('click', unlockAudio, true);
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.closest('#dialog')) return; play('click');
  if (b.id === 'btn-play') { show('map'); const n = unlocked(); if (n && n < LEVELS.length) intro(n); }
  else if (b.dataset.level) intro(+b.dataset.level);
  else if (b.dataset.act === 'title') { show('title'); }
  else if (b.dataset.act === 'settings' || b.dataset.act === 'pause') settings();
  else if (b.dataset.boost) {
    const k = b.dataset.boost; if (busy) return; view.selected = -1;
    if (tool === k) { tool = null; $('#toast').classList.remove('on'); tools(); return; }
    if (!save.boosters[k]) { toast('Acabou! Vença fases novas para ganhar mais.'); return; }
    if (k === 'tide') { tool = null; spend('tide'); tools(); turn(board.shuffle()); return; }
    tool = k; tools(); toast(k === 'hammer' ? 'Martelo de Pedra: toque na casa que quer quebrar.' : 'Mão do Vento: troque duas peças vizinhas sem gastar jogada.');
  }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && screen === 'game' && $('#veil').hidden) settings(); });

// ---------------------------------------------------------------- laço principal
function refit() { r.resize(); if (screen === 'game' && board) view.layout(stage.getBoundingClientRect()); }
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { refit(); if (screen === 'map') buildMap(); }, 80); });
document.addEventListener('contextmenu', (e) => e.preventDefault());

// abertura: os quatro elementos em órbita do cristal, cada um soltando a própria matéria
function drawTitle(S, t) {
  const wide = r.W > r.H, cx = r.W / 2, cy = r.H * 0.5, R = Math.min(r.W * 0.36, r.H * 0.24, 260), sz = Math.min(wide ? r.H * 0.34 : r.W * 0.36, 220);
  // em pé: órbita em volta do cristal; deitado: dois de cada lado do título
  const o = [0, 1, 2, 3].map((e) => { const a = t * 0.4 + (e * Math.PI) / 2, bob = Math.sin(t * 1.3 + e * 2) * 5; return wide ? { e, x: cx + [-0.39, -0.26, 0.26, 0.39][e] * r.W, y: r.H * [0.42, 0.7, 0.7, 0.42][e] + bob, z: 0.5 } : { e, x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.4 + bob, z: Math.sin(a) }; }).sort((a, b) => a.z - b.z);
  const sp = (k, x, y, s, l) => S.add(x, y, s, s, r.big[k], l, l, l, 1), orb = () => sp(0, cx, cy + Math.sin(t * 1.4) * 6, sz * 1.25, 1);
  let mid = false;
  for (const p of o) {
    if (!mid && !wide && p.z > 0) { orb(); mid = true; }
    sp(p.e + 1, p.x, p.y, sz * (0.84 + 0.22 * p.z), 0.86 + 0.14 * p.z);
    if (Math.random() < 0.07) fx.pop(p.e, p.x, p.y, sz * 0.3, 0.12);
  }
}

let prev = performance.now(), acc = 0, frames = 0, titleT = 0, titleSet = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - prev) / 1000; prev = now; let dt = Math.min(raw, 0.05);
  if (slow > 0) { slow -= dt; dt *= 0.4; }
  // se o aparelho não acompanha, reduz resolução e partículas
  if (raw < 0.25) { acc += raw; if (++frames === 80) { const ms = (acc / frames) * 1000; if (ms > 23 && r.quality > 0.5) { r.quality = Math.max(0.5, r.quality - 0.18); fx.density = Math.max(0.45, fx.density - 0.18); refit(); } acc = frames = 0; } }
  if (finishing && fast) dt = Math.min(dt * 2.6, 0.06);
  const paused = screen === 'game' && !$('#veil').hidden && !finishing && busy;
  if (!paused) view.update(dt);
  const b = r.bg; if (b.m > 0) { b.m += dt * 1.4; if (b.m >= 1) { b.a = b.b; b.m = 0; } }
  if (screen === 'title') { b.scroll += dt * 0.03; titleT += dt; if (titleT > 9) { titleT = 0; setWorld((world + 1) % 4); setForms(formsOf(++titleSet % SET_COUNT)); } }
  fx.ambient(world, dt, r.W, r.H); fx.update(dt);
  if (board && !busy && $('#veil').hidden) {
    idle += dt;
    if (idle > 6 && !view.hint && !tool) { const m = board.possibleMoves().map((x) => [evaluate(board, x), x]).sort((p, q) => q[0] - p[0])[0]; if (m) view.hint = m[1].map((i) => board.cells[i].piece.id); }
  }
  if (board) { const s = $('#score'), v = shown.score + Math.ceil((board.score - shown.score) * 0.18); if (v !== shown.score) { shown.score = v; s.textContent = v.toLocaleString('pt-BR'); } }
  r.showBig = screen === 'title';
  r.render(dt, (S, A, G, flush) => { if (r.showBig) { drawTitle(S, r.time); flush('big'); } view.draw(S); fx.draw(A, G); });
}
document.body.dataset.screen = 'title'; titleInfo(); refit(); setWorld(0, true);
// começa com o cenário já na tela (ou segue sem ele se a rede demorar); os outros vêm em seguida
Promise.race([r.plate(0).ready, new Promise((ok) => setTimeout(ok, 2500))]).then(() => { requestAnimationFrame(frame); r.plate(0).ready.then(() => [1, 2, 3].reduce((p, w) => p.then(() => r.plate(w).ready), Promise.resolve())); });

// Gancho de testes (npm run dev): não existe na versão publicada
if (import.meta.env.DEV) window.__magics = { r, fx, view, save, start: (n) => { close(); start(n, new Board(LEVELS[n])); }, get board() { return board; }, get busy() { return busy; }, turn: (it) => turn(it), play, applyVolumes };
