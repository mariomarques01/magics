import { stage as kit, ICONS, STILLS } from './stage.js';
import { guard } from './boot.js';
import { Effects, COLORS } from './gfx/effects.js';
import { BoardView } from './view.js';
import { FLOOR, governor } from './gfx/quality.js';
import { Board, CHARGE, ELEMENTS, PRISM } from './core/board.js';
import { LEVELS, WORLDS, PER_WORLD, chapterOf, chapterStart, chapterEnd } from './core/levels.js';
import { dayKey, addDays, weekday, weekKey, weekLeft, dailyOf, dailyBoard, winDaily, streakNow, eventOf, addWeek, STEPS } from './core/daily.js';
import { toCode, fromCode } from './core/merge.js';
import * as cloud from './cloud.js';
import { CLOUD } from './config.js';
import * as os from './platform.js';
import * as pwa from './pwa.js';
import { earned } from './core/achievements.js';
import { FORMS, formsOf, isMat, kinOf, namesOf, SET_COUNT } from './core/forms.js';
import { evaluate } from './core/bot.js';
import { guide, serves } from './core/guide.js';
import { save, persist, persistLocal, unlocked, absorb, onSave } from './save.js';
import { unlockAudio, applyVolumes, setMusicWorld, setScene, setSoundForms, play } from './audio.js';

const $ = (s) => document.querySelector(s);
const ui = $('#ui');

const r = kit.r; // pronto desde a tela de carregamento
const gov = governor(save.quality + 0.09, navigator.deviceMemory <= 3 ? 0.8 : 1); r.quality = gov.q;
const fx = new Effects(r), view = new BoardView(r, fx);

const icons = {};
for (const [k, t] of Object.entries(ICONS)) icons[k] = r.icon(t);
// ícones das formas de cada elemento
const formIcons = [0, 1, 2, 3].map((f) => { r.setForms([f, f, f, f]); return ELEMENTS.map((_, e) => r.icon(e + '_0')); });
const NAME = { fire: 'Fogo', water: 'Água', earth: 'Terra', air: 'Ar', ice: 'Gelo', stone: 'Pedra', lava: 'Lava', fog: 'Névoa', rune: 'Runa', relic: 'Relíquia', seal: 'Selo' };
const EVN = { ...NAME };
let forms = [0, 0, 0, 0];
function setForms(f) { forms = f; r.setForms(f); fx.forms = kinOf(f); fx.mat = f.map((_, e) => isMat(f, e)); setSoundForms(f); const N = namesOf(f); ELEMENTS.forEach((k, e) => { icons[k] = formIcons[f[e]][e]; NAME[k] = N[e]; }); }
setForms(forms);
// ferramentas e cenas do mapa usam os mesmos objetos do jogo, em tamanho grande
for (const [k, n, f] of STILLS) { icons['t_' + k] = r.still(n, 176, f); document.querySelector(`[data-boost=${k}] img`).src = icons['t_' + k]; }
const medals = [0, 1, 2, 3, 4].map((k) => r.still('medal' + k, 200));
let marks = null;
const landmarks = () => (marks ??= [['2_0', '2_1', '2_2', '3_0'], ['1_0', '1_1', '1_2', 'ice1'], ['3_0', '3_1', '3_2', '2_0'], ['0_0', '0_1', '0_2', 'relic']].map((l) => l.map((n) => { const f = +n[2] || 0; return r.still(/^\d/.test(n) ? n[0] + '_0' : n, 340, [f, f, f, f]); })));
const TOOL = { hammer: 'Martelo de Pedra', wind: 'Mão do Vento', tide: 'Maré' };
const WCOL = [['#5fae5a', '#123d2c'], ['#3f93d8', '#0b2a63'], ['#9d8be0', '#352766'], ['#d8622c', '#4d1218']];
const TINT = [['rgba(10,30,28,.84)', 'rgba(150,230,150,.09)'], ['rgba(6,18,50,.84)', 'rgba(120,200,255,.09)'], ['rgba(34,26,72,.82)', 'rgba(225,215,255,.09)'], ['rgba(30,8,22,.86)', 'rgba(255,150,90,.08)']];
const PCOL = ['#e0480c', '#1a6fe0', '#2f9a35', '#8265e0', '#b07a1c', '#c08a24'];
const star = (on) => `<svg class="${on ? 'on' : 'off'}"><use href="#i-star"/></svg>`;

// lv: fase em jogo; day: data, quando é o desafio do dia
let lv = LEVELS[0], day = null, moveLog = [];
let screen = 'title', level = 0, board = null, busy = false, tool = null, idle = 0, world = 0;

// ---------------------------------------------------------------- telas
function show(name) {
  screen = name;
  for (const s of ['title', 'map', 'game']) $('#' + s).hidden = s !== name;
  document.body.dataset.screen = name; setScene(name === 'game' ? 'game' : 'menu');
  if (name !== 'game') { if (board) wipe(); view.detach(); board = null; }
  if (name === 'map') buildMap(); if (name === 'title') { backdrop(4, 0); titleInfo(); pwa.update(); }
}
const wipe = () => { fx.clear(); slow = 0; $('#banner').replaceChildren(); $('#pops').replaceChildren(); }; // a festa de uma partida não invade a próxima
function titleInfo() {
  const n = unlocked(), t = save.stars.reduce((a, b) => a + (b || 0), 0); $('#btn-install').hidden = !pwa.canInstall();
  $('#btn-play').textContent = n ? 'Continuar' : 'Jogar!';
  $('#title-info').innerHTML = n ? `${n < LEVELS.length ? `Fase ${n + 1} · ${WORLDS[chapterOf(n)].name}` : 'Todas as fases vencidas'}<span><svg><use href="#i-star"/></svg>${t} de ${LEVELS.length * 3}</span>` : '';
}
function setWorld(w, instant) { // w: capítulo
  const { w: sc, mood, plate } = WORLDS[w]; setMusicWorld(sc); document.body.style.setProperty('--w1', WCOL[sc][0]); document.body.style.setProperty('--w2', WCOL[sc][1]);
  world = w; backdrop(plate, mood, instant); if (WORLDS[w + 1]) r.plate(WORLDS[w + 1].plate); // o próximo já vai chegando
}
let scene = 0;
function backdrop(sc, mood, instant) { // troca o cenário aos poucos; 4 é o santuário da abertura
  const b = r.bg, P = r.plate(sc), ask = ++scene; if (!instant && (b.m > 0 ? b.b : b.a) === sc && (b.m > 0 ? b.nb : b.na) === mood) return;
  if (!instant && !P.ok) { P.ready.then(() => ask === scene && backdrop(sc, mood)); return; } // só troca quando a imagem chegou
  if (instant) { b.a = b.b = sc; b.na = b.nb = mood; b.m = 0; } else { if (b.m > 0.5) { b.a = b.b; b.na = b.nb; } b.b = sc; b.nb = mood; b.m = 0.001; }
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
  [['sup0'], 'Junte 6 ou mais, em qualquer formato: nasce a peça suprema do elemento. Troque-a com qualquer vizinha!'],
  [['fire', 'ice'], 'O Fogo derrete duas camadas de gelo.'], [['earth', 'stone'], 'A Terra quebra duas camadas de pedra.'], [['water', 'lava'], 'A Água apaga a lava na hora.'], [['air', 'fog'], 'O Ar ao lado sopra a névoa.'],
  [['seal0', 'seal1'], 'Cada selo só se abre com o próprio elemento ao lado.'],
];
const HELP_LIVE = [...HELP.slice(0, 4), [['spirit'], 'Junte um quadrado de 4: nasce uma essência. Combinada, ela se solta e vai até o que falta para vencer.'], [['fire'], 'Poder: destruir peças enche o medalhão do elemento. Cheio, toque nele e na casa que quer explodir.'], [['relic'], 'Peça radiante: combine antes que a contagem acabe e ganhe meio poder.']];
function helpDialog(back) {
  const at = screen === 'game' && !day ? level : unlocked(), list = [...HELP_LIVE, ...(at < PER_WORLD && !day ? [HELP[5]] : HELP.slice(4))];
  dialog(`<h2>Como jogar</h2><div class="help">${list.map(([i, t]) => `<div><span style="width:${i.length * 42}px">${i.map((k) => `<img src="${icons[k]}" alt="">`).join('')}</span>${t}</div>`).join('')}</div><p>Troque dois especiais entre si para uma fusão!</p><div class="row"><button class="btn" data-do="ok">Entendi</button></div>`, { ok: back });
}
function settings() {
  const inGame = screen === 'game';
  const tog = (k, n) => `<button class="tog" data-do="${k}" aria-pressed="${save[k]}">${n}<i></i></button>`;
  const flip = (k) => (b) => { save[k] = !save[k]; b.setAttribute('aria-pressed', save[k]); applyVolumes(); lighten(); persistLocal(); };
  dialog(`<h2>${inGame ? 'Pausa' : 'Opções'}</h2>${tog('sound', 'Efeitos sonoros')}${tog('music', 'Música')}${os.mobile ? tog('buzz', 'Vibração') : ''}${tog('light', 'Efeitos leves')}<button class="tog" data-do="help">Como jogar<i></i></button>${inGame ? '' : `<button class="tog" data-do="data">Meu progresso<i></i></button>${pwa.canInstall() ? '<button class="tog" data-do="install">Instalar jogo<i></i></button>' : ''}${os.kind === 'steam' ? '<button class="tog" data-do="exit">Sair do jogo<i></i></button>' : ''}`}
    <div class="row">${inGame ? '<button class="btn alt" data-do="quit">Sair</button>' : ''}<button class="btn" data-do="ok">${inGame ? 'Continuar' : 'Fechar'}</button></div>`, {
    sound: flip('sound'), music: flip('music'), light: flip('light'), buzz: flip('buzz'), exit: os.quit, install: () => { close(); pwa.install(installGuide); }, data: progressDialog, help: () => helpDialog(settings), ok: close, quit: () => { close(); gaveUp(); show('map'); },
  });
}
function installGuide() {
  dialog('<h2>Instalar no iPhone</h2><ol class="howto"><li>Toque em <b>Compartilhar</b> no navegador.</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Confirme em <b>Adicionar</b>.</li></ol><p>O jogo instalado pode começar do zero. Para levar seu progresso, copie o código em Opções, Meu progresso.</p><div class="row"><button class="btn" data-do="ok">Entendi</button></div>', { ok: close });
}
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toastTop(done); } catch { dialog(`<h2>Copie o texto</h2><textarea readonly>${text}</textarea><div class="row"><button class="btn" data-do="ok">Fechar</button></div>`, { ok: close }); $('#dialog textarea').select(); }
}
function progressDialog() {
  const canLink = cloud.on && os.hasGoogle(CLOUD.google);
  dialog(`<h2>Meu progresso</h2><p>${cloud.on ? 'Seu progresso é salvo na nuvem. ' + (canLink ? 'Entre com o Google para recuperá-lo em outro aparelho.' : 'Para levar a outro aparelho, guarde o código.') : 'O progresso fica neste aparelho. Guarde o código para levar a outro.'}</p>
    ${canLink ? `<button class="tog" data-do="mail">${cloud.email() ? 'Conta Google vinculada' : 'Entrar com o Google'}<i></i></button>` : ''}${cloud.on ? '<button class="tog" data-do="del">Apagar dados da nuvem<i></i></button>' : ''}<button class="tog" data-do="out">Copiar código<i></i></button><button class="tog" data-do="in">Usar um código<i></i></button><button class="tog" data-do="rep">Copiar relatório de teste<i></i></button>
    <div class="row"><button class="btn" data-do="ok">Voltar</button></div>`, {
    out: () => copy(toCode(save), 'Código copiado.'), rep: () => copy(report(), 'Relatório copiado.'), ok: settings, mail: googleLink,
    del: () => dialog('<h2>Apagar da nuvem?</h2><p>Remove sua conta, pontuações e registro de compras do servidor. O progresso deste aparelho continua aqui.</p><p id="err"></p><div class="row"><button class="btn" data-do="no">Manter</button><button class="btn alt" data-do="yes">Apagar</button></div>', { no: progressDialog, yes: async () => { let ok = await cloud.erase(); if (ok === 'login') { const t = await os.google(CLOUD.google); ok = !!t && await cloud.erase(t); } if (ok === true) { close(); toastTop('Dados apagados da nuvem.'); } else $('#err').textContent = 'Não foi possível agora. Tente de novo.'; } }),
    in: () => { dialog(`<h2>Usar um código</h2><p>Nada se perde: ficam os melhores resultados dos dois.</p><textarea placeholder="Cole aqui" aria-label="Código"></textarea><p id="err"></p><div class="row"><button class="btn alt" data-do="no">Voltar</button><button class="btn" data-do="go">Usar</button></div>`, { no: progressDialog, go: () => { const s = fromCode($('#dialog textarea').value); if (!s) { $('#err').textContent = 'Código inválido. Confira se copiou inteiro.'; return; } absorb(s); persist(); close(); show(screen); toastTop('Progresso recuperado.'); } }); },
  });
}
async function googleLink() {
  if (cloud.email()) return toastTop('Conta Google já vinculada.');
  const token = await os.google(CLOUD.google); if (!token) return;
  if (await cloud.linkGoogle(token)) { close(); show(screen); toastTop('Conta Google vinculada.'); } else toastTop('Não foi possível agora. Tente de novo.');
}
// medições para o teste com jogadores: desempenho e dificuldade, sem dados pessoais
const perf = { ms: 16.7, worst: 0, drops: 0 };
function report() {
  const g = r.gl, e = g.getExtension('WEBGL_debug_renderer_info'), L = Object.entries(save.stats).sort((a, b) => a[0] - b[0]);
  return [`Magics · relatório de teste ${dayKey()}`, `Tela ${innerWidth}x${innerHeight} de ${window.screen.width}x${window.screen.height}, fundo ${r.H} (x${devicePixelRatio}) · ${e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'GPU não informada'}`, `Navegador ${navigator.userAgent}`,
    `Quadros por segundo: ${Math.round(1000 / perf.ms)} em média, ${perf.worst ? Math.round(1000 / perf.worst) : '-'} no pior trecho · qualidade ${Math.round(r.quality * 100)}% · efeitos leves ${save.light ? 'sim' : 'não'}`,
    `Fases vencidas: ${unlocked()} · sequência diária ${save.daily.streak}`, 'Fase: tentativas / vitórias / jogadas que sobraram', ...L.map(([k, [t, w, m]]) => `${+k + 1}: ${t} / ${w} / ${w ? (m / w).toFixed(1) : '-'}`)].join('\n');
}
function lighten() { r.light = save.light; fx.density = save.light ? 0.5 : 0.45 + 0.55 * ((r.quality - FLOOR) / (1 - FLOOR)); document.body.classList.toggle('light', save.light); r.scene = r.scene && (r.free(r.scene), null); refit(); }

function buildMap() {
  const GAP = 104, n = LEVELS.length, open = unlocked(), cur = Math.min(open, n - 1), box = $('#map-in'), C = WORLDS.length;
  const W = Math.min(innerWidth, 520), safe = parseFloat(getComputedStyle($('.map-foot')).paddingBottom) - 18 || 0, H = 190 + n * GAP + C * 110 + 110 + safe; // safe: margem do aparelho embaixo
  const pos = LEVELS.map((_, i) => [W / 2 + Math.sin(i * 0.95) * W * 0.29, H - 130 - safe - i * GAP - (chapterOf(i) + 1) * 110]);
  const curve = (from, to) => { let d = `M${pos[from]}`; for (let i = from + 1; i <= to; i++) { const [a, b] = pos[i - 1], [x, y] = pos[i], m = (b + y) / 2; d += `C${a},${m} ${x},${m} ${x},${y}`; } return d; };
  const art = landmarks(), line = (d, c, w, more = '') => `<path d="${d}" stroke="${c}" stroke-width="${w}" ${more}/>`;
  box.style.height = H + 'px';
  // cada capítulo é uma seção própria: o navegador só desenha as que estão perto da tela
  box.innerHTML = WORLDS.map((w, k) => {
    const s = chapterStart(k), e = chapterEnd(k), T = e < n ? pos[e][1] + 150 : 0, B = k ? pos[s][1] + 150 : H, f = Math.max(0, s - 1), all = curve(f, Math.min(n - 1, e)), done = cur > f ? curve(f, Math.min(cur, e)) : '';
    const got = save.stars.slice(s, e).reduce((a, b) => a + (b || 0), 0), shut = s > open, col = WCOL[w.w];
    // caminho: trilho de pedra escura; a parte vencida vira ouro aceso
    let h = `<section style="top:${T}px;height:${B - T}px;contain-intrinsic-size:${W}px ${B - T}px"><svg width="${W}" height="${B - T}" viewBox="0 ${T} ${W} ${B - T}" fill="none" stroke-linecap="round">`
      + line(all, '#04050d', 24, 'stroke-opacity=".38" transform="translate(0 7)"') + line(all, '#0c0e1d', 18, 'stroke-opacity=".82"') + line(all, '#8f93b5', 1.5, 'stroke-opacity=".28"')
      + (done && line(done, '#ffb84a', 32, 'stroke-opacity=".1"') + line(done, '#ffb84a', 23, 'stroke-opacity=".2"') + line(done, '#7b5018', 13) + line(done, '#e6b45c', 9.5) + line(done, '#fff1c4', 3, 'stroke-opacity=".9"')) + '</svg>';
    h += `<div class="sign ${shut ? 'shut' : ''}" style="top:${pos[s][1] + 98 - T}px;--c1:${col[0]};--c2:${col[1]}"><h2><img src="${formIcons[(k >> 2) % 3][w.el]}" alt=""><span>${w.name}<small><svg><use href="#i-star"/></svg>${got} de ${(e - s) * 3}</small></span></h2></div>`;
    for (let i = s; i < e; i++) {
      const [x, y] = pos[i], j = (i - s) % PER_WORLD, sz = [0, 128, 0, 104, 88, 138, 0, 112][j];
      // paisagem: objetos do lugar flutuando do lado livre do caminho
      if (sz && Math.abs(x - W / 2) >= W * 0.1) { const cx = x < W / 2 ? Math.min(W - sz * 0.36, x + W * 0.52) : Math.max(sz * 0.36, x - W * 0.52); h += `<img class="mark" src="${art[w.w][(j * 3 + k) % 4]}" alt="" style="left:${cx}px;top:${y - T}px;width:${sz}px;height:${sz}px;margin:${-sz / 2}px;animation-delay:${-i * 0.7}s">`; }
      const st = save.stars[i] || 0, lock = i > open;
      h += `<button class="node ${i === open ? 'now' : ''}" data-level="${i}" ${lock ? 'disabled' : ''} aria-label="Fase ${i + 1}${lock ? ' bloqueada' : `, ${st} estrelas`}" style="left:${x}px;top:${y - T}px;--c1:${col[0]};background-image:url(${medals[lock ? 4 : w.w]})">${i + 1}${st ? `<span class="st">${[1, 2, 3].map((q) => star(q <= st)).join('')}</span>` : ''}</button>`;
    }
    return h + '</section>';
  }).join('');
  $('#btn-next').textContent = open < n ? `Jogar fase ${cur + 1}` : 'Rejogar a última'; $('#btn-next').dataset.level = cur;
  $('#star-total').textContent = save.stars.reduce((a, b) => a + (b || 0), 0);
  // desafio e evento aparecem depois das primeiras fases
  const today = dayKey(), more = open >= DAILY_FROM, ev = eventOf(today); for (const id of ['#btn-daily', '#btn-event']) $(id).hidden = !more;
  if (more) { $('#btn-daily img').src = icons.prism; $('#btn-daily').classList.toggle('new', !save.daily.best[today]); $('#btn-event img').src = formIcons[0][ELEMENTS.indexOf(ev.el)]; }
  const sc = $('#map-scroll'); sc.scrollTop = pos[cur][1] - innerHeight * 0.55;
  sc.onscroll = () => {
    if (screen !== 'map') return; // ocultar o mapa também dispara scroll
    const mid = sc.scrollTop + innerHeight * 0.55; let w = 0;
    WORLDS.forEach((_, k) => { if (mid < pos[chapterStart(k)][1] + 130) w = k; });
    r.bg.scroll = sc.scrollTop / 1400; setWorld(w); if ($('#world-name').textContent !== WORLDS[w].name) $('#world-name').textContent = WORLDS[w].name;
  };
  sc.onscroll();
}

// ---------------------------------------------------------------- desafio do dia, evento e recordes
const DAILY_FROM = 5, num = (v) => v.toLocaleString('pt-BR'), dateBR = (k) => k.slice(8) + '/' + k.slice(5, 7);
const giveAll = (list) => { for (const k of list) save.boosters[k]++; return list.length ? `<p class="gift">${list.map((k) => `<img src="${icons['t_' + k]}" alt="${TOOL[k]}">`).join('')}Você ganhou ${list.length > 1 ? `${list.length} ferramentas` : `1 ${TOOL[list[0]]}`}!</p>` : ''; };
function dailyDialog() {
  const today = dayKey(), { lv: l } = dailyOf(today), b = dailyBoard(today), first = weekKey(today), best = save.daily.best[today], n = streakNow(save.daily, today); setForms(formsOf(dailyOf(today).index, l));
  const week = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => { const k = addDays(first, i); return `<div class="${save.daily.best[k] ? 'won' : ''} ${k === today ? 'today' : ''}"><small>${d}</small><svg><use href="#i-star"/></svg></div>`; }).join('');
  dialog(`<h2>Desafio do dia</h2><p class="sub">${dateBR(today)}, igual para todos</p><div class="week">${week}</div><p>${n ? `<b>${n} ${n > 1 ? 'dias seguidos' : 'dia'}.</b> ` : ''}Prêmio extra no 3º e no 7º dia seguido.</p><div class="dgoals">${b.goals.map((g) => `<div>${goalImg(g)}<b>${g.n}</b><br>${NAME[g.k]}</div>`).join('')}</div>${best ? `<p>Seu recorde hoje: <b>${num(best)}</b></p>` : `<p>${l.moves} jogadas, sem ferramentas. Tente quantas vezes quiser.</p>`}
    <div class="row"><button class="btn alt" data-do="rank">Ranking</button><button class="btn" data-do="go">Jogar!</button></div><button class="link" data-do="back">Voltar ao mapa</button>`, { go: () => { close(); start(-1, dailyBoard(dayKey()), dayKey()); }, rank: () => rankDialog(dailyDialog), back: close });
}
async function rankDialog(back) {
  const today = dayKey(), rows = Object.entries(save.daily.best).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const mine = rows.length ? `<ol class="rank">${rows.map(([k, v]) => `<li class="${k === today ? 'me' : ''}"><span>${k === today ? 'Hoje' : dateBR(k)}</span><b>${num(v)}</b></li>`).join('')}</ol>` : '<p>Vença o desafio do dia para marcar seu primeiro recorde.</p>';
  const draw = (all) => dialog(`<h2>${cloud.ranked ? 'Ranking de hoje' : 'Seus recordes'}</h2>${all}${cloud.ranked ? `<p class="sub">Seus melhores dias</p>` : ''}${mine}<div class="row">${save.daily.best[today] ? '<button class="btn alt" data-do="share">Desafiar amigos</button>' : ''}<button class="btn" data-do="ok">Voltar</button></div>`, { ok: back, share: () => share(save.daily.best[today]) });
  if (!cloud.ranked) return draw('');
  draw('<p id="top">Carregando…</p>'); const top = await cloud.top(today), el = $('#top'); if (!el) return;
  if (!top) { el.textContent = 'Sem conexão agora. Tente mais tarde.'; return; }
  if (!top.length) { el.textContent = 'Ninguém pontuou ainda. Seja o primeiro nome da lista!'; return; }
  const ol = document.createElement('ol'); ol.className = 'rank'; top.forEach((t, i) => { const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b'); s.textContent = `${i + 1}. ${t.name}`; b.textContent = num(t.score); if (t.me) li.className = 'me'; li.append(s, b); ol.append(li); }); el.replaceWith(ol);
}
async function share(score) {
  const n = streakNow(save.daily, dayKey()), text = `Fiz ${num(score)} pontos no desafio de hoje do Magics${n > 1 ? `, no meu ${n}º dia seguido` : ''}. O tabuleiro é igual para todos: consegue mais?`;
  if (!(await os.share(text))) copy(`${text} ${os.siteUrl()}`, 'Texto copiado.');
}
function eventDialog() {
  const today = dayKey(), ev = eventOf(today), w = save.week.id === weekKey(today) ? save.week : { pts: 0, got: 0 }, max = STEPS[STEPS.length - 1][0], left = weekLeft(today), next = STEPS[w.got];
  dialog(`<h2>${ev.name}</h2><p>Cada peça de ${EVN[ev.el]} destruída vale 1 ponto, em qualquer fase.</p><div class="total">${num(w.pts)}</div><div class="track"><i style="width:${Math.min(100, (w.pts / max) * 100)}%"></i></div>
    <div class="steps">${STEPS.map(([p, g], i) => `<div class="${i < w.got ? 'won' : ''}"><span>${g.map((k) => `<img src="${icons['t_' + k]}" alt="${TOOL[k]}">`).join('')}</span><b>${i < w.got ? '✓' : num(p)}</b></div>`).join('')}</div>
    <p>${next ? `Faltam ${num(next[0] - w.pts)} para o próximo prêmio.` : 'Você levou todos os prêmios!'} ${left > 1 ? `Termina em ${left} dias.` : 'Termina hoje.'}</p><div class="row"><button class="btn" data-do="ok">Fechar</button></div>`, { ok: close });
}
// soma ao evento o que foi destruído desde a última contagem
function bank() {
  if (!board || !save.stars[DAILY_FROM - 1]) return ''; const today = dayKey(), n = board.count[eventOf(today).el], add = n - (board.banked || 0); board.banked = n;
  return giveAll(addWeek(save.week, today, add)).replace('Você ganhou', 'Evento da semana:').replace('!<', '<');
}

// ---------------------------------------------------------------- partida
const goalImg = (g) => `<img src="${icons[g.k]}" alt="${NAME[g.k]}">`;
// vitórias seguidas dão peças especiais no começo da próxima fase
const PERK = { h: ['line', 'Varredura'], b: ['bomb', 'Explosão'], p: ['prism', 'Prisma'] };
const perks = () => ['h', 'b', 'p'].slice(0, Math.min(save.streak, 3));
function lost() { // derrota: encerra a sequência e conta para a ajuda
  bank(); if (!day) { save.streak = 0; save.fails[level] = (save.fails[level] || 0) + 1; } persist();
}
const gaveUp = () => { if (board && board.moves < board.total) lost(); };
// ajuda discreta para quem empaca: jogadas a mais depois de 3 e de 6 derrotas na mesma fase
const helpOf = (n) => ((save.fails[n] || 0) >= 6 ? 5 : (save.fails[n] || 0) >= 3 ? 3 : 0);
const boardOf = (n) => new Board({ ...LEVELS[n], moves: LEVELS[n].moves + helpOf(n) });
function intro(n) {
  const lv = LEVELS[n], b = boardOf(n), more = helpOf(n), f = formsOf(n); setForms(f);
  dialog(`<h2>${lv.name ?? `Fase ${n + 1}`}</h2><p class="sub">${lv.name ? `Fase ${n + 1} · ` : ''}Objetivo em ${b.moves} jogadas</p><div class="dgoals">${b.goals.map((g) => `<div>${goalImg(g)}<b>${g.n}</b><br>${NAME[g.k]}</div>`).join('')}</div><div class="forms">${f.map((k, e) => `<div><img src="${formIcons[k][e]}" alt=""><span>${FORMS[e][k]}</span></div>`).join('')}</div>${more ? `<div class="perks"><b>+${more} jogadas</b><span>Um reforço para você passar desta fase</span></div>` : ''}${save.streak ? `<div class="perks"><b>${save.streak} ${save.streak > 1 ? 'vitórias seguidas' : 'vitória'}!</b><span>Você começa com</span>${perks().map((k) => `<img src="${icons[PERK[k][0]]}" alt="${PERK[k][1]}">`).join('')}</div>` : ''}${lv.tip ? `<p>${lv.tip}</p>` : ''}
    <div class="row"><button class="btn alt" data-do="back">Voltar</button><button class="btn" data-do="go">Jogar!</button></div>`, {
    go: () => { close(); start(n, b); }, back: () => { close(); if (screen !== 'map') show('map'); },
  });
}
const stat = () => (save.stats[level] ??= [0, 0, 0]);
function start(n, b, date = null) {
  day = date; tip = null; full = 0; lv = day ? dailyOf(day).lv : LEVELS[n]; moveLog = []; if (!day) b.gift(perks()); level = n; board = b; b.total = b.moves; if (!day) { stat()[0]++; persistLocal(); }
  const chapter = day ? dailyOf(day).chapter : chapterOf(n); $('#tools').classList.toggle('only', !!day);
  busy = true; finishing = false; fast = false; tool = null; idle = 0;
  setForms(formsOf(day ? dailyOf(day).index : n, lv)); wipe(); fx.warm(); show('game'); setWorld(chapter);
  $('#lvl').textContent = day ? 'Desafio do dia' : 'Fase ' + (n + 1); $('#goals').dataset.n = board.goals.length;
  $('#goals').innerHTML = board.goals.map((g) => `<button class="goal" data-k="${g.k}" aria-label="${NAME[g.k]}: ver onde">${goalImg(g)}<b></b></button>`).join(''); focus = null; stepKey = '';
  $('#powers').hidden = !board.power; document.querySelectorAll('.power').forEach((b, e) => { b.firstElementChild.src = formIcons[forms[e]][e]; b.style.setProperty('--c', PCOL[e]); });
  document.querySelectorAll('.score em').forEach((e, i) => { e.style.left = STAR_AT[i] + '%'; e.className = ''; });
  shown = { score: 0, goals: board.goals.map((g) => g.n), moves: board.moves }; $('#score').textContent = 0; $('#bar').style.width = 0;
  view.attach(board, TINT[WORLDS[chapter].w]); refit(); hud(); tools();
  const me = board; view.wait(0.9).then(() => { if (board !== me) return; busy = false; });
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
  $('#moves').textContent = shown.moves; $('#orb').style.setProperty('--p', Math.max(0, shown.moves) / board.total); $('.moves').classList.toggle('low', shown.moves <= 5 && !board.won());
  board.goals.forEach((g, i) => {
    const el = $('#goals').children[i], left = board.goalLeft(g);
    shown.goals[i] = left;
    el.lastElementChild.textContent = left || '✓'; el.classList.toggle('ok', !left);
  });
  charge(); nextStep();
  const s = lv.stars; $('#bar').style.width = barAt(board.score, s) + '%';
  document.querySelectorAll('.score em').forEach((e, i) => { if (board.score >= s[i] && !e.className) { e.className = 'on'; play('star', i); } });
}
// faixa acima do tabuleiro: o próximo passo do objetivo; tocar nela (ou no objetivo) acende as casas
let focus = null, step = null, stepKey = '';
function nextStep() {
  const open = board.goals.filter((g) => board.goalLeft(g)); if (!open.some((g) => g.k === focus)) focus = open[0]?.k ?? null;
  step = focus && guide(board, focus, namesOf(forms)); $('#step').classList.toggle('off', !step);
  document.querySelectorAll('.goal').forEach((e) => e.classList.toggle('focus', open.length > 1 && e.dataset.k === focus));
  const key = step ? focus + step.text : ''; if (key === stepKey) return; stepKey = key; if (!step) return;
  const pic = [step.el != null && icons[ELEMENTS[step.el]], step.on && icons[step.on === 'rune1' ? 'rune' : step.on]].filter(Boolean);
  $('#step').innerHTML = pic.map((s) => `<img src="${s}" alt="">`).join('') + `<span>${step.text}</span>`;
}
function point() { // acende as casas; sem casas, mostra uma troca que ajuda
  if (busy || !step) return; idle = 0; view.mark(step.cells, 3.2, step.el);
  if (!step.cells.length) hintMove();
}
function hintMove() {
  const m = board.possibleMoves().map((x) => [evaluate(board, x) + serves(board, x, step) * 1.5, x]).sort((p, q) => q[0] - p[0])[0]; if (m) view.hint = m[1].map((i) => board.cells[i].piece.id);
}
$('#goals').addEventListener('click', (e) => { const k = e.target.closest('.goal')?.dataset.k; if (!k || !board || !board.goals.some((g) => g.k === k && board.goalLeft(g))) return; focus = k; nextStep(); point(); });
$('#step').addEventListener('click', point);
// medalhões dos poderes: enchem com as peças destruídas e pulsam quando prontos
let full = 0;
const POWERS = [['Poder do Fogo', 'Poder da Água', 'Poder da Terra', 'Poder do Ar'], ['Poder da Brasa', 'Poder do Aço', 'Poder da Madeira', 'Poder da Ametista']], power = (e) => POWERS[+isMat(forms, e)][e];
function charge() {
  if (!board.power) { document.querySelectorAll('.power').forEach((b) => { b.disabled = true; b.classList.remove('full', 'on'); }); return; }
  document.querySelectorAll('.power').forEach((b, e) => {
    const v = board.power[e], ok = v >= CHARGE; b.style.setProperty('--p', v / CHARGE); b.disabled = !ok; b.classList.toggle('full', ok); b.setAttribute('aria-label', `${power(e)}: ${ok ? 'pronto' : `${Math.floor((v / CHARGE) * 100)}%`}`);
    if (ok && !(full & (1 << e))) { play('ready', e); teach('power', e); } full = ok ? full | (1 << e) : full & ~(1 << e);
  });
}
function aim(e) { // escolhe (ou larga) o poder do elemento
  if (busy || !board?.power || board.power[e] < CHARGE) return; view.selected = -1; tool = tool === 'p' + e ? null : 'p' + e; tools();
  if (tool) toast(`${power(e)}: escolha uma casa.`); else $('#toast').classList.remove('on');
}
// cada mecânica é explicada uma única vez, quando aparece pela primeira vez
let tip = null;
const teach = (k, e) => { if (!save.tips[k] && !tip) tip = [k, e]; };
function showTip() {
  if (!tip) return; const [k, e = 0] = tip; tip = null; if (save.tips[k]) return; save.tips[k] = 1; persistLocal();
  const T = { supreme: [SUPREME[e], icons['sup' + e], `Você juntou 6 ou mais e criou a peça suprema: ${SUP_TEXT[e]}. Troque-a com qualquer peça ao lado para soltar o poder.`], spirit: ['Uma essência!', icons.spirit, 'Um quadrado de 4 peças iguais prende o elemento numa esfera de vidro. Combine-a: o vidro estoura e o elemento dispara até o que falta para vencer. Trocada com outra peça especial, ela a leva junto!'], power: [`${power(e)}!`, formIcons[forms[e]][e], 'As peças destruídas encheram o medalhão. Toque nele, abaixo do tabuleiro, e depois na casa que quer explodir. Não gasta jogada e acerta fraquezas.'], star: ['Peça radiante', icons.prism, 'Uma peça brilha por poucas jogadas; o número mostra quantas. Combine-a a tempo e o poder do elemento dela enche pela metade.'] }[k];
  dialog(`<h2>${T[0]}</h2><img class="lesson" src="${T[1]}" alt=""><p>${T[2]}</p><div class="row"><button class="btn" data-do="ok">Entendi</button></div>`, { ok: close });
}
function tools() {
  document.querySelectorAll('.power').forEach((b, e) => b.classList.toggle('on', tool === 'p' + e)); stage.classList.toggle('aim', !!tool);
  document.querySelectorAll('.boost').forEach((b) => { const n = save.boosters[b.dataset.boost]; b.lastElementChild.textContent = n; b.classList.toggle('empty', !n); b.classList.toggle('on', tool === b.dataset.boost); });
}
let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
function toastTop(t) { const e = document.createElement('div'); e.className = 'note'; e.setAttribute('role', 'status'); e.textContent = t; ui.append(e); setTimeout(() => e.remove(), 2600); }
function banner(text, c, mini) { const s = document.createElement('span'); s.textContent = text; if (mini) { s.className = 'mini'; s.style.top = Math.max(4, view.py(0) - view.cs * 0.5 - 46) + 'px'; } if (c) s.style.setProperty('--c', c); $('#banner').replaceChildren(s); setTimeout(() => s.remove(), 1500); }

const FUSION = { '00': 'Inferno!', 11: 'Tsunami!', 22: 'Terremoto!', 33: 'Furacão!', '01': 'Vapor!', '02': 'Magma!', '03': 'Tornado de Fogo!', 12: 'Selva Viva!', 13: 'Nevasca!', 23: 'Tempestade de Areia!' };
const SUPREME = ['Supernova', 'Maremoto', 'Cataclismo', 'Ciclone'], SUP_TEXT = ['explode uma área enorme e chama dois meteoros sobre o que falta para vencer', 'uma onda varre três linhas e a coluna inteira', 'abala meio tabuleiro e atinge todos os obstáculos', 'leva embora dois elementos inteiros e toda a névoa'];
const FURY = ['Fúria do Fogo!', 'Fúria da Água!', 'Fúria da Terra!', 'Fúria do Ar!'];
const FUSION_M = { '00': 'Fornalha!', 11: 'Muralha de Aço!', 22: 'Floresta Viva!', 33: 'Chuva de Ametistas!', '01': 'Forja!', '02': 'Fogueira!', '03': 'Cristal Ardente!', 12: 'Martelo e Lenha!', 13: 'Lâmina de Cristal!', 23: 'Raiz de Cristal!' };
const FUSION_1 = { '01': 'Forja!', '02': 'Fogueira!', 12: 'Martelo de Pedra!', 21: 'Selva Viva!', 13: 'Lâmina de Vento!', 23: 'Vendaval de Folhas!' }; // só um dos dois é material
const fusionOf = (a, b) => { [a, b] = [a, b].sort(); const A = isMat(forms, a), B = isMat(forms, b), k = `${a}${b}`; return A && B ? FUSION_M[k] : !A && !B ? FUSION[k] : FUSION_1[k === '12' && B ? 21 : k]; };
const FURY_M = ['Fúria da Brasa!', 'Fúria do Aço!', 'Fúria da Madeira!', 'Fúria da Ametista!'], fury = (e) => (isMat(forms, e) ? FURY_M : FURY)[e];
view.onBlast = (ev) => {
  if (ev.created.some((c) => c.piece.special === 's')) teach('spirit');
  const born = ev.created.find((c) => c.piece.special === 'x'), sup = ev.fx.filter((f) => f.kind === 'supreme');
  if (born) { banner(`${SUPREME[born.piece.type]}!`, PCOL[born.piece.type], true); teach('supreme', born.piece.type); }
  else if (sup.length) { slow = Math.max(slow, 0.25); banner(sup.length > 1 ? 'Poder Supremo!' : `${SUPREME[sup[0].el]}!`, PCOL[sup[0].el], true); }
  else if (PRAISE[ev.chain] && !finishing) banner(PRAISE[ev.chain], PCOL[5], true);
  if (ev.combo) { const [a, b] = ev.combo; slow = 0.32; if (a < 4 && b < 4) play('fusion', a, b); if (a === PRISM && b === PRISM) banner('Harmonia Total!', '#8a2bc0', true); else if (a === PRISM) banner(fury(b), PCOL[b], true); else banner(fusionOf(a, b), PCOL[a], true); }
};
// cascatas longas merecem aplauso
const PRAISE = { 3: 'Incrível!', 5: 'Espetacular!', 7: 'Lendário!' };
view.onStar = (what, el, x, y) => {
  if (what === 'new') return teach('star'); if (!board?.power) return;
  const b = document.querySelectorAll('.power')[el], q = b.getBoundingClientRect(); banner('Radiante!', PCOL[5], true);
  for (let i = 0; i < 6; i++) fx.comet(x, y, q.left + q.width / 2, q.top + q.height / 2, i % 2 ? [1, 0.85, 0.45] : COLORS[el], i ? null : () => { play('collect'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 320); }, i * 0.05);
};
view.onImpact = (t) => { slow = Math.max(slow, t); if (save.buzz) os.buzz(true); }; // o golpe pesa por um instante
view.onBanner = (t) => banner(t);
view.onGoal = hud;
// a energia do que foi coletado voa até o objetivo correspondente
view.onCollect = (k, x, y, c) => {
  const el = document.querySelector(`.goal[data-k="${k}"]`); if (!el || el.classList.contains('ok') && finishing) return;
  const b = el.querySelector('img').getBoundingClientRect();
  fx.comet(x, y, b.left + b.width / 2, b.top + b.height / 2, c, () => { play('collect'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); });
};
let slow = 0; // câmera lenta (s) no instante da fusão
view.onSpendMove = () => { shown.moves = Math.max(0, shown.moves - 1); hud(); };
view.onPopup = (x, y, pts, el, chain = 0) => { const d = document.createElement('div'); d.className = 'pop'; d.textContent = pts; d.style.cssText = `left:${x}px;top:${y}px;--c:${PCOL[el]};--s:${(1 + Math.min(0.8, Math.max(0, Math.log2(pts / 60)) * 0.16 + chain * 0.06)).toFixed(2)};--r:${(Math.random() * 12 - 6).toFixed(1)}deg`; $('#pops').append(d); setTimeout(() => d.remove(), 950); };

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
  else if (board.moves <= 0) { play('lose'); view.gloom(true); await view.wait(0.7); if (board === me) lose(); }
  else { busy = false; showTip(); }
  return ok;
}
const lightStar = (e, i) => setTimeout(() => { if (!e.isConnected || $('#veil').hidden) return; e.setAttribute('class', 'on'); play('star', i); }, 350 + i * 380); // janela já fechada: nem luz nem som
const HOME = [2, 1, 3, 0]; // elemento de cada lugar: bosque, abismo, picos, vulcão
async function win() {
  board.left = board.moves;
  // os efeitos começam na hora; o anúncio entra 2 s depois, por cima deles
  const me = board; finishing = true;
  const home = HOME[WORLDS[world].w], rise = (el, k, s) => { fx.triumph(el, view.px((board.w - 1) * k), view.py(board.h - 1.2), s); play('triumph', el); };
  [0, 1, 2, 3].map((i) => (home + 1 + i) % 4).forEach((el, i) => view.at(i * 0.38, () => rise(el, [0.12, 0.88, 0.36, 0.64][i], view.cs)));
  const announced = view.wait(2).then(() => { banner('Fase vencida!', '#2c7a12'); play('win'); rise(home, 0.5, view.cs * 1.5); fx.drift(home, r.W, r.H); return view.wait(1.3); });
  await Promise.all([runPhases(board.finale()), announced]);
  finishing = false; if (board !== me) return;
  if (day) return winDay();
  const left = me.left ?? 0, S = stat(); S[1]++; S[2] += left; delete save.fails[level]; const evGift = bank();
  const st = lv.stars, got = Math.max(1, st.filter((s) => board.score >= s).length), first = !save.stars[level];
  save.stars[level] = Math.max(save.stars[level] || 0, got); save.best[level] = Math.max(save.best[level] || 0, board.score);
  let gift = '';
  if (first) { const k = ['hammer', 'wind', 'tide'][level % 3]; save.boosters[k]++; gift = `<p class="gift"><img src="${icons['t_' + k]}" alt="">Você ganhou 1 ${TOOL[k]}!</p>`; }
  gift += evGift; save.streak = (save.streak || 0) + 1; persist(); fx.drift(home, r.W, r.H);
  const lastLv = level === LEVELS.length - 1;
  dialog(`<h2>Fase ${level + 1} vencida!</h2><div class="dstars">${star(0).repeat(3)}</div><div class="total">${board.score.toLocaleString('pt-BR')}</div><p>${lastLv ? 'Você dominou os quatro elementos!' : `Recorde: ${save.best[level].toLocaleString('pt-BR')}`}</p>${gift}
    <div class="row"><button class="btn alt" data-do="map">Mapa</button>${lastLv ? '' : '<button class="btn" data-do="next">Próxima</button>'}</div>`, {
    map: () => { close(); show('map'); }, next: () => { show('map'); intro(level + 1); },
  });
  const stars = document.querySelectorAll('.dstars svg');
  for (let i = 0; i < got; i++) lightStar(stars[i], i);
}
function winDay() {
  const b = board, { first, record, gifts } = winDaily(save.daily, day, b.score), gift = giveAll(gifts) + bank(), n = save.daily.streak, st = lv.stars.filter((s) => b.score >= s).length; persist(); cloud.sendDaily(day, moveLog);
  dialog(`<h2>Desafio vencido!</h2><div class="dstars">${star(0).repeat(3)}</div><div class="total">${num(b.score)}</div><p>${record ? 'Novo recorde de hoje!' : `Seu recorde hoje: ${num(save.daily.best[day])}`}</p>${first ? `<p>${n > 1 ? `${n} dias seguidos! ` : ''}Amanhã tem um tabuleiro novo.</p>` : ''}${gift}
    <div class="row"><button class="btn alt" data-do="map">Mapa</button><button class="btn" data-do="share">Desafiar amigos</button></div><button class="link" data-do="again">Jogar de novo</button>`, { map: () => { close(); show('map'); }, share: () => share(b.score), again: () => { close(); start(-1, dailyBoard(day), day); } });
  const stars = document.querySelectorAll('.dstars svg'); for (let i = 0; i < Math.max(1, st); i++) lightStar(stars[i], i);
}
function lose() {
  const again = () => { close(); day ? start(-1, dailyBoard(day), day) : start(level, boardOf(level)); }, me = board;
  const left = `<div class="dgoals">${board.goals.filter((g) => board.goalLeft(g)).map((g) => `<div>${goalImg(g)}<b>${board.goalLeft(g)}</b></div>`).join('')}</div>`;
  // segunda chance, uma vez por partida: troca a ferramenta mais abundante por 5 jogadas
  const k = Object.keys(TOOL).sort((a, b) => save.boosters[b] - save.boosters[a])[0];
  if (!day && !board.extra && save.boosters[k] > 0) {
    dialog(`<h2>Quase lá!</h2><p>As jogadas acabaram. Ainda faltava:</p>${left}<div class="deal"><span><img src="${icons['t_' + k]}" alt="">1 ${TOOL[k]}</span><i>→</i><b>+5 jogadas</b></div>
      <div class="row"><button class="btn alt" data-do="no">Sair</button><button class="btn" data-do="more">Continuar</button></div>`, {
      no: () => { lost(); over(); },
      more: () => { if (board !== me) return; close(); save.boosters[k]--; persist(); view.gloom(false); board.extra = true; board.moves += 5; shown.moves = board.moves; tools(); hud(); play('relic'); fx.rays(r.W / 2, 60, [1, 0.85, 0.5], r.W, 1.2); busy = false; idle = 0; },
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
  if (day && board.validSwap(a, b)) moveLog.push([a, b]);
  turn(board.play(a, b));
}
function spend(k) { save.boosters[k]--; persist(); document.querySelectorAll('.boost').forEach((b) => b.classList.remove('on')); $('#toast').classList.remove('on'); }
// casa tocada: usa o martelo ou recusa o que não se move; true = nada mais a fazer
function press(i) {
  if (tool?.[0] === 'p') { const el = +tool[1]; tool = null; tools(); $('#toast').classList.remove('on'); if (!board.canCast(i, el)) return true; if (day) moveLog.push([i, -1 - el]); banner(fury(el), PCOL[el], true); turn(board.cast(i, el)); return true; }
  if (tool === 'hammer') { if (board.cells[i].piece?.type === 5) { toast('A relíquia não pode ser quebrada.'); return true; } tool = null; spend('hammer'); tools(); play('boom', 2); fx.bomb(2, view.px(board.xy(i)[0]), view.py(board.xy(i)[1]), view.cs, 0.5); turn(board.smash(i)); return true; }
  if (!board.movable(i)) { if (board.cells[i].fog || board.cells[i].blocker) { view.cells[i].hit = 0.7; play('bad'); } return true; }
  return false;
}
stage.addEventListener('pointerdown', (e) => {
  view.cursor = -1; if (busy || !board) return; aligned();
  const i = view.cellAt(e.clientX, e.clientY); idle = 0; view.hint = null;
  if (i < 0 || board.cells[i].void) { view.selected = -1; return; }
  if (press(i)) return;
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
  else if (b.id === 'btn-install') pwa.install(installGuide);
  else if (b.dataset.level) intro(+b.dataset.level);
  else if (b.id === 'btn-daily') dailyDialog(); else if (b.id === 'btn-event') eventDialog();
  else if (b.dataset.act === 'title') { show('title'); }
  else if (b.dataset.act === 'settings' || b.dataset.act === 'pause') settings();
  else if (b.dataset.power) aim(+b.dataset.power);
  else if (b.dataset.boost) {
    const k = b.dataset.boost; if (busy) return; view.selected = -1;
    if (tool === k) { tool = null; $('#toast').classList.remove('on'); tools(); return; }
    if (!save.boosters[k]) { toast('Acabou! Vença fases novas para ganhar mais.'); return; }
    if (k === 'tide') { tool = null; spend('tide'); tools(); turn(board.shuffle()); return; }
    tool = k; tools(); toast(k === 'hammer' ? 'Martelo de Pedra: toque na casa que quer quebrar.' : 'Mão do Vento: troque duas peças vizinhas sem gastar jogada.');
  }
});
// teclado e controle: setas movem, Enter/A escolhe, Esc/B volta. Com uma peça escolhida, a seta faz a troca.
const DIR = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
function command(k, repeat) {
  const modal = !$('#veil').hidden;
  if (k === 'pause') { if (screen === 'game' && !modal) settings(); else command('back'); return; }
  if (k === 'back') {
    if (modal) { if (finishing) return; const b = ['back', 'no', 'ok', 'map'].map((d) => $(`#dialog [data-do=${d}]`)).find(Boolean); if (b) b.click(); else close(); return true; }
    if (screen === 'game') { if (tool || view.selected >= 0) { tool = null; view.selected = -1; $('#toast').classList.remove('on'); tools(); } else settings(); return true; }
    if (screen === 'map') { show('title'); return true; } return false;
  }
  if (k[0] === 'p' && k.length === 2) { if (screen === 'game' && !modal && !repeat) aim(+k[1]); return; }
  if (k === 'power') { if (screen === 'game' && !modal && !repeat && board?.power) { const at = tool?.[0] === 'p' ? +tool[1] : -1, e = [1, 2, 3, 4].map((n) => (at + n) % 4).find((n) => board.power[n] >= CHARGE); if (e >= 0) aim(e); } return; }
  if (screen === 'game' && !modal) {
    if (busy) return; idle = 0; view.hint = null;
    if (!(view.cursor >= 0)) { view.cursor = board.idx(board.w >> 1, board.h >> 1); if (k !== 'ok') return; }
    const [x, y] = board.xy(view.cursor), d = DIR[k];
    if (d) { let j = board.idx(x + d[0], y + d[1]); if (view.selected >= 0) { const i = view.selected; if (j >= 0 && board.movable(j)) { view.cursor = j; trySwap(i, j); } else { play('bad'); view.selected = -1; } return; } for (let n = 2; j < 0 && n < 9; n++) j = board.idx(x + d[0] * n, y + d[1] * n); if (j >= 0) view.cursor = j; return; }
    if (k === 'ok' && !repeat) { const i = view.cursor; if (view.selected === i) view.selected = -1; else if (!press(i)) { view.selected = i; play('click'); } } return;
  }
  const list = [...(modal ? $('#dialog') : $('#' + screen)).querySelectorAll('button:not([disabled]),input,textarea')].filter((b) => b.offsetParent), at = document.activeElement, i = list.indexOf(at);
  if (k === 'ok') return void (i >= 0 ? at : list[0])?.click();
  if (i < 0) { ($('#' + screen + ' .btn') && !modal ? $('#' + screen + ' .btn') : list[0])?.focus(); return; }
  const c = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [ax, ay] = c(at), d = DIR[k]; let best = null, cost = 1e9; // vizinho mais próximo na direção
  for (const b of list) { if (b === at) continue; const [bx, by] = c(b), f = (bx - ax) * d[0] + (by - ay) * d[1], s = Math.abs((bx - ax) * d[1]) + Math.abs((by - ay) * d[0]); if (f > 4 && f + s * 2 < cost) { cost = f + s * 2; best = b; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Escape: 'back', Enter: 'ok', ' ': 'ok', 1: 'p0', 2: 'p1', 3: 'p2', 4: 'p3' };
addEventListener('keydown', (e) => {
  if (e.key === 'F11') { e.preventDefault(); os.fullscreen(); return; }
  const k = KEYS[e.key]; if (!k || (/INPUT|TEXTAREA/.test(e.target.tagName) && k !== 'back')) return; if (k[0] === 'p' && screen !== 'game') return; unlockAudio();
  if (k === 'ok' && !(screen === 'game' && $('#veil').hidden)) return; // nos menus o navegador já aciona o botão em foco
  e.preventDefault(); command(k, e.repeat);
});
const PAD = [[0, 'ok'], [1, 'back'], [9, 'pause'], [5, 'power'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']], held = {};
function gamepads(now) {
  if (!navigator.getGamepads) return; const p = [...navigator.getGamepads()].find((g) => g?.connected); if (!p) return;
  const on = new Set(PAD.filter(([b]) => p.buttons[b]?.pressed).map((b) => b[1])), [x, y] = p.axes; if (Math.max(Math.abs(x), Math.abs(y)) > 0.6) on.add(Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down');
  for (const [, k] of PAD) { if (!on.has(k)) { held[k] = 0; continue; } if (!held[k] || (DIR[k] && now > held[k])) { const first = !held[k]; held[k] = now + (first ? 380 : 130); document.body.classList.add('pad'); unlockAudio(); command(k, !first); } }
}

// ---------------------------------------------------------------- laço principal
// iPhone instalado: a janela nasce sem a altura da barra de status e sobra uma faixa vazia embaixo
// (em pé). O jogo cobre a tela toda, mas os botões ficam acima da faixa que a janela não informou (--gap).
// Uma vez ligado, só desliga deitado: esticar a página muda a própria medida da janela.
function fill() {
  if (navigator.standalone !== true) return;
  const e = document.documentElement, H = window.screen.height, gap = H - innerHeight;
  if (innerWidth > innerHeight) e.classList.remove('full');
  else if (gap > 0 && gap < 80) { e.style.setProperty('--full', H + 'px'); e.style.setProperty('--gap', gap + 'px'); e.classList.add('full'); }
}
// o desenho tem de ter exatamente o tamanho exibido, senão o toque cai na casa vizinha
let laid = '';
const sizes = () => { const s = stage.getBoundingClientRect(); return [r.canvas.clientWidth, r.canvas.clientHeight, s.left, s.top, s.width, s.height].join(); };
const aligned = () => { if (sizes() !== laid) refit(); };
function refit() { fill(); r.resize(); if (screen === 'game' && board) view.layout(stage.getBoundingClientRect()); laid = sizes(); }
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { refit(); if (screen === 'map') buildMap(); }, 80); });
new ResizeObserver(aligned).observe(r.canvas); new ResizeObserver(aligned).observe(stage);
document.addEventListener('contextmenu', (e) => e.preventDefault());

// abertura: os quatro elementos em órbita do cristal, cada um soltando a própria matéria
function drawTitle(S, t) {
  const wide = r.W > r.H, cx = r.W / 2, cy = r.H * 0.5, R = Math.min(r.W * 0.365, r.H * 0.164), sz = Math.min(wide ? r.H * 0.34 : r.W * 0.36, 220);
  // em pé: balançam no aro de ouro junto às gemas, longe do título e do botão; deitado: dois de cada lado do título
  const o = [0, 1, 2, 3].map((e) => { const a = [-2.36, -0.78, 2.36, 0.78][e] + 0.24 * Math.sin(t * 0.45 + e * 1.6), bob = Math.sin(t * 1.3 + e * 2) * 5; return wide ? { e, x: cx + [-0.39, -0.26, 0.26, 0.39][e] * r.W, y: r.H * [0.42, 0.7, 0.7, 0.42][e] + bob, z: 0.5 } : { e, x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R + bob * 0.5, z: 0 }; }).sort((a, b) => a.z - b.z);
  const sp = (k, x, y, s, l) => S.add(x, y, s, s, r.big[k], l, l, l, 1), orb = () => sp(0, cx, cy + Math.sin(t * 1.4) * 6, sz * 1.12, 1);
  orb();
  for (const p of o) {
    sp(p.e + 1, p.x, p.y, sz * (0.72 + 0.2 * p.z), 0.84 + 0.16 * p.z);
    if (Math.random() < 0.2) fx.emit({ x: p.x + (Math.random() - 0.5) * sz * 0.4, y: p.y + (Math.random() - 0.3) * sz * 0.4, vx: (Math.random() - 0.5) * 14, vy: -12 - Math.random() * 22, k: 14, c: COLORS[p.e], s0: 3 + Math.random() * 3, s1: 0, life: 1 + Math.random(), glow: true, drag: 0.3, swirl: Math.random() - 0.5 }); // rastro de luz
  }
}

let prev = performance.now(), acc = 0, frames = 0, titleT = 0, titleSet = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (now >= prev && now - prev < 9.5) return; // telas de 120 Hz ou mais: 60 quadros bastam e poupam bateria
  const raw = Math.max(0, now - prev) / 1000; prev = now; let dt = Math.min(raw, 0.05);
  gamepads(now);
  if (slow > 0) { slow -= dt; dt *= 0.4; }
  // se o aparelho não acompanha, reduz resolução e partículas
  if (raw < 0.25 && document.visibilityState === 'visible') {
    acc += raw; frames++; const ms = (acc / frames) * 1000;
    if (frames === 60 || (frames === 14 && ms > 38)) {
      if (screen === 'game') { perf.ms += (ms - perf.ms) * 0.15; perf.worst = Math.max(perf.worst, ms); }
      if (gov.measure(ms)) { save.quality = r.quality = gov.q; persistLocal(); lighten(); }
      acc = frames = 0;
    }
  }
  if (finishing && fast) dt = Math.min(dt * 2.6, 0.06);
  const paused = screen === 'game' && !$('#veil').hidden && !finishing && busy;
  if (!paused) view.update(dt);
  const b = r.bg; if (b.m > 0) { b.m += dt * 1.4; if (b.m >= 1) { b.a = b.b; b.na = b.nb; b.m = 0; } }
  if (screen === 'title') { titleT += dt; if (titleT > 9) { titleT = 0; setForms(formsOf(++titleSet % SET_COUNT)); } }
  fx.ambient(screen === 'title' ? 4 : WORLDS[world].w, dt, r.W, r.H); fx.update(dt);
  if (board && !busy && $('#veil').hidden) {
    idle += dt;
    if (idle > 5 && !view.hint && !tool) { hintMove(); if (step?.on) view.mark(step.cells, 3.2, step.el); }
  }
  if (board) { const s = $('#score'), v = shown.score + Math.ceil((board.score - shown.score) * 0.18); if (v !== shown.score) { shown.score = v; s.textContent = v.toLocaleString('pt-BR'); } }
  const cur = $('#cursor'), on = board && view.cursor >= 0 && $('#veil').hidden; if (cur.hidden === !!on) cur.hidden = !on;
  if (on) { const [x, y] = board.xy(view.cursor), z = view.cs * (view.selected === view.cursor ? 0.92 : 1.04); cur.style.cssText = `width:${z}px;height:${z}px;transform:translate(${view.px(x) - z / 2}px,${view.py(y) - z / 2}px)`; cur.classList.toggle('held', view.selected === view.cursor); }
  const gl = $('#glint'), lit = board && view.star && $('#veil').hidden ? view.sprites.get(view.star.id) : null; if (gl.hidden === !!lit) gl.hidden = !lit;
  if (lit) { gl.textContent = view.star.left; gl.classList.toggle('last', view.star.left < 2); gl.style.transform = `translate(${view.px(lit.x) + view.cs * 0.42 - 14}px,${view.py(lit.y) - view.cs * 0.42 - 10}px)`; }
  r.showBig = screen === 'title';
  r.render(dt, (S, A, G, flush) => { if (r.showBig) { drawTitle(S, r.time); flush('big'); } view.draw(S); fx.draw(A, G); });
}
document.body.dataset.screen = 'title'; titleInfo(); lighten(); setWorld(0, true); backdrop(4, 0, true);
cloud.begin(() => { if (screen !== 'game') show(screen); }); // sincroniza se a nuvem estiver configurada
requestAnimationFrame(frame);
guard(r, () => { laid = ''; refit(); prev = performance.now(); }); // tela preta ao voltar do segundo plano

os.begin({ back: () => command('back'), restore: (s) => { if (absorb(s) && screen !== 'game') show(screen); } });
pwa.begin({ changed: titleInfo, ready: () => { if (screen === 'title' && $('#veil').hidden) pwa.update(); }, back: () => command('back') || screen !== 'title' });
onSave(() => { os.backup(save); os.achieve(earned(save)); }); os.achieve(earned(save));

// Gancho de testes (npm run dev): não existe na versão publicada
if (import.meta.env.DEV) window.__magics = { r, fx, view, save, start: (n) => { close(); start(n, new Board(LEVELS[n])); }, daily: () => { close(); start(-1, dailyBoard(dayKey()), dayKey()); }, get log() { return moveLog; }, report, show, get board() { return board; }, get busy() { return busy; }, turn: (it) => turn(it), play, applyVolumes };
