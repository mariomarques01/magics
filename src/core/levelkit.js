// Formato de uma fase: jogadas, objetivos, pontos das estrelas, mapa e dica.
export const L = (moves, goals, stars, map, tip) => ({ moves, goals, stars, map: map.trim().split(/\s+/), tip });
// `learn` apresenta uma reação ou obstáculo novo na abertura da fase
export const V = (learn, lv) => ({ ...lv, learn });
