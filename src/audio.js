// Sons e música sintetizados em tempo real (Web Audio), sem arquivos.
import { save } from './save.js';

let ctx, master, sfx, mus, noiseBuf, timer, nextNote = 0, step = 0, world = 0;
const last = {};

export function unlockAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp);
  sfx = ctx.createGain(); mus = ctx.createGain(); sfx.connect(master); mus.connect(master);
  // eco simples para dar espaço à música
  const d = ctx.createDelay(1), fb = ctx.createGain(); d.delayTime.value = 0.33; fb.gain.value = 0.35; mus.connect(d); d.connect(fb); fb.connect(d); fb.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  applyVolumes(); nextNote = ctx.currentTime + 0.1; timer = setInterval(schedule, 60);
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}
export function applyVolumes() { if (ctx) { sfx.gain.value = save.sound ? 1 : 0; mus.gain.value = save.music ? 0.5 : 0; } }
export function setMusicWorld(w) { world = w; }

function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function tone({ f, f2, type = 'sine', dur = 0.2, vol = 0.2, at = 0, a = 0.005, out = sfx }) {
  const t = Math.max(ctx.currentTime + at, ctx.currentTime), o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, a, vol, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}
function noise({ f, f2, q = 1, type = 'bandpass', dur = 0.3, vol = 0.3, at = 0, a = 0.01 }) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, a, vol, dur); s.connect(b); b.connect(g); g.connect(sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const hz = (n) => 440 * 2 ** (n / 12);

const S = {
  swap: () => noise({ f: 700, f2: 1800, dur: 0.13, vol: 0.12, q: 2 }),
  bad: () => { tone({ f: 190, f2: 130, type: 'triangle', dur: 0.18, vol: 0.2 }); },
  match: (chain, el) => {
    const n = PENTA[Math.min(chain, 10)]; tone({ f: hz(n), type: 'triangle', dur: 0.28, vol: 0.2 }); tone({ f: hz(n + 7), dur: 0.34, vol: 0.12, at: 0.04 });
    S['el' + el]?.();
  },
  el0: () => { noise({ f: 500, f2: 1500, dur: 0.32, vol: 0.26, q: 0.8, a: 0.04 }); noise({ f: 3000, dur: 0.06, vol: 0.12, at: 0.05, q: 3 }); },
  el1: () => { for (let i = 0; i < 3; i++) { const f = 500 + Math.random() * 500; tone({ f, f2: f * 2.1, dur: 0.09, vol: 0.13, at: i * 0.05 }); } },
  el2: () => { tone({ f: 120, f2: 55, dur: 0.22, vol: 0.36 }); noise({ f: 420, f2: 160, type: 'lowpass', dur: 0.2, vol: 0.4 }); },
  el3: () => noise({ f: 900, f2: 3200, dur: 0.38, vol: 0.18, q: 3, a: 0.09 }),
  beam0: () => { noise({ f: 250, f2: 2600, dur: 0.65, vol: 0.6, q: 0.6, a: 0.05 }); tone({ f: 90, f2: 45, type: 'sawtooth', dur: 0.4, vol: 0.13 }); },
  beam1: () => { noise({ f: 1800, f2: 260, dur: 0.75, vol: 0.55, q: 0.7, a: 0.08 }); S.el1(); },
  beam2: () => { for (let i = 0; i < 5; i++) { tone({ f: 105 - i * 9, f2: 38, dur: 0.2, vol: 0.3, at: i * 0.06 }); noise({ f: 700, f2: 150, type: 'lowpass', dur: 0.14, vol: 0.4, at: i * 0.06 }); } },
  beam3: () => { noise({ f: 500, f2: 4200, dur: 0.7, vol: 0.32, q: 4, a: 0.2 }); noise({ f: 1400, f2: 700, dur: 0.6, vol: 0.2, q: 5, a: 0.1 }); },
  boom: (el) => { tone({ f: 130, f2: 28, dur: 0.6, vol: 0.6 }); noise({ f: 1400, f2: 90, type: 'lowpass', dur: 0.55, vol: 0.6 }); S['beam' + el]?.(); },
  prism: () => { for (let i = 0; i < 9; i++) tone({ f: hz(PENTA[i]), type: 'triangle', dur: 0.4, vol: 0.13, at: i * 0.055 }); noise({ f: 3000, f2: 7000, dur: 0.8, vol: 0.08, q: 6 }); },
  zap: () => noise({ f: 4200, f2: 1100, dur: 0.1, vol: 0.13, q: 3 }),
  create: () => { [0, 4, 7, 12].forEach((n, i) => tone({ f: hz(n + 12), dur: 0.28, vol: 0.09, at: i * 0.045, type: 'triangle' })); },
  crack: () => { noise({ f: 2600, f2: 700, dur: 0.12, vol: 0.32, q: 1.5 }); tone({ f: 900, f2: 300, dur: 0.07, vol: 0.1, type: 'square' }); },
  sizzle: () => noise({ f: 5200, f2: 2600, dur: 0.6, vol: 0.18, q: 0.7, a: 0.03 }),
  land: () => tone({ f: 210, f2: 120, dur: 0.07, vol: 0.09 }),
  relic: () => { [0, 7, 12, 16, 19].forEach((n, i) => tone({ f: hz(n), dur: 0.7, vol: 0.13, at: i * 0.08, type: 'triangle' })); },
  star: (i) => { tone({ f: hz(PENTA[3 + i * 2]), dur: 0.6, vol: 0.2, type: 'triangle' }); tone({ f: hz(PENTA[3 + i * 2] + 12), dur: 0.7, vol: 0.12 }); },
  win: () => { [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone({ f: hz(n), dur: 0.5, vol: 0.17, at: i * 0.11, type: 'triangle' })); },
  lose: () => { [7, 4, 0, -5].forEach((n, i) => tone({ f: hz(n - 12), dur: 0.6, vol: 0.19, at: i * 0.2, type: 'triangle' })); },
  click: () => tone({ f: 560, f2: 840, dur: 0.08, vol: 0.15, type: 'triangle' }),
};
export function play(name, ...args) {
  if (!ctx || !save.sound || ctx.state !== 'running') return;
  const now = ctx.currentTime, key = name + (args[1] ?? args[0] ?? '');
  if (now - (last[key] ?? -1) < 0.045) return; // evita empilhar o mesmo som
  last[key] = now; S[name](...args);
}

// Música generativa: arpejo pentatônico + baixo, com um clima por mundo
const MOODS = [
  { root: -9, bpm: 96, ch: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], wave: 'triangle' },
  { root: -12, bpm: 80, ch: [[0, 3, 7, 10], [8, 12, 15, 19], [3, 7, 10, 14], [10, 14, 17, 20]], wave: 'sine' },
  { root: -5, bpm: 104, ch: [[0, 4, 7, 14], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 19]], wave: 'triangle' },
  { root: -14, bpm: 118, ch: [[0, 3, 7, 12], [0, 3, 8, 12], [-2, 2, 5, 10], [-4, 0, 3, 8]], wave: 'triangle' },
];
const PAT = [0, 2, 1, 3, 2, 1, 3, 2];
function schedule() {
  if (ctx.state !== 'running') return;
  if (nextNote < ctx.currentTime) nextNote = ctx.currentTime + 0.05;
  while (nextNote < ctx.currentTime + 0.2) {
    const m = MOODS[world], bar = Math.floor(step / 8) % 4, k = step % 8, ch = m.ch[bar], at = nextNote - ctx.currentTime;
    if (save.music) {
      if (k === 0) ch.slice(0, 3).forEach((n) => tone({ f: hz(m.root + n - 12), dur: 2.6, vol: 0.045, a: 0.5, at, out: mus, type: 'triangle' }));
      if (k % 4 === 0) tone({ f: hz(m.root + ch[0] - 24), dur: 0.7, vol: 0.2, at, out: mus });
      if (Math.random() < 0.85) tone({ f: hz(m.root + ch[PAT[k]] + (Math.random() < 0.2 ? 24 : 12)), dur: 0.5, vol: 0.075, at, out: mus, type: m.wave });
    }
    nextNote += 30 / m.bpm; step++;
  }
}
