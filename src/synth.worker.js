// Prepara as amostras de som fora da linha principal.
import { render } from './synth.js';
onmessage = ({ data }) => { for (const n of data) { const s = render(n); postMessage([n, s], s.map((c) => c.buffer)); } };
