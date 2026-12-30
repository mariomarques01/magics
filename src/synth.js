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

// ondulação aleatória e suave: dá vida ao fogo, ao vento e ao trovão
function flut(rate, lo = 0, hi = 1) { const v = Array.from({ length: 512 }, () => R(lo, hi)); return (t) => { const x = t * rate, i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return v[i % 512] * (1 - k) + v[(i + 1) % 512] * k; }; }
const mul = (a, b) => (t) => a(t) * b(t);
// estalo de lenha: explosão curta de ruído dentro de um corpo oco
function snap(o, at, amp, pan = R(-0.7, 0.7)) { const f = R(700, 3400); hiss(o, { at, dur: 0.02, f: f * 1.6, q: 0.8, amp: amp * 1.7, env: decay(R(0.0015, 0.005), 0.0002), wide: () => pan * 0.8 }); sine(o, { at, f, amp: amp * 0.35, dec: R(0.003, 0.012), a: 0.0004, pan }); }
function embers(o, at, dur, n, amp) { for (let i = 0; i < n; i++) { const t = at + rnd() * dur; snap(o, t, amp * R(0.15, 1) ** 2); if (rnd() < 0.3) snap(o, t + R(0.01, 0.04), amp * 0.4); } }
// pedra batendo em pedra: corpo irregular e grão
function rock(o, at, size, amp, pan = R(-0.7, 0.7)) { const f = 520 / size; for (const [m, a] of [[1, 0.5], [1.47, 0.35], [2.09, 0.28], [2.93, 0.16]]) sine(o, { at, f: f * m * R(0.96, 1.04), amp: amp * a, dec: (0.02 * size ** 0.7) / m ** 0.5, a: 0.0006, pan }); hiss(o, { at, dur: 0.05 + 0.05 * size, f: f * 3.2, q: 0.7, amp: amp * 1.1, env: decay(0.007 + 0.009 * size, 0.0004), wide: () => pan * 0.7 }); }
function rubble(o, at, dur, n, amp, size = [0.25, 1.1]) { for (let i = 0; i < n; i++) { const u = rnd() ** 1.5; rock(o, at + u * dur, R(...size) * (1 - u * 0.45), amp * (1 - u * 0.75) * R(0.4, 1)); } }
// respingo: tapa na superfície, cortina de gotas e bolhas de vários tamanhos
function splash(o, at, amp, size = 1, tail = 0.8) {
  hiss(o, { at, dur: 0.16 * size, f: lerpEnv([[0, 1500 / size], [0.16, 420 / size]]), mode: 'lp', amp: amp * 1.4, env: decay(0.035 * size, 0.003) });
  hiss(o, { at: at + 0.015, dur: tail, f: lerpEnv([[0, 5200], [tail * 0.4, 3400], [tail, 2200]]), q: 0.5, amp: amp * 0.75, env: mul(decay(tail * 0.24, 0.03), flut(70, 0.3, 1.2)) });
  for (let i = 0; i < 26 * size; i++) { const u = rnd() ** 1.3; bubble(o, at + 0.03 + u * tail * 0.8, (380 / size) * 2 ** R(0, 2.6), amp * 0.2 * (1 - u * 0.6), R(0.012, 0.05) * size); }
  for (let i = 0; i < 12 * size; i++) hiss(o, { at: at + 0.1 + rnd() * tail * 0.8, dur: 0.012, f: R(3000, 8000), q: 2, amp: amp * R(0.1, 0.35), env: decay(0.003, 0.0004) });
}
// fogo: baforada grave que tremula, com sopro e lenha estalando
function blaze(o, at, dur, amp, snaps) {
  hiss(o, { at, dur, f: 170, q: 0.9, mode: 'lp', amp: amp * 2, env: mul(lerpEnv([[0, 0], [0.05, 1], [dur * 0.4, 0.6], [dur, 0]]), flut(17, 0.45, 1.25)), drive: 1.6 });
  hiss(o, { at, dur, f: mul(lerpEnv([[0, 280], [0.12, 1150], [dur * 0.5, 720], [dur, 300]]), flut(12, 0.7, 1.3)), q: 0.55, amp: amp * 1.15, env: mul(lerpEnv([[0, 0], [0.07, 1], [dur * 0.35, 0.5], [dur, 0]]), flut(23, 0.4, 1.2)), drive: 1 });
  hiss(o, { at, dur: dur * 0.7, f: 4200, q: 0.5, amp: amp * 0.2, env: mul(decay(dur * 0.2, 0.05), flut(30, 0.2, 1)) }); embers(o, at + 0.04, dur * 0.9, snaps, 0.6);
}
// vento: faixas largas que passeiam, sem apito de sintetizador
function wind(o, at, dur, amp, top = 1) {
  const env = lerpEnv([[0, 0], [dur * 0.28, 1], [dur * 0.55, 0.6], [dur, 0]]);
  for (const [f, q, a, r] of [[320, 0.7, 1.1, 5], [780 * top, 1.6, 1, 7], [1750 * top, 2.2, 0.55, 9], [4200, 0.6, 0.22, 14]]) { const g = flut(r, 0.72, 1.32), pan = flut(4, -0.7, 0.7); hiss(o, { at, dur, f: (t) => f * g(t) * (0.7 + 0.6 * Math.sin((Math.PI * t) / dur)), q, amp: amp * a, env: mul(env, flut(r + 3, 0.5, 1.15)), wide: pan }); }
}
// trovão: estalo seco, rasgo e ronco que rola ao longe
function thunder(o, at, dur, amp) {
  zapInto(o, at, 0.14, amp * 0.55); for (let i = 0; i < 7; i++) hiss(o, { at: at + i * R(0.008, 0.026), dur: 0.09, f: R(1200, 5200), q: 0.5, amp: amp * R(0.6, 1.5), env: decay(R(0.006, 0.02), 0.0003), drive: 2, wide: () => R(-0.5, 0.5) });
  hiss(o, { at: at + 0.03, dur, f: lerpEnv([[0, 1500], [dur * 0.2, 420], [dur, 75]]), mode: 'lp', q: 0.7, amp: amp * 2.4, env: mul(decay(dur * 0.3, 0.02), flut(11, 0.15, 1.35)), drive: 1.4 }); sine(o, { at: at + 0.02, f: 43, amp: amp * 0.6, dec: dur * 0.16, a: 0.01 });
}
// ambiente contínuo: o fim se funde com o começo
const loop = (d, f, x = 1.2) => () => { const o = make(d + x); f(o, d + x); const n = Math.floor(d * SR), m = Math.floor(x * SR); return o.map((c) => { for (let i = 0; i < m; i++) { const k = i / m; c[i] = c[i] * Math.sin((k * Math.PI) / 2) + c[n + i] * Math.cos((k * Math.PI) / 2); } return c.slice(0, n); }); };
function bird(o, at, f, pan, amp) { let t = at; const n = 2 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) { sine(o, { at: t, f: f * R(0.9, 1.15), amp, dec: R(0.018, 0.04), a: 0.012, bend: R(-0.25, 0.35), bendT: 0.03, pan }); t += R(0.07, 0.16); } }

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

  // ---- materiais: brasa que estala, aço que retine, madeira que racha e ametista que tilinta
  fire3: wrap(1.1, (o) => { blaze(o, 0, 0.7, 0.6, 26); rubble(o, 0.01, 0.5, 14, 0.55, [0.2, 0.7]); embers(o, 0.05, 0.9, 22, 0.7); boomBody(o, 0, 0.35, 62, 0.1); }),
  water3: wrap(1.4, (o) => { hiss(o, { dur: 0.03, f: 4200, amp: 1, env: decay(0.005, 0.0002), mode: 'hp' }); for (const [at, f, a] of [[0, 610, 0.8], [0.05, 930, 0.45], [0.13, 1390, 0.28]]) modal(o, f, [[1, 0.3, 0.2], [1.51, 0.24, 0.26], [2.32, 0.2, 0.17], [3.17, 0.14, 0.12], [4.46, 0.1, 0.07], [6.1, 0.06, 0.04]], { at, amp: a, pan: R(-0.5, 0.5) }); hiss(o, { at: 0.02, dur: 0.5, f: 6800, q: 0.9, amp: 0.28, env: mul(decay(0.13, 0.01), flut(120, 0.1, 1.3)) }); boomBody(o, 0, 0.3, 80, 0.07); }),
  earth3: wrap(1, (o) => { for (const [at, a] of [[0, 1], [0.035, 0.7], [0.09, 0.5]]) { snap(o, at, a); modal(o, R(240, 330), [[1, 0.5, 0.05], [2.4, 0.3, 0.03], [4.1, 0.16, 0.018]], { at, amp: a, pan: R(-0.4, 0.4) }); } embers(o, 0.02, 0.5, 26, 0.8); hiss(o, { at: 0.12, dur: 0.6, f: 3600, q: 0.5, amp: 0.2, env: mul(decay(0.2, 0.08), flut(45, 0.1, 1.2)) }); boomBody(o, 0, 0.4, 70, 0.08); }),
  air3: wrap(1.5, (o) => { hiss(o, { dur: 0.03, f: 6000, amp: 0.7, env: decay(0.006, 0.0003), mode: 'hp' }); modal(o, 880, CRYSTAL, { amp: 0.5 }); for (let i = 0; i < 12; i++) { const u = rnd() ** 1.4; modal(o, 880 * [1, 1.5, 2, 2.5, 3, 4][i % 6], [[1, 0.2, 0.2], [2.76, 0.08, 0.09]], { at: 0.02 + u * 0.45, amp: 1 - u * 0.7, pan: R(-0.8, 0.8) }); } }),

  // ---- fogo
  fire0: wrap(1, (o) => { blaze(o, 0, 0.9, 0.9, 12); }),
  fire1: wrap(1.3, (o) => { blaze(o, 0, 1, 0.75, 5); chord(o, 440, [0, 7, 12], (q, f, t) => sine(q, { at: t, f, amp: 0.1, dec: 0.32, a: 0.09, pan: R(-0.5, 0.5) }), 0.02); boomBody(o, 0, 0.35, 70, 0.14); }),
  fire2: wrap(1.2, (o) => { for (let i = 0; i < 9; i++) modal(o, 880 * [1, 1.5, 2, 2.52, 3][i % 5] * R(0.995, 1.005), GLASS, { amp: 0.32 * (1 - i * 0.07), len: 0.5, at: rnd() ** 1.6 * 0.3, pan: R(-0.7, 0.7) }); hiss(o, { dur: 0.05, f: 5200, mode: 'hp', amp: 0.9, env: decay(0.008, 0.0003) }); blaze(o, 0.02, 0.7, 0.4, 5); }),
  // ---- água
  water0: wrap(1, (o) => splash(o, 0, 0.8, 0.8, 0.75)),
  water1: wrap(1.2, (o) => { hiss(o, { dur: 0.05, f: 5200, amp: 1.1, env: decay(0.008, 0.0003), mode: 'hp' }); for (let i = 0; i < 16; i++) { const u = rnd() ** 1.5; modal(o, R(1900, 5600), [[1, 0.24, 0.12], [1.83, 0.12, 0.07], [2.71, 0.08, 0.04]], { at: u * 0.42, amp: 1 - u * 0.7, pan: R(-0.8, 0.8) }); } crackle(o, { dur: 0.4, n: 45, f: [3500, 9500], amp: 0.22, dec: 0.0025 }); hiss(o, { at: 0.03, dur: 0.8, f: 7000, q: 0.6, amp: 0.2, env: mul(decay(0.2, 0.05), flut(40, 0.2, 1)) }); }),
  water2: wrap(1.4, (o) => { splash(o, 0.12, 0.65, 1.5, 1); hiss(o, { dur: 1.2, f: lerpEnv([[0, 260], [0.25, 1500], [1.2, 330]]), q: 0.5, amp: 1, env: mul(lerpEnv([[0, 0], [0.18, 1], [0.4, 0.5], [1.2, 0]]), flut(16, 0.6, 1.2)) }); }),
  // ---- terra
  earth0: wrap(1, (o) => { boomBody(o, 0, 0.55, 58, 0.11); rock(o, 0, 1.9, 0.9, 0); rock(o, 0.045, 1.3, 0.7); rubble(o, 0.07, 0.75, 20, 0.55); hiss(o, { at: 0.02, dur: 0.7, f: 1500, q: 0.5, amp: 0.3, env: mul(decay(0.17, 0.02), flut(60, 0.1, 1.2)) }); }),
  earth1: wrap(1.5, (o) => { rock(o, 0, 1.2, 0.5, 0); chord(o, 880, [0, 7, 12, 19], (q, f, t) => modal(q, f, CRYSTAL, { at: t, amp: 0.3, len: 0.5, pan: R(-0.5, 0.5) }), 0.045); for (let i = 0; i < 12; i++) modal(o, R(1500, 4800), [[1, 0.16, 0.05], [2.3, 0.08, 0.025]], { at: rnd() ** 1.4 * 0.4, pan: R(-0.8, 0.8) }); }),
  earth2: wrap(1, (o) => { for (let i = 0; i < 16; i++) hiss(o, { at: rnd() * 0.6, dur: R(0.03, 0.11), f: R(2200, 7000), q: R(0.7, 1.6), amp: R(0.3, 0.9), env: mul(decay(R(0.01, 0.035), 0.006), flut(130, 0, 1.2)), wide: () => R(-0.6, 0.6) }); modal(o, 440, MARIMBA, { amp: 0.4, len: 0.5 }); modal(o, 659.3, MARIMBA, { amp: 0.3, len: 0.5, at: 0.06 }); snap(o, 0.01, 0.5); snap(o, 0.09, 0.35); }),
  // ---- ar
  air0: wrap(1.05, (o) => wind(o, 0, 1, 0.9)),
  air1: wrap(2, (o) => thunder(o, 0, 1.9, 0.9)),
  air2: wrap(1.1, (o) => { for (let i = 0; i < 6; i++) hiss(o, { at: i * 0.095, dur: 0.17, f: lerpEnv([[0, 500], [0.07, 1700], [0.17, 600]]), q: 0.7, amp: 0.8 * (1 - i * 0.13), env: mul(decay(0.04, 0.03), flut(90, 0.4, 1.1)), wide: () => (i % 2 ? 0.35 : -0.35) }); wind(o, 0, 0.9, 0.3, 1.3); }),

  // ---- varreduras
  beam0: wrap(1.6, (o) => { blaze(o, 0, 1.45, 1, 30); boomBody(o, 0, 0.6, 48, 0.2); hiss(o, { dur: 1.2, f: lerpEnv([[0, 300], [0.25, 2300], [1.2, 420]]), q: 0.5, amp: 0.9, env: lerpEnv([[0, 0], [0.1, 1], [1.2, 0]]), drive: 2, wide: (t) => Math.sin(t * 5) * 0.6 }); }),
  beam1: wrap(1.7, (o) => { hiss(o, { dur: 1.5, f: lerpEnv([[0, 240], [0.3, 2300], [1.5, 380]]), q: 0.45, amp: 1.2, env: mul(lerpEnv([[0, 0], [0.18, 1], [0.6, 0.55], [1.5, 0]]), flut(19, 0.65, 1.2)), wide: (t) => Math.min(0.8, t * 1.4) - 0.4 }); hiss(o, { dur: 1.3, f: 130, mode: 'lp', amp: 1.1, env: mul(lerpEnv([[0, 0], [0.12, 1], [1.3, 0]]), flut(9, 0.6, 1.2)) }); splash(o, 0.05, 0.5, 1.5, 0.8); splash(o, 0.45, 0.45, 1.1, 0.9); }),
  beam2: wrap(1.7, (o) => { for (let i = 0; i < 6; i++) { boomBody(o, i * 0.085, 0.55 - i * 0.06, 54 - i * 2, 0.12); rock(o, i * 0.085, R(1.4, 2.4), 0.8 - i * 0.06); } hiss(o, { dur: 1.5, f: 95, mode: 'lp', q: 1, amp: 1.7, env: mul(lerpEnv([[0, 0], [0.1, 1], [1.5, 0]]), flut(21, 0.3, 1.3)), drive: 1 }); rubble(o, 0.12, 1.3, 46, 0.55); hiss(o, { at: 0.1, dur: 1.3, f: 1900, q: 0.5, amp: 0.3, env: mul(decay(0.4, 0.1), flut(70, 0, 1.2)) }); }),
  beam3: wrap(1.6, (o) => { wind(o, 0, 1.55, 1.15, 1.15); hiss(o, { dur: 1.4, f: 140, mode: 'lp', amp: 1, env: mul(lerpEnv([[0, 0], [0.3, 1], [1.4, 0]]), flut(13, 0.5, 1.2)) }); }),
  // ---- impactos
  boom: wrap(2, (o) => { boomBody(o, 0, 1, 38, 0.32); hiss(o, { dur: 0.05, f: 2800, amp: 1.5, env: decay(0.011, 0.0004), drive: 3 }); hiss(o, { dur: 1.8, f: lerpEnv([[0, 2600], [0.12, 800], [1.8, 80]]), mode: 'lp', amp: 1.7, env: mul(decay(0.34, 0.003), flut(15, 0.4, 1.25)), drive: 2 }); rubble(o, 0.12, 1.2, 20, 0.22); }),
  zap: wrap(0.4, (o) => zapInto(o, 0, 0.22, 0.9)),
  crackIce: wrap(0.8, (o) => { for (const t of [0, 0.03, 0.075]) hiss(o, { at: t, dur: 0.04, f: R(3000, 5500), amp: 1.3 - t * 8, env: decay(0.007, 0.0002), mode: 'hp', wide: () => R(-0.5, 0.5) }); for (let i = 0; i < 16; i++) { const u = rnd() ** 1.7; modal(o, R(1500, 5400), [[1, 0.22, 0.05], [1.71, 0.12, 0.035], [2.6, 0.08, 0.02]], { at: 0.01 + u * 0.4, amp: 1 - u * 0.6, pan: R(-0.8, 0.8) }); } crackle(o, { dur: 0.3, n: 30, f: [2500, 9000], amp: 0.25, dec: 0.002 }); }),
  crackStone: wrap(0.9, (o) => { boomBody(o, 0, 0.35, 85, 0.06); rock(o, 0, 1.5, 1, 0); rock(o, 0.035, 1, 0.7); rubble(o, 0.05, 0.6, 18, 0.5, [0.2, 0.8]); }),
  sizzle: wrap(1.1, (o) => { hiss(o, { dur: 1.05, f: lerpEnv([[0, 6200], [1.05, 2600]]), q: 0.5, amp: 0.8, env: mul(decay(0.26, 0.012), flut(55, 0.35, 1.2)) }); crackle(o, { dur: 0.9, n: 60, f: [2500, 8000], amp: 0.2, dec: 0.002 }); for (let i = 0; i < 9; i++) bubble(o, rnd() * 0.5, R(260, 800), 0.18); }),
  puff: wrap(0.9, (o) => { hiss(o, { dur: 0.8, f: lerpEnv([[0, 1300], [0.8, 260]]), q: 0.5, amp: 1, env: mul(decay(0.16, 0.035), flut(24, 0.5, 1.15)) }); hiss(o, { dur: 0.6, f: 180, mode: 'lp', amp: 0.7, env: decay(0.12, 0.02) }); }),
  // ---- ambiente de cada mundo
  amb0: loop(9, (o, d) => { const g = flut(0.8, 0.35, 1), g2 = flut(1.3, 0.2, 1); hiss(o, { dur: d, f: 520, q: 0.5, amp: 0.3, env: g, wide: flut(0.6, -0.5, 0.5) }); hiss(o, { dur: d, f: 3600, q: 0.5, amp: 0.13, env: mul(g2, flut(26, 0.4, 1.1)) }); for (let i = 0; i < 9; i++) bird(o, R(0.2, d - 1), R(2300, 4300), R(-0.9, 0.9), R(0.05, 0.16)); }),
  amb1: loop(9, (o, d) => { hiss(o, { dur: d, f: mul(() => 190, flut(0.7, 0.7, 1.5)), mode: 'lp', q: 0.8, amp: 0.8, env: flut(0.7, 0.55, 1), wide: flut(0.5, -0.5, 0.5) }); hiss(o, { dur: d, f: 620, q: 0.8, amp: 0.12, env: flut(1.2, 0.1, 1) }); for (let i = 0; i < 9; i++) { let t = R(0, d - 1.2), f = R(260, 700); const p = 3 + Math.floor(rnd() * 6); for (let j = 0; j < p; j++) { bubble(o, t, f * R(0.8, 1.3), R(0.05, 0.14), R(0.03, 0.07)); t += R(0.04, 0.12); } } }),
  amb2: loop(10, (o, d) => { for (const [f, q, a, r] of [[260, 0.6, 0.8, 0.7], [640, 1.3, 0.55, 0.9], [1300, 2, 0.24, 1.2]]) { const g = flut(r, 0.7, 1.4); hiss(o, { dur: d, f: (t) => f * g(t), q, amp: a, env: flut(r, 0.15, 1), wide: flut(0.6, -0.7, 0.7) }); } }),
  amb3: loop(9, (o, d) => { hiss(o, { dur: d, f: 95, mode: 'lp', q: 0.9, amp: 1.5, env: flut(3, 0.45, 1), wide: flut(0.6, -0.4, 0.4) }); hiss(o, { dur: d, f: 480, q: 0.5, amp: 0.22, env: flut(5, 0.2, 1) }); embers(o, 0, d - 0.3, 46, 0.3); for (let i = 0; i < 12; i++) sine(o, { at: R(0, d - 1), f: R(70, 150), amp: R(0.1, 0.24), dec: R(0.04, 0.09), a: 0.012, bend: -0.4, bendT: 0.06, pan: R(-0.7, 0.7) }); }),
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
  const o = SOUNDS[name.split('~')[0]](); let m = 0; // "nome~2" é outra gravação do mesmo som
  for (const c of o) { let x1 = 0, y1 = 0; if (name.startsWith('amb')) for (let i = c.length - 6000; i < c.length; i++) { y1 = c[i] - x1 + 0.9975 * y1; x1 = c[i]; } // contínuo: o filtro já começa em regime
    for (let i = 0; i < c.length; i++) { const y = c[i] - x1 + 0.9975 * y1; x1 = c[i]; y1 = y; c[i] = y * (name.startsWith('amb') ? 1 : Math.min(1, (c.length - i) / 900)); m = Math.max(m, Math.abs(c[i])); } }
  // efeitos ganham corpo com saturação suave; instrumentos ficam limpos
  const k = CLEAN.has(name) ? 0.01 : 1.5, norm = peak / Math.tanh(k);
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
