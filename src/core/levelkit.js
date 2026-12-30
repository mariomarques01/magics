// Formato de uma fase: jogadas, objetivos, pontos das estrelas, mapa e dica.
export const L = (moves, goals, stars, map, tip, more) => ({ moves, goals, stars, map: map.trim().split(/\s+/), tip, ...more });
// Aperto geral: cada partida tem 10% menos jogadas do que a calibragem deu. Para mudar a dificuldade do jogo todo, mexa só aqui
// (e rode npm run nuvem). As ferramentas de calibragem usam TIGHT=1 para medir sem o aperto.
export const TIGHT = +(globalThis.process?.env?.TIGHT ?? 0.9);
export const tight = (moves) => Math.round(moves * TIGHT);
