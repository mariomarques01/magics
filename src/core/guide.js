// Próximo passo: diz, em uma frase, como avançar no objetivo e em quais casas.
// el: elemento a combinar (0 a 3, ou null); on: o que há no tabuleiro; cells: casas a destacar.
import { RELIC } from './board.js';

const ELS = ['Fogo', 'Água', 'Terra', 'Ar'], KIND = ['fire', 'water', 'earth', 'air'];
const BLOCK = { ice: [0, 'ao lado do gelo'], lava: [1, 'ao lado da lava'], stone: [2, 'ao lado da pedra'], fog: [3, 'na névoa ou ao lado dela'] };
const where = (b, ok) => b.cells.flatMap((c, i) => (!c.void && ok(c, i) ? [i] : []));

export function guide(b, k, EL = ELS) {
  if (KIND.includes(k)) { const el = KIND.indexOf(k); return { el, on: null, text: `Combine 3 ou mais de ${EL[el]}`, cells: where(b, (c) => c.piece?.type === el) }; }
  if (BLOCK[k]) { const [el, at] = BLOCK[k]; return { el, on: k, text: `Combine ${at}. ${EL[el]} quebra mais rápido`, cells: where(b, (c) => (k === 'fog' ? c.fog : c.blocker === k)) }; }
  if (k === 'seal') { const el = b.cells.find((c) => c.blocker === 'seal')?.el ?? 0; return { el, on: 'seal' + el, text: `Combine ${EL[el]} ao lado do selo de ${EL[el]}`, cells: where(b, (c) => c.blocker === 'seal' && c.el === el) }; }
  if (k === 'rune') return { el: null, on: 'rune1', text: 'Combine qualquer peça em cima das runas', cells: where(b, (c) => c.rune) };
  if (k === 'relic') return { el: null, on: 'relic', text: 'Combine embaixo da relíquia para ela descer', cells: where(b, (c) => c.piece?.type === RELIC) };
  return null;
}

// a troca faz uma combinação do elemento pedido?
export function serves(b, [a, z], g) {
  if (g?.el == null || !b.movable(a) || !b.movable(z)) return 0;
  b.swapRaw(a, z);
  const hit = [a, z].some((i) => b.cells[i].piece?.type === g.el && b.lineThrough(i));
  b.swapRaw(a, z);
  return hit ? 1 : 0;
}
