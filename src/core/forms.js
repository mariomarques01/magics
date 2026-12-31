// Cada elemento tem três formas e um material (o quarto conjunto). As regras não mudam (fogo é sempre fogo),
// mas a aparência, os efeitos e os sons se alternam a cada fase.
import { LEVELS, PER_WORLD } from './levels.js';

export const FORMS = [
  ['Chama', 'Sol', 'Rubi de Fogo', 'Brasa'],
  ['Gota', 'Cristal de Neve', 'Orbe da Maré', 'Aço'],
  ['Rocha Viva', 'Esmeralda', 'Folha Ancestral', 'Madeira'],
  ['Redemoinho', 'Tempestade', 'Pluma Celeste', 'Ametista'],
];
// [fogo, água, terra, ar]
const SETS = [[0, 0, 0, 0], [1, 0, 1, 0], [0, 1, 0, 1], [2, 2, 0, 2], [1, 1, 2, 1], [2, 0, 1, 1], [0, 2, 2, 0], [1, 2, 1, 2]];
// fases de materiais: as quatro peças trocam juntas e ganham nome próprio. Só onde não há pedra, lava nem
// selo, que falam dos elementos (test/board.test.js confere)
export const MATERIALS = new Set([22, 36, 41, 47, 52, 60, 69, 76, 85, 109, 114, 119, 124, 134, 139, 144, 158, 165, 171, 183, 194]);
export const isMat = (f, e) => f[e] === 3; // o elemento `e` está em forma de material?
// Fora dessas, Aço e Madeira também entram misturados aos elementos em duas de cada três fases, a partir da 21. O Aço não aparece onde se
// fala da Água (lava, selo dela, dica), nem a Madeira onde se fala da Terra (pedra, selo dela, dica).
export const MIX_FROM = 20;
const uses = (lv, blocks, word) => blocks.test(lv.map.join('')) || word.test(lv.tip ?? '');
const mix = (f, lv) => [f[0], uses(lv, /[l5]/, /Água/) ? f[1] : 3, uses(lv, /[abc6]/, /Terra/) ? f[2] : 3, f[3]];
export const namesOf = (f) => ['Fogo', 'Água', 'Terra', 'Ar'].map((x, e) => (isMat(f, e) ? FORMS[e][3] : x));
// onde o efeito ainda depende da forma (0 a 2), o material usa a do parente mais próximo
export const kinOf = (f) => f.map((k, e) => (k === 3 ? [0, 1, 0, 0][e] : k));
export const formsOf = (n, lv = LEVELS[n]) => {
  if (MATERIALS.has(n + 1)) return [3, 3, 3, 3];
  const f = SETS[(n + Math.floor(n / PER_WORLD) * 3) % SETS.length]; return n >= MIX_FROM && n % 3 < 2 && lv ? mix(f, lv) : f;
};
export const SET_COUNT = SETS.length;
