// Regras do servidor, sem rede: dá para testar no Node (test/nuvem.test.js).
import { replay, dayNumber } from './jogo.js';

const A = ['Raposa', 'Coruja', 'Lontra', 'Garça', 'Onça', 'Arara', 'Tartaruga', 'Baleia', 'Lebre', 'Águia', 'Capivara', 'Borboleta', 'Gazela', 'Libélula', 'Salamandra', 'Andorinha'];
const B = ['da Aurora', 'do Trovão', 'da Maré', 'da Brasa', 'do Bosque', 'da Névoa', 'do Vulcão', 'da Geada', 'do Vento', 'da Lua', 'do Cristal', 'da Chuva', 'do Coral', 'da Montanha', 'do Sol', 'da Raiz'];
// apelido sorteado a partir do id: ninguém digita nome, então não há o que moderar
export function nameOf(id) {
  let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return `${A[h & 15]} ${B[(h >>> 4) & 15]} ${1000 + ((h >>> 8) % 9000)}`;
}
// devolve { score } se a partida enviada é real, ou { error }
export function check(body, now = new Date()) {
  const { day, moves } = body ?? {};
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) return { error: 'dia inválido' };
  if (!(Math.abs(dayNumber(day) - Math.floor(now.getTime() / 864e5)) <= 1)) return { error: 'fora do prazo' }; // um dia de folga por causa dos fusos
  const r = replay(day, moves);
  if (!r) return { error: 'partida inválida' };
  return r.won ? { score: r.score } : { error: 'desafio não vencido' };
}
