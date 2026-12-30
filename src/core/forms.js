// Cada elemento tem três formas e um material (o quarto conjunto). As regras não mudam (fogo é sempre fogo),
// mas a aparência, os efeitos e os sons se alternam a cada fase.
import { PER_WORLD } from './levels.js';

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
export const MATERIALS = new Set([22, 36, 41, 47, 52, 60, 69, 76, 85, 109, 114, 119, 124, 134, 139, 144]);
export const isMat = (f) => f[0] === 3;
export const namesOf = (f) => (isMat(f) ? FORMS.map((x) => x[3]) : ['Fogo', 'Água', 'Terra', 'Ar']);
// onde o efeito ainda depende da forma (0 a 2), o material usa a do parente mais próximo
export const kinOf = (f) => (isMat(f) ? [0, 1, 0, 0] : f);
export const formsOf = (n) => (MATERIALS.has(n + 1) ? [3, 3, 3, 3] : SETS[(n + Math.floor(n / PER_WORLD) * 3) % SETS.length]);
export const SET_COUNT = SETS.length;
