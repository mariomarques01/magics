// Mixagem: toca as amostras de synth.js afinadas com a música, com
// reverberação, estéreo por posição e a música abaixando nos impactos.
import { save } from './save.js';
import { SR, SOUNDS, render, room } from './synth.js';

let ctx, sfx, mus, amb, ambNow = null, duck, wet, musWet, nextNote = 0, step = 0, world = 0, scene = 'menu', heat = 0, forms = [0, 0, 0, 0];
const raw = {}, bufs = {}, last = {};

// Prepara as amostras aos poucos, sem travar a abertura do jogo
// os sons mais repetidos ganham uma segunda gravação, para não soarem idênticos
const TWICE = new Set(['fire3', 'water3', 'earth3', 'air3', 'fire0', 'fire1', 'fire2', 'water0', 'water1', 'water2', 'earth0', 'earth1', 'earth2', 'air0', 'air1', 'air2', 'crackIce', 'crackStone']);
const queue = [...Object.keys(SOUNDS).filter((n) => !n.startsWith('amb')), 'amb0', ...[...TWICE].map((n) => n + '~2'), 'amb1', 'amb2', 'amb3'];
// numa linha separada, para não disputar com o desenho da tela; sem ela, aos poucos aqui mesmo
export function prepare(each) {
  const total = queue.length; let left = total, end; const ready = new Promise((ok) => { end = ok; });
  const got = (n, s) => { if (s) raw[n] ??= s; each?.(); if (!--left) end(); };
  const slow = () => { const n = queue.shift(); if (!n) return; got(n, raw[n] ?? render(n)); setTimeout(slow, 12); };
  try {
    const w = new Worker(new URL('./synth.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: [n, s] }) => { queue.splice(queue.indexOf(n), 1); got(n, s); if (!queue.length) w.terminate(); };
    w.onerror = () => { w.terminate(); slow(); }; w.postMessage([...queue]);
  } catch { slow(); }
  return { total, ready };
}

const toBuf = ([l, r], rate = SR) => { const b = ctx.createBuffer(2, l.length, rate); b.getChannelData(0).set(l); b.getChannelData(1).set(r); return b; };
const buf = (n) => (bufs[n] ??= toBuf((raw[n] ??= render(n))));

// Som é enfeite: nenhuma falha de áudio pode impedir o jogo de funcionar.
let broken = false;
function safe(f) { if (broken) return; try { f(); } catch (e) { broken = true; console.warn('Áudio desativado:', e); } }
export const unlockAudio = () => safe(unlock);
function unlock() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const lim = ctx.createDynamicsCompressor(); Object.entries({ threshold: -4, knee: 3, ratio: 14, attack: 0.002, release: 0.16 }).forEach(([k, v]) => { lim[k].value = v; }); lim.connect(ctx.destination);
  const master = G(0.95, lim);
  const verb = ctx.createConvolver(); verb.buffer = toBuf(room(ctx.sampleRate), ctx.sampleRate); verb.connect(master);
  sfx = G(1, master); wet = G(0.3, verb); sfx.connect(wet);
  duck = G(1, master); mus = G(0.3, duck); musWet = G(0.55, verb); duck.connect(musWet);
  amb = G(0, master); applyVolumes(); ambience(); nextNote = ctx.currentTime + 0.12; setInterval(() => safe(schedule), 50);
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}
const ramp = (p, v, t = 0.05) => p.setTargetAtTime(v, ctx.currentTime, t);
export function applyVolumes() { if (ctx && !broken) { ramp(sfx.gain, save.sound ? 1 : 0); ramp(mus.gain, save.music ? 0.3 : 0); ramp(amb.gain, save.sound ? 0.2 : 0, 0.3); } }
// som do lugar, trocado aos poucos quando muda o mundo
function ambience() {
  if (!ctx || broken || ambNow?.w === world) return; const t = ctx.currentTime;
  if (!raw['amb' + world]) { setTimeout(() => safe(ambience), 700); return; } // ainda preparando
  if (ambNow) { ambNow.g.gain.setTargetAtTime(0, t, 0.8); ambNow.s.stop(t + 5); }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf('amb' + world); s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1, t, 1); s.connect(g); g.connect(amb); s.start(); ambNow = { w: world, s, g };
}
export function setMusicWorld(w) { world = w; safe(ambience); }
export function setScene(s) { scene = s; heat = 0; }
export function setSoundForms(f) { forms = f; }

function hit(name, { vol = 0.5, semi = 0, at = 0, pan = 0, out = sfx, vary = 0, lp = 0 } = {}) {
  if (TWICE.has(name) && raw[name + '~2'] && Math.random() < 0.5) name += '~2';
  const t = ctx.currentTime + Math.max(0, at), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf(name);
  s.playbackRate.value = 2 ** ((semi + (Math.random() * 2 - 1) * vary) / 12); g.gain.value = vol; let n = s;
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n.connect(f); n = f; }
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
  n.connect(g); g.connect(out); s.start(t);
}
function dip(v = 0.35, rel = 0.45) { const g = duck.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, 0.012); g.setTargetAtTime(1, t + 0.14, rel); }

// ---------------------------------------------------------------- música
// Graus em semitons a partir da tônica; melodias escritas em colcheias.
const M = (s) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : +x));
const SONGS = [
  { bpm: 100, root: -9, lead: 'harp', pad: 900, chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7], [4, 7, 11], [-7, -3, 0], [-5, -1, 2]],
    mel: M('12 . 7 . 16 . 14 12  9 . 12 . 16 . . .  17 . 16 . 14 . 12 .  14 . . 11 7 . . .  12 . 7 . 16 . 19 .  23 . 19 . 16 . . .  17 . 16 14 12 . 9 .  14 . 11 . 12 . . .') },
  { bpm: 84, root: -12, lead: 'bell', pad: 700, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5], [0, 3, 7], [5, 8, 12], [-4, 0, 3], [-2, 2, 5]],
    mel: M('12 . . 15 . . 19 .  20 . 19 . 15 . . .  22 . . 19 . . 15 .  14 . 17 . 14 . . .  12 . . 15 . . 19 .  24 . 20 . 17 . . .  15 . . 12 . . 8 .  10 . 14 . 17 . . .') },
  { bpm: 108, root: -7, lead: 'harp', pad: 1300, chords: [[0, 4, 7], [2, 6, 9], [-3, 0, 4], [-5, -1, 2], [0, 4, 7], [2, 6, 9], [-1, 2, 7], [0, 4, 7]],
    mel: M('16 . 19 . 24 . 23 19  21 . 18 . 14 . . .  16 . 12 . 21 . 19 16  19 . 14 . 11 . . .  16 . 19 . 24 . 26 28  26 . 21 . 18 . . .  23 . 19 . 26 . 23 .  24 . . 19 16 . . .') },
  { bpm: 116, root: -14, lead: 'mallet', pad: 650, taiko: true, chords: [[0, 3, 7], [0, 3, 7], [1, 5, 8], [-2, 1, 5], [0, 3, 7], [-4, 0, 3], [1, 5, 8], [-5, -1, 2]],
    mel: M('12 . 12 15 . 12 . 19  . . 15 . 12 . . .  13 . 13 17 . 13 . 20  . 19 . 17 13 . . .  12 . 15 . 19 . 24 .  20 . 19 . 15 . . .  25 . 24 . 20 . 17 .  19 . 14 . 11 . . .') },
];
const song = () => SONGS[world];
// nota do acorde atual mais próxima, para os efeitos soarem dentro da harmonia
function tuned(k) { const s = song(), c = s.chords[Math.floor(step / 8) % 8]; return s.root + c[((k % 3) + 3) % 3] + 12 * Math.floor(k / 3) + (s.root < -10 ? 12 : 0); }

function pad(freq, at, dur, cut) {
  const t = ctx.currentTime + at, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut * 0.5, t); f.frequency.linearRampToValueAtTime(cut, t + dur * 0.5); f.Q.value = 0.6;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.35); g.gain.linearRampToValueAtTime(0, t + dur * 1.15); f.connect(g); g.connect(mus);
  for (const d of [-7, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur * 1.2); }
}
function schedule() {
  if (ctx.state !== 'running') return;
  if (nextNote < ctx.currentTime) nextNote = ctx.currentTime + 0.05;
  heat *= 0.996;
  while (nextNote < ctx.currentTime + 0.16) {
    const s = song(), at = nextNote - ctx.currentTime, k = step % 8, bar = Math.floor(step / 8), c = s.chords[bar % 8], eighth = 30 / s.bpm, game = scene === 'game', swing = k % 2 ? 0.012 : 0;
    if (save.music) {
      const P = (n, semi, vol, o = {}) => hit(n, { semi, vol: vol * (0.88 + Math.random() * 0.18), at: at + swing, out: mus, ...o });
      if (k === 0) c.forEach((n) => pad(440 * 2 ** ((s.root + n) / 12), at, eighth * 8, s.pad * (1 + heat * 0.8)));
      if (k === 0 || (k === 5 && game)) P('bass', s.root + c[0] + (s.root > -10 ? -12 : 0) + 12, k ? 0.32 : 0.55);
      // arpejo de fundo + melodia (que descansa a cada 8 compassos para não cansar)
      const arp = [0, 1, 2, 1, 0, 2, 1, 2][k]; P('harp', s.root + c[arp] + 12, k % 2 ? 0.13 : 0.2, { pan: k % 2 ? 0.4 : -0.4 });
      const n = s.mel[step % 64]; if (n != null && bar % 16 < 8) P(s.lead, s.root + n - (s.lead === 'bell' ? 12 : 0), s.lead === 'bell' ? 0.25 : 0.42);
      if (n != null && bar % 16 >= 8 && k % 4 === 0) P('bell', s.root + n - 12, 0.13);
      if (game) {
        if (k === 0 || k === 4) P(s.taiko ? 'taiko' : 'kick', 0, k ? 0.32 : 0.45);
        if (s.taiko && (k === 3 || k === 6)) P('taiko', 5, 0.22);
        P('shaker', 0, k % 2 ? 0.1 : 0.05, { pan: 0.3 }); if (k === 2 || k === 6) P('rim', 0, 0.12, { pan: -0.3 });
        if (heat > 0.35) { P('shaker', 3, 0.08, { at: at + eighth / 2, pan: -0.3 }); if (k % 2) P('kick', 0, 0.2 * heat); }
      }
    }
    nextNote += eighth; step++;
  }
}

// ---------------------------------------------------------------- jogo
const EL = ['fire', 'water', 'earth', 'air'];
// sons com altura definida são transpostos para a nota do acorde do momento
const TONAL = new Set(['fire1', 'fire2', 'earth1', 'earth2', 'air2', 'air3']);
const element = (el, vol, at = 0) => {
  if (el > 3) return; const n = EL[el] + forms[el], key = ((((tuned(0) + 6) % 12) + 12) % 12) - 6;
  hit(n, TONAL.has(n) ? { vol, at, semi: key } : { vol, at, vary: 0.8 });
};
// a varredura de aço, madeira e ametista não tem água, terra nem vento: só o próprio material, mais encorpado
const sweep = (el, o) => { if (forms[0] === 3 && el > 0 && el < 4) { hit(EL[el] + 3, { ...o, vol: (o.vol ?? 1) * 0.8, semi: (o.semi ?? 0) - 4 }); hit(EL[el] + 3, { ...o, vol: (o.vol ?? 1) * 0.55, semi: 2, at: (o.at ?? 0) + 0.12 }); } else hit('beam' + el, o); };
const S = {
  swap: () => hit('swap', { vol: 0.2, vary: 0.5 }),
  bad: () => hit('bad', { vol: 0.3 }),
  click: () => hit('click', { vol: 0.25 }),
  land: (x = 0.5) => hit('land', { vol: 0.16, vary: 3, pan: x * 1.4 - 0.7 }),
  // cada cascata sobe um degrau no acorde e fica mais cheia
  match: (chain, el) => {
    const k = Math.min(chain, 8); heat = Math.min(1, heat + 0.12 + chain * 0.06);
    [0, 1, 2].forEach((i) => hit('mallet', { semi: tuned(k + i), vol: 0.25, at: i * 0.05, pan: (i - 1) * 0.35 }));
    if (chain > 0) hit('bell', { semi: tuned(k + 1), vol: 0.16 + chain * 0.02, at: 0.1 });
    if (chain > 2) hit('boom', { vol: 0.16 + chain * 0.03, semi: 5 });
    element(el, Math.min(0.5 + chain * 0.05, 0.75)); // a matéria vem na frente das notas
  },
  beam: (el) => { dip(0.4); heat = Math.min(1, heat + 0.3); sweep(el, { vol: 0.85, vary: 0.8 }); element(el, 0.4); hit('bell', { semi: tuned(4), vol: 0.09, at: 0.05 }); },
  boom: (el) => { dip(0.2, 0.6); heat = Math.min(1, heat + 0.4); hit('boom', { vol: 0.95, vary: 0.8 }); element(el, 0.8); if (el < 4) sweep(el, { vol: 0.4, at: 0.06, semi: -2 }); },
  prism: () => { dip(0.4, 0.8); heat = 1; hit('riser', { vol: 0.4 }); for (let i = 0; i < 10; i++) hit(i % 2 ? 'bell' : 'harp', { semi: tuned(i), vol: 0.3, at: i * 0.055, pan: i % 2 ? 0.5 : -0.5 }); },
  // suprema: nasce com um acorde que sobe (soft) ou é solta, com carga e golpe
  supreme: (el, soft) => {
    dip(soft ? 0.4 : 0.1, soft ? 0.7 : 1.5); heat = 1; hit('riser', { vol: soft ? 0.25 : 0.5, semi: soft ? 7 : 2 }); for (let i = 0; i < 7; i++) hit(i % 2 ? 'bell' : 'harp', { semi: tuned(i + (soft ? 2 : 0)), vol: 0.3, at: i * 0.05, pan: i % 2 ? 0.5 : -0.5 });
    if (soft) { element(el, 0.5, 0.3); return; }
    hit('boom', { vol: 1, semi: -5, at: 0.42 }); hit('taiko', { vol: 0.8, at: 0.42 }); sweep(el, { vol: 0.9, semi: -3, at: 0.42 }); element(el, 0.95, 0.44); hit('boom', { vol: 0.5, at: 0.72 });
  },
  fusion: (a, b) => { dip(0.15, 0.8); hit('riser', { vol: 0.25, semi: 7 }); element(a, 0.9); element(b, 0.9, 0.07); [0, 1, 2, 3].forEach((i) => hit('bell', { semi: tuned(i), vol: 0.22, at: 0.04 })); },
  // reações do chão vivo
  // essência em voo, golpe da essência, poder solto e peça radiante
  fly: (el) => { hit('swap', { vol: 0.5, semi: 5 }); hit('beam3', { vol: 0.3, semi: 6 }); element(el, 0.35, 0.05); [0, 1, 2].forEach((i) => hit('harp', { semi: tuned(2 + i), vol: 0.2, at: i * 0.07 })); },
  hitSpirit: (el) => { hit('boom', { vol: 0.4, semi: 5, vary: 1 }); element(el, 0.7); hit('bell', { semi: tuned(4), vol: 0.16 }); },
  power: (el) => { dip(0.15, 0.9); heat = 1; sweep(el, { vol: 0.8, semi: -4 }); hit('riser', { vol: 0.3, semi: 9 }); element(el, 0.8); hit('taiko', { vol: 0.6, at: 0.3 }); },
  ready: (el) => { element(el, 0.4); [0, 2, 4].forEach((n, i) => hit('bell', { semi: tuned(n), vol: 0.26, at: i * 0.07 })); },
  radiant: () => { [0, 1, 2, 3].forEach((i) => hit('ping', { semi: tuned(3 + i) - 12, vol: 0.2, at: i * 0.06 })); hit('bell', { semi: tuned(5), vol: 0.14, at: 0.2 }); },
  zap: (k = 0) => hit('zap', { vol: 0.24, semi: (k % 8) * 0.8, pan: Math.random() - 0.5 }),
  create: () => { [0, 1, 2, 3].forEach((i) => hit('bell', { semi: tuned(i + 2), vol: 0.26, at: i * 0.055, pan: i * 0.3 - 0.45 })); hit('riser', { vol: 0.13, semi: 12 }); },
  crackIce: () => hit('crackIce', { vol: 0.32, vary: 1.5 }), crackStone: () => hit('crackStone', { vol: 0.38, vary: 1.5 }), sizzle: () => hit('sizzle', { vol: 0.28, vary: 1 }), puff: () => hit('puff', { vol: 0.32, vary: 1 }),
  rune: () => hit('ping', { semi: tuned(2) - 12, vol: 0.28 }),
  collect: () => hit('ping', { semi: tuned(3 + Math.floor(Math.random() * 3)) - 12, vol: 0.15, pan: -0.2 }),
  relic: () => { dip(0.5); for (let i = 0; i < 9; i++) hit('harp', { semi: tuned(i), vol: 0.34, at: i * 0.05 }); hit('bell', { semi: tuned(3), vol: 0.4, at: 0.42 }); },
  star: (i = 0) => { hit('bell', { semi: tuned(3 + i), vol: 0.45 }); hit('mallet', { semi: tuned(3 + i), vol: 0.4 }); hit('ping', { semi: tuned(4 + i) - 12, vol: 0.22, at: 0.07 }); },
  firework: () => { hit('boom', { vol: 0.2, semi: 8, vary: 3 }); hit('fire2', { vol: 0.2, semi: 5, vary: 4, at: 0.05, pan: Math.random() * 1.4 - 0.7 }); },
  win: () => {
    dip(0.12, 1.6); const r = song().root + (song().root < -10 ? 12 : 0), seq = [[0, 0], [0.14, 4], [0.28, 7], [0.42, 12], [0.7, 7], [0.84, 12], [0.98, 16]];
    for (const [t, n] of seq) { hit('mallet', { semi: r + n, vol: 0.55, at: t }); hit('harp', { semi: r + n - 12, vol: 0.4, at: t }); }
    [0, 4, 7, 12, 16, 19].forEach((n) => { hit('bell', { semi: r + n, vol: 0.26, at: 1.2 }); hit('harp', { semi: r + n - 12, vol: 0.32, at: 1.2 + n * 0.006 }); }); hit('taiko', { vol: 0.5, at: 1.2 }); hit('taiko', { vol: 0.35 });
  },
  lose: () => { dip(0.2, 1.4); [12, 8, 5, 3, 0].forEach((n, i) => hit('harp', { semi: song().root + n, vol: 0.5, at: i * 0.17 })); hit('bell', { semi: song().root - 12, vol: 0.28, at: 0.9 }); },
};
export function play(name, ...args) {
  if (!ctx || broken || !save.sound || ctx.state !== 'running') return;
  if (/^beam\d/.test(name)) { args = [+name[4]]; name = 'beam'; }
  const now = ctx.currentTime, key = name + (name === 'land' || name === 'zap' ? '' : args.join()), gap = { land: 0.05, collect: 0.06, zap: 0.05, rune: 0.05 }[name] ?? 0.07;
  if (now - (last[key] ?? -1) < gap) return; // evita empilhar o mesmo som
  last[key] = now; safe(() => S[name](...args));
}
