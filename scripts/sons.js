// Renderiza os sons em WAV e mostra medidas: npm run sons -- <pasta>
import fs from 'node:fs';
import { SR, SOUNDS, render } from '../src/synth.js';
const dir = process.argv[2]; if (dir) fs.mkdirSync(dir, { recursive: true });
for (const n of Object.keys(SOUNDS)) {
  const t0 = performance.now(), [l, r] = render(n), ms = performance.now() - t0; let e = 0, pk = 0, zc = 0;
  for (let i = 0; i < l.length; i++) { e += l[i] ** 2; pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); if (i && l[i] * l[i - 1] < 0) zc++; }
  console.log(n.padEnd(11), `${(l.length / SR).toFixed(2)}s pico ${pk.toFixed(2)} rms ${Math.sqrt(e / l.length).toFixed(3)} ~${Math.round((zc * SR) / l.length / 2)}Hz ${ms.toFixed(0)}ms`);
  if (dir) { const b = Buffer.alloc(44 + l.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + l.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(l.length * 4, 40); for (let i = 0; i < l.length; i++) { b.writeInt16LE(l[i] * 32767, 44 + i * 4); b.writeInt16LE(r[i] * 32767, 46 + i * 4); } fs.writeFileSync(`${dir}/${n}.wav`, b); }
}
