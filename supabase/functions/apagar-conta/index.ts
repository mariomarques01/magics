// Apaga o próprio jogador e, em cascata, progresso, placar e compras.
import { withSupabase } from 'npm:@supabase/server@1';

export default {
  fetch: withSupabase({ auth: 'user' }, async (_req, ctx) => {
    const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(ctx.userClaims!.id); // só o dono da sessão
    return error ? Response.json({ error: 'tente de novo' }, { status: 500 }) : Response.json({ ok: true });
  }),
};
