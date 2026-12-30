// Formato de uma fase: jogadas, objetivos, pontos das estrelas, mapa e dica.
export const L = (moves, goals, stars, map, tip, more) => ({ moves, goals, stars, map: map.trim().split(/\s+/), tip, ...more });
