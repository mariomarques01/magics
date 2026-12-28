// Jogador automático "razoável": usado para calibrar e validar as fases.
import { Board, CHARGE, RELIC, mulberry } from './board.js';

function clone(b) {
  const c = Object.create(Board.prototype);
  Object.assign(c, b, { count: { ...b.count }, power: b.power && [...b.power], star: b.star && { ...b.star }, cells: b.cells.map((x) => ({ ...x, piece: x.piece && { ...x.piece } })) });
  c.rng = mulberry(1);
  return c;
}
const need = (b) => b.goals.reduce((s, g) => s + b.goalLeft(g) / (g.n || 1), 0);

export const evaluate = (b, [a, z]) => worth(b, (c) => c.play(a, z));
export const evaluateCast = (b, i, el) => worth(b, (c) => c.cast(i, el));
function worth(b, act) {
  const c = clone(b), before = need(b);
  const it = act(c);
  let v = 0;
  for (const ph of it) {
    if (ph.k !== 'blast') continue;
    v += ph.clears.length * 0.01 + ph.damage.reduce((s, d) => s + (d.kind === 'spring' ? 0.03 : 0.12), 0) + ph.runes.length * 0.15 + ph.created.length * 0.15 + (ph.star ? 0.4 : 0) + ph.reactions.reduce((s, r) => s + r.cells.length * 0.05, 0);
    for (const cl of ph.clears) {
      const [x, y] = c.xy(cl.i);
      for (let k = 0; k < y; k++) if (c.cells[k * c.w + x].piece?.type === RELIC) v += 0.15;
    }
    break;
  }
  return v + (before - need(c)) * 6;
}

// melhor casa para soltar um poder cheio
export const bestCast = (b, el) => b.cells.flatMap((c, i) => (b.canCast(i, el) ? [[evaluateCast(b, i, el), i]] : [])).sort((p, q) => q[0] - p[0])[0][1];

export function autoplay(level, seed, skill = 1, maxMoves = level.moves) {
  const rng = mulberry(seed);
  const b = new Board({ ...level, moves: maxMoves }, rng);
  let casts = 0;
  while (b.moves > 0 && !b.won()) {
    const el = b.power ? b.power.findIndex((v) => v >= CHARGE) : -1;
    if (el >= 0) {
      let i; if (rng() < skill) i = bestCast(b, el); else do i = Math.floor(rng() * b.cells.length); while (!b.canCast(i, el));
      casts++; for (const _ of b.cast(i, el)) { /* consome as fases */ } continue;
    }
    let opts = b.possibleMoves();
    if (!opts.length) break;
    if (rng() < skill) opts = opts.map((m) => [evaluate(b, m), m]).sort((p, q) => q[0] - p[0]).map((p) => p[1]);
    else opts = [opts[Math.floor(rng() * opts.length)]];
    for (const _ of b.play(...opts[0])) { /* consome as fases */ }
  }
  const won = b.won(), used = maxMoves - b.moves;
  return { won, used, casts, board: b };
}
