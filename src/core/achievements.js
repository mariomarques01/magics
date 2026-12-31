// Conquistas: os mesmos códigos devem ser cadastrados no Steamworks (e, depois, no Play Games e no Game Center).
const won = (s) => s.stars.filter((v) => v > 0).length, total = (s) => s.stars.reduce((a, b) => a + (b || 0), 0);
export const ACHIEVEMENTS = [
  ['PRIMEIRA_FASE', 'Primeiro sopro', 'Vença a primeira fase', (s) => won(s) >= 1],
  ['CICLO_1', 'Primeiro ciclo', 'Vença as 32 fases do dia', (s) => won(s) >= 32],
  ['CICLO_2', 'Fim de tarde', 'Vença as 64 primeiras fases', (s) => won(s) >= 64],
  ['CICLO_3', 'Forja do Mundo', 'Vença as 100 primeiras fases', (s) => won(s) >= 100],
  ['CICLO_4', 'Coroa dos Elementos', 'Vença as 150 primeiras fases', (s) => won(s) >= 150],
  ['CICLO_5', 'Coroa do Infinito', 'Vença as 200 fases', (s) => won(s) >= 200],
  ['ESTRELAS_100', 'Constelação', 'Junte 100 estrelas', (s) => total(s) >= 100],
  ['ESTRELAS_300', 'Céu completo', 'Junte 300 estrelas', (s) => total(s) >= 300],
  ['SEQUENCIA_5', 'Embalo', 'Vença 5 fases seguidas', (s) => s.streak >= 5],
  ['DESAFIO_1', 'Desafiante', 'Vença um desafio do dia', (s) => s.daily.top > 0],
  ['DESAFIO_7', 'Semana inteira', 'Vença o desafio por 7 dias seguidos', (s) => s.daily.streak >= 7],
  ['EVENTO', 'Elemento em festa', 'Leve todos os prêmios de um evento da semana', (s) => s.week.got >= 4],
];
export const earned = (s) => ACHIEVEMENTS.filter(([, , , ok]) => ok(s)).map(([id]) => id);
