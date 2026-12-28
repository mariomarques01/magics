// Recebe { day, moves }, refaz a partida e grava a pontuação que ELA deu (nunca a que o jogo afirma).
import { withSupabase } from 'npm:@supabase/server@1';
import { check, nameOf } from '../_shared/regras.js';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    const id = ctx.userClaims!.id, text = await req.text();
    if (text.length > 4000) return Response.json({ error: 'grande demais' }, { status: 413 });
    let body; try { body = JSON.parse(text); } catch { return Response.json({ error: 'formato inválido' }, { status: 400 }); }
    const r = check(body); if (r.error) return Response.json(r, { status: 422 });
    const name = nameOf(id);
    const { error } = await ctx.supabaseAdmin.rpc('save_score', { p_day: body.day, p_user: id, p_name: name, p_score: r.score, p_moves: body.moves });
    return error ? Response.json({ error: 'tente de novo' }, { status: 500 }) : Response.json({ name, score: r.score });
  }),
};
