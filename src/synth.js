// Síntese dos efeitos sonoros. Cada som é renderizado uma vez em estéreo por
// modelos físicos simples (ressonadores, corda, bolhas, estalos, ruído filtrado)
// e depois tocado como amostra. Sem DOM: dá para renderizar e medir em Node.

export const SR = 44100;
const TAU = Math.PI * 2;
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const R = (a, b) => a + rnd() * (b - a);

const make = (d) => [new Float32Array(Math.ceil(d * SR)), new Float32Array(Math.ceil(d * SR))];
const lerpEnv = (pts) => (t) => { // [[tempo, valor], ...]
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + ((y - x) * (t - a)) / (b - a); }
  return pts[pts.length - 1][1];
};
const fn = (v) => (typeof v === 'function' ? v : () => v);

// seno com glissando e decaimento
function sine(o, { at = 0, f, amp = 0.5, dec = 0.2, a = 0.002, pan = 0, bend = 0, bendT = 0.05, drive = 0 }) {
  const s0 = Math.floor(at * SR), n = Math.min(o[0].length - s0, Math.ceil((dec * 7 + a) * SR)); let ph = 0;
  const l = Math.cos(((pan + 1) * Math.PI) / 4) * 1.41, r = Math.sin(((pan + 1) * Math.PI) / 4) * 1.41;
  for (let i = 0; i < n; i++) {
    const t = i / SR, fr = f * (1 + bend * Math.exp(-t / bendT)); ph += (fr / SR) * TAU;
    let v = Math.sin(ph) * Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / dec); if (drive) v = Math.tanh(v * (1 + drive)); v *= amp;
    o[0][s0 + i] += v * l; o[1][s0 + i] += v * r;
  }
}
// corpo ressonante: soma de modos
const modal = (o, f, modes, k = {}) => modes.forEach(([m, a, d], i) => sine(o, { ...k, f: f * m, amp: a * (k.amp ?? 1), dec: d * (k.len ?? 1), pan: (k.pan ?? 0) + (i % 2 ? 0.25 : -0.25) }));
const GLASS = [[1, 0.5, 0.5], [2.003, 0.18, 0.34], [2.76, 0.2, 0.26], [5.4, 0.12, 0.14], [8.93, 0.06, 0.07]];
const MARIMBA = [[1, 0.7, 0.24], [3.98, 0.22, 0.07], [9.9, 0.09, 0.025]];
const CRYSTAL = [[1, 0.4, 0.9], [1.004, 0.3, 0.85], [2.41, 0.18, 0.6], [4.12, 0.12, 0.4], [6.7, 0.07, 0.2]];

// ruído por filtro de estado variável, com corte e volume variando no tempo
function hiss(o, { at = 0, dur, f, q = 0.8, amp = 0.5, env, mode = 'bp', wide = 1, drive = 0 }) {
  const s0 = Math.floor(at * SR), n = Math.min(o[0].length - s0, Math.floor(dur * SR)), F = fn(f), E = env || ((t) => Math.sin(Math.PI * Math.min(1, t / dur)) ** 1.4), Q = fn(q), P = fn(typeof wide === 'function' ? wide : 0);
  const st = [[0, 0], [0, 0]];
  let g = 0, k = 1;
  for (let i = 0; i < n; i++) {
    const t = i / SR; if (i % 16 === 0) { g = Math.tan((Math.PI * Math.min(F(t), 17000)) / SR); k = 1 / Q(t); }
    const e = E(t) * amp, m = rnd() * 2 - 1, p = P(t);
    for (let c = 0; c < 2; c++) {
      const x = typeof wide === 'number' ? m * (1 - wide * 0.6) + (rnd() * 2 - 1) * wide * 0.6 : m, s = st[c];
      const a1 = 1 / (1 + g * (g + k)), v3 = x - s[1], v1 = a1 * s[0] + g * a1 * v3, v2 = s[1] + g * v1; s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1];
      let y = mode === 'lp' ? v2 : mode === 'hp' ? x - k * v1 - v2 : v1 * k; if (drive) y = Math.tanh(y * (1 + drive)) * 0.8;
      o[c][s0 + i] += y * e * (c ? 1 + p : 1 - p);
    }
  }
}
// estalos aleatórios (brasa, cascalho, gelo)
function crackle(o, { at = 0, dur, n, f = [1500, 6000], amp = 0.3, dec = 0.004, fall = 1 }) { for (let i = 0; i < n; i++) { const u = rnd() ** 1.4; sine(o, { at: at + u * dur, f: R(...f), amp: amp * R(0.3, 1) * (1 - u * fall * 0.8), dec: dec * R(0.5, 2), a: 0.0003, pan: R(-0.8, 0.8) }); } }
// bolha de Minnaert: o tom sobe enquanto ela chega à superfície
function bubble(o, at, f, amp, dec = 0.045) { sine(o, { at, f: f * 1.7, amp, dec, bend: -0.42, bendT: dec * 1.3, a: 0.003, pan: R(-0.7, 0.7) }); }
// corda dedilhada (Karplus-Strong)
function string(o, f, { at = 0, amp = 0.6, dur = 2, bright = 0.5, pan = 0, damp = 0.996 }) {
  const N = SR / f, len = Math.floor(N - 0.5), fr = N - 0.5 - len, b = new Float32Array(len + 1); let p = 0; for (let i = 0; i <= len; i++) { const x = rnd() * 2 - 1; p += (x - p) * bright; b[i] = p; }
  const s0 = Math.floor(at * SR), n = Math.min(o[0].length - s0, Math.floor(dur * SR)); let i0 = 0, last = 0, ap = 0;
  for (let i = 0; i < n; i++) { const x = b[i0]; const y = (x + last) * 0.5 * damp; last = x; const C = (1 - fr) / (1 + fr), z = C * y + ap; ap = y - C * z; b[i0] = z; i0 = (i0 + 1) % (len + 1); const v = x * amp * Math.min(1, i / 60) * Math.min(1, (n - i) / 2000); o[0][s0 + i] += v * (1 - pan * 0.5); o[1][s0 + i] += v * (1 + pan * 0.5); }
}
const boomBody = (o, at, amp, f = 46, dec = 0.22) => { sine(o, { at, f, amp, dec, bend: 2.6, bendT: 0.035, drive: 1.4 }); sine(o, { at, f: f * 2.02, amp: amp * 0.4, dec: dec * 0.5, bend: 1.6, bendT: 0.03 }); };
const decay = (d, a = 0.004) => (t) => Math.min(1, t / a) * Math.exp(-t / d);
const chord = (o, f, semis, mk, gap = 0.03) => semis.forEach((s, i) => mk(o, f * 2 ** (s / 12), i * gap, i));

const wrap = (d, f) => () => { const o = make(d); f(o); return o; };

// Notas de base em Lá (440 Hz); a reprodução transpõe para o acorde da música.
export const SOUNDS = {
  // instrumentos afinados
  mallet: wrap(1.3, (o) => { modal(o, 440, MARIMBA); modal(o, 880, GLASS, { amp: 0.42 }); hiss(o, { dur: 0.02, f: 3500, amp: 0.35, env: decay(0.004, 0.0005) }); }),
  bell: wrap(2.2, (o) => { modal(o, 880, CRYSTAL); modal(o, 1760, GLASS, { amp: 0.3 }); }),
  harp: wrap(2.2, (o) => { string(o, 440, { amp: 0.85, bright: 0.55 }); sine(o, { f: 440, amp: 0.2, dec: 0.4 }); }),
  bass: wrap(1.2, (o) => { sine(o, { f: 110, amp: 0.7, dec: 0.32, drive: 0.8 }); sine(o, { f: 220, amp: 0.2, dec: 0.16 }); string(o, 110, { amp: 0.4, dur: 1, bright: 0.25 }); }),
  // percussão da música
  kick: wrap(0.5, (o) => { boomBody(o, 0, 0.8, 50, 0.1); hiss(o, { dur: 0.01, f: 2500, amp: 0.2, env: decay(0.002, 0.0003) }); }),
  shaker: wrap(0.12, (o) => hiss(o, { dur: 0.1, f: 8500, q: 1.2, amp: 0.5, env: decay(0.022, 0.012) })),
  taiko: wrap(1, (o) => { boomBody(o, 0, 0.8, 74, 0.2); hiss(o, { dur: 0.12, f: 700, amp: 0.7, env: decay(0.025, 0.001) }); }),
  rim: wrap(0.2, (o) => { modal(o, 1250, [[1, 0.5, 0.025], [2.7, 0.3, 0.012]]); }),

  // ---- fogo
  fire0: wrap(0.75, (o) => { hiss(o, { dur: 0.7, f: lerpEnv([[0, 260], [0.14, 1900], [0.7, 420]]), q: 0.7, amp: 1.1, env: lerpEnv([[0, 0], [0.07, 1], [0.25, 0.4], [0.7, 0]]), drive: 1.5 }); hiss(o, { dur: 0.5, f: 190, mode: 'lp', amp: 0.8, env: decay(0.13, 0.02) }); crackle(o, { at: 0.05, dur: 0.6, n: 24, amp: 0.5 }); }),
  fire1: wrap(1.2, (o) => { chord(o, 440, [0, 7, 12, 19], (q, f, t) => sine(q, { at: t, f, amp: 0.2, dec: 0.3, a: 0.05, pan: R(-0.5, 0.5) }), 0.02); hiss(o, { dur: 0.8, f: lerpEnv([[0, 900], [0.3, 6000], [0.8, 2500]]), q: 1.2, amp: 0.55, env: lerpEnv([[0, 0], [0.16, 1], [0.8, 0]]) }); boomBody(o, 0, 0.35, 85, 0.12); }),
  fire2: wrap(1.1, (o) => { modal(o, 880, GLASS, { amp: 0.55 }); modal(o, 1318.5, GLASS, { amp: 0.4, at: 0.035 }); crackle(o, { dur: 0.35, n: 30, f: [2200, 8000], amp: 0.4, dec: 0.008 }); hiss(o, { dur: 0.45, f: lerpEnv([[0, 400], [0.12, 1700], [0.45, 500]]), amp: 0.7, env: decay(0.12, 0.03), drive: 1 }); }),
  // ---- água
  water0: wrap(0.75, (o) => { for (let i = 0; i < 9; i++) bubble(o, i * 0.035 + R(0, 0.03), R(420, 1300), 0.42 * (1 - i * 0.06), R(0.025, 0.06)); hiss(o, { dur: 0.32, f: lerpEnv([[0, 3800], [0.3, 1200]]), q: 0.7, amp: 0.5, env: decay(0.07, 0.006) }); }),
  water1: wrap(1.2, (o) => { for (let i = 0; i < 7; i++) modal(o, [2093, 2637, 3136, 3520, 4186][i % 5] * R(0.997, 1.003), [[1, 0.24, 0.24], [2.7, 0.08, 0.1]], { at: i * 0.045 + R(0, 0.02), pan: R(-0.7, 0.7) }); hiss(o, { dur: 0.06, f: 6200, amp: 0.8, env: decay(0.012, 0.0005), mode: 'hp' }); crackle(o, { dur: 0.2, n: 18, f: [3000, 9000], amp: 0.32, dec: 0.006 }); }),
  water2: wrap(1, (o) => { hiss(o, { dur: 0.9, f: lerpEnv([[0, 350], [0.22, 2400], [0.9, 500]]), q: 0.6, amp: 0.9, env: lerpEnv([[0, 0], [0.16, 1], [0.35, 0.45], [0.9, 0]]) }); for (let i = 0; i < 12; i++) bubble(o, 0.12 + i * 0.04, R(300, 900), 0.28, R(0.03, 0.07)); }),
  // ---- terra
  earth0: wrap(0.75, (o) => { boomBody(o, 0, 0.75, 68, 0.13); hiss(o, { dur: 0.3, f: 900, q: 0.7, amp: 1.1, env: decay(0.045, 0.001), drive: 2 }); for (let i = 0; i < 16; i++) { const t = 0.05 + rnd() ** 1.5 * 0.5; modal(o, R(500, 1700), [[1, 0.22, 0.014], [2.3, 0.12, 0.007]], { at: t, pan: R(-0.8, 0.8), amp: 1 - t }); } }),
  earth1: wrap(1.5, (o) => { chord(o, 880, [0, 7, 12, 19], (q, f, t) => modal(q, f, CRYSTAL, { at: t, amp: 0.4, len: 0.6, pan: R(-0.5, 0.5) }), 0.04); boomBody(o, 0, 0.35, 90, 0.08); crackle(o, { dur: 0.22, n: 14, f: [2500, 7000], amp: 0.3, dec: 0.01 }); }),
  earth2: wrap(0.8, (o) => { modal(o, 440, MARIMBA, { amp: 0.8, len: 0.6 }); modal(o, 659.3, MARIMBA, { amp: 0.6, len: 0.6, at: 0.06 }); for (let i = 0; i < 7; i++) hiss(o, { at: 0.02 + i * 0.07, dur: 0.09, f: R(3000, 6500), q: 1.2, amp: 0.55 * (1 - i * 0.1) }); }),
  // ---- ar
  air0: wrap(0.85, (o) => { hiss(o, { dur: 0.8, f: lerpEnv([[0, 500], [0.3, 2800], [0.8, 900]]), q: 5, amp: 1.3, wide: (t) => Math.sin(t * 13) * 0.7 }); hiss(o, { dur: 0.7, f: lerpEnv([[0, 1200], [0.25, 5200], [0.7, 2000]]), q: 1, amp: 0.4 }); }),
  air1: wrap(0.85, (o) => { zapInto(o, 0, 0.3, 0.9); boomBody(o, 0.01, 0.45, 60, 0.16); hiss(o, { at: 0.02, dur: 0.75, f: lerpEnv([[0, 1500], [0.75, 160]]), mode: 'lp', amp: 0.8, env: decay(0.18, 0.004) }); }),
  air2: wrap(0.9, (o) => { for (let i = 0; i < 5; i++) hiss(o, { at: i * 0.085, dur: 0.15, f: lerpEnv([[0, 900], [0.07, 2600], [0.15, 1100]]), q: 1.4, amp: 0.85 * (1 - i * 0.14) }); chord(o, 880, [0, 7, 14], (q, f, t) => sine(q, { at: t, f, amp: 0.13, dec: 0.28, a: 0.02 }), 0.07); }),

  // ---- varreduras
  beam0: wrap(1.35, (o) => { hiss(o, { dur: 1.25, f: lerpEnv([[0, 180], [0.22, 2600], [0.6, 1300], [1.25, 260]]), q: 0.6, amp: 1.5, env: lerpEnv([[0, 0], [0.09, 1], [0.5, 0.6], [1.25, 0]]), drive: 2.5, wide: (t) => Math.sin(t * 8) * 0.4 }); hiss(o, { dur: 1, f: 150, mode: 'lp', q: 1.4, amp: 1.6, env: lerpEnv([[0, 0], [0.05, 1], [1, 0]]), drive: 2 }); boomBody(o, 0, 0.6, 52, 0.2); crackle(o, { at: 0.1, dur: 1.1, n: 55, amp: 0.5 }); }),
  beam1: wrap(1.4, (o) => { hiss(o, { dur: 1.3, f: lerpEnv([[0, 280], [0.3, 3600], [1.3, 380]]), q: 0.55, amp: 1.4, env: lerpEnv([[0, 0], [0.2, 1], [0.55, 0.55], [1.3, 0]]), wide: (t) => Math.min(0.8, t * 1.6) - 0.4 }); hiss(o, { at: 0.1, dur: 0.8, f: 6500, amp: 0.4, mode: 'hp' }); boomBody(o, 0.05, 0.45, 55, 0.2); for (let i = 0; i < 24; i++) bubble(o, 0.2 + rnd() * 0.85, R(260, 1300), 0.25, R(0.03, 0.08)); }),
  beam2: wrap(1.35, (o) => { for (let i = 0; i < 7; i++) { const t = i * 0.075; boomBody(o, t, 0.6 - i * 0.05, 58 - i * 2, 0.12); hiss(o, { at: t, dur: 0.18, f: R(600, 1500), amp: 1, env: decay(0.035, 0.001), drive: 2 }); } hiss(o, { dur: 1.2, f: 130, mode: 'lp', q: 1.2, amp: 1.5, env: lerpEnv([[0, 0], [0.1, 1], [1.2, 0]]) }); for (let i = 0; i < 34; i++) modal(o, R(450, 2100), [[1, 0.2, 0.013], [2.4, 0.1, 0.006]], { at: 0.15 + rnd() * 0.95, pan: R(-0.8, 0.8) }); }),
  beam3: wrap(1.35, (o) => { hiss(o, { dur: 1.3, f: (t) => 900 + 2600 * Math.sin(Math.min(1, t / 1.3) * Math.PI) + 500 * Math.sin(t * 22), q: 6, amp: 1.6, wide: (t) => Math.sin(t * 17) * 0.85 }); hiss(o, { dur: 1.2, f: lerpEnv([[0, 400], [0.4, 5500], [1.2, 700]]), q: 0.8, amp: 0.85 }); hiss(o, { dur: 1, f: 210, mode: 'lp', amp: 0.9 }); }),
  // ---- impactos
  boom: wrap(1.7, (o) => { boomBody(o, 0, 1, 40, 0.34); hiss(o, { dur: 0.05, f: 3500, amp: 1.6, env: decay(0.012, 0.0004), drive: 3 }); hiss(o, { dur: 1.5, f: lerpEnv([[0, 3200], [0.15, 900], [1.5, 110]]), mode: 'lp', amp: 1.5, env: decay(0.3, 0.003), drive: 2 }); crackle(o, { at: 0.1, dur: 1, n: 30, f: [400, 2600], amp: 0.25, dec: 0.01 }); }),
  zap: wrap(0.4, (o) => zapInto(o, 0, 0.22, 0.9)),
  crackIce: wrap(0.6, (o) => { hiss(o, { dur: 0.05, f: 4800, amp: 1.4, env: decay(0.009, 0.0003), mode: 'hp' }); for (let i = 0; i < 8; i++) modal(o, R(1800, 5200), [[1, 0.24, 0.07], [2.6, 0.1, 0.03]], { at: rnd() ** 2 * 0.25, pan: R(-0.8, 0.8) }); }),
  crackStone: wrap(0.6, (o) => { boomBody(o, 0, 0.5, 95, 0.06); hiss(o, { dur: 0.12, f: 1500, amp: 1.5, env: decay(0.022, 0.0004), drive: 2.5 }); for (let i = 0; i < 12; i++) modal(o, R(600, 2300), [[1, 0.25, 0.014], [2.5, 0.12, 0.007]], { at: 0.03 + rnd() * 0.35, pan: R(-0.8, 0.8) }); }),
  sizzle: wrap(0.95, (o) => { hiss(o, { dur: 0.9, f: lerpEnv([[0, 7500], [0.9, 3000]]), q: 0.6, amp: 0.8, env: decay(0.22, 0.01) }); crackle(o, { dur: 0.7, n: 40, f: [3000, 8000], amp: 0.22 }); for (let i = 0; i < 5; i++) bubble(o, i * 0.07, R(300, 700), 0.25); }),
  puff: wrap(0.7, (o) => { hiss(o, { dur: 0.6, f: lerpEnv([[0, 1800], [0.6, 400]]), q: 0.6, amp: 0.9, env: decay(0.14, 0.03) }); sine(o, { f: 660, amp: 0.12, dec: 0.2, a: 0.04, bend: -0.3, bendT: 0.1 }); }),
  // ---- interface e recompensas
  swap: wrap(0.28, (o) => { hiss(o, { dur: 0.2, f: lerpEnv([[0, 900], [0.1, 3600], [0.2, 1600]]), q: 1.3, amp: 0.75 }); modal(o, 660, MARIMBA, { amp: 0.3, len: 0.35 }); modal(o, 880, MARIMBA, { amp: 0.25, len: 0.35, at: 0.055 }); }),
  bad: wrap(0.5, (o) => { modal(o, 196, MARIMBA, { amp: 0.85, len: 0.5 }); modal(o, 185, MARIMBA, { amp: 0.85, len: 0.5, at: 0.11 }); }),
  click: wrap(0.2, (o) => { modal(o, 1174, MARIMBA, { amp: 0.6, len: 0.2 }); hiss(o, { dur: 0.012, f: 5000, amp: 0.4, env: decay(0.003, 0.0004) }); }),
  land: wrap(0.16, (o) => { modal(o, 330, MARIMBA, { amp: 0.55, len: 0.14 }); hiss(o, { dur: 0.03, f: 1400, amp: 0.3, env: decay(0.006, 0.0005) }); }),
  ping: wrap(0.8, (o) => modal(o, 1760, GLASS, { amp: 0.6, len: 0.6 })),
  riser: wrap(1.1, (o) => { hiss(o, { dur: 1.05, f: lerpEnv([[0, 500], [1.05, 9000]]), q: 1.6, amp: 0.8, env: lerpEnv([[0, 0], [0.9, 1], [1.05, 0]]), wide: (t) => Math.sin(t * 20) * 0.6 }); }),
};
function zapInto(o, at, dur, amp) {
  const s0 = Math.floor(at * SR), n = Math.floor(dur * SR); let ph = 0, g = 1, f = 120, jit = 0;
  for (let i = 0; i < n; i++) { if (i % 180 === 0) { g = rnd() < 0.25 ? 0.15 : R(0.6, 1); f = R(70, 190); jit = R(-0.5, 0.5); } ph = (ph + f / SR) % 1; const e = Math.exp((-i / SR) / (dur * 0.35)), v = Math.tanh(((ph * 2 - 1) * 0.8 + (rnd() * 2 - 1) * 0.9) * 2.4) * e * g * amp * 0.6; o[0][s0 + i] += v * (1 - jit); o[1][s0 + i] += v * (1 + jit); }
  hiss(o, { at, dur: 0.05, f: 6000, mode: 'hp', amp: amp * 1.2, env: decay(0.01, 0.0002) });
}

const CLEAN = new Set(['mallet', 'bell', 'harp', 'bass', 'shaker', 'rim', 'ping', 'land', 'click']);
// Volume final: sem estouro, sem DC e com fim suave
export function render(name, peak = 0.85) {
  seed = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;
  const o = SOUNDS[name](); let m = 0;
  for (const c of o) { let x1 = 0, y1 = 0; for (let i = 0; i < c.length; i++) { const y = c[i] - x1 + 0.9975 * y1; x1 = c[i]; y1 = y; c[i] = y * Math.min(1, (c.length - i) / 900); m = Math.max(m, Math.abs(c[i])); } }
  // efeitos ganham corpo com saturação suave; instrumentos ficam limpos
  const k = CLEAN.has(name) ? 0.01 : 2.2, norm = peak / Math.tanh(k);
  for (const c of o) for (let i = 0; i < c.length; i++) c[i] = Math.tanh((c[i] / (m || 1)) * k) * norm;
  return o;
}

// Resposta da sala para a reverberação
// (a taxa precisa ser a do aparelho: o ConvolverNode recusa qualquer outra)
export function room(sr = SR, sec = 2.1) {
  seed = 99; const n = Math.ceil(sec * sr), o = [new Float32Array(n), new Float32Array(n)];
  for (const c of o) { let lp = 0; for (let i = 0; i < c.length; i++) { const t = i / sr, k = 0.55 * Math.exp(-t * 1.6) + 0.05; lp += ((rnd() * 2 - 1) - lp) * k; c[i] = lp * Math.exp(-t * 3.1) * Math.min(1, t / 0.012); } }
  return o;
}
