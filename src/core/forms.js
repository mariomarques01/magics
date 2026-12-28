// Cada elemento tem três formas. As regras não mudam (fogo é sempre fogo),
// mas a aparência, os efeitos e os sons se alternam a cada fase.
import { PER_WORLD } from './levels.js';

export const FORMS = [
  ['Chama', 'Sol', 'Rubi de Fogo'],
  ['Gota', 'Cristal de Neve', 'Orbe da Maré'],
  ['Rocha Viva', 'Esmeralda', 'Folha Ancestral'],
  ['Redemoinho', 'Tempestade', 'Pluma Celeste'],
];
// [fogo, água, terra, ar]
const SETS = [[0, 0, 0, 0], [1, 0, 1, 0], [0, 1, 0, 1], [2, 2, 0, 2], [1, 1, 2, 1], [2, 0, 1, 1], [0, 2, 2, 0], [1, 2, 1, 2]];
export const formsOf = (n) => SETS[(n + Math.floor(n / PER_WORLD) * 3) % SETS.length];
export const SET_COUNT = SETS.length;
