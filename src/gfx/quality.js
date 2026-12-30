// Ajuste automático de resolução: baixa quando o aparelho não acompanha e volta quando sobra folga.
// Se nem no mínimo os quadros melhoram (economia de bateria trava em 30 por segundo), a
// resolução não é a culpada: volta ao máximo em vez de deixar tudo borrado à toa.
export const FLOOR = 0.62;
export function governor(start, max = 1) {
  let probe = 0, tested = false, capped = 0, calm = 0, top = max;
  const g = {
    q: Math.min(max, Math.max(FLOOR, start || 0)),
    // ms: tempo médio por quadro na última medição; devolve true se a qualidade mudou
    measure(ms) {
      const was = g.q;
      if (probe) { if (ms <= probe * 1.12) capped = ms; else { g.q = FLOOR; top = FLOOR; } probe = 0; }
      else if (ms > 21) {
        calm = 0;
        if (capped && ms < capped * 1.25) return false;
        capped = 0;
        if (g.q > FLOOR) { g.q = Math.max(FLOOR, g.q - (ms > 38 ? 0.25 : 0.14)); top = Math.max(g.q, Math.min(top, was - 0.05)); }
        else if (!tested) { tested = true; probe = ms; g.q = max; }
      } else if (ms < 17.6 && g.q < top && ++calm >= 6) { calm = 0; g.q = Math.min(top, g.q + 0.12); }
      return g.q !== was;
    },
  };
  return g;
}
