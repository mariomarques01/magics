-- Magics: progresso, placar do desafio diário e compras.
-- Princípio: o jogador só escreve o próprio progresso. Placar e compras são gravados apenas pelo servidor.

create table public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 32768),
  updated_at timestamptz not null default now()
);

create table public.daily_scores (
  day date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 3 and 40),
  score integer not null check (score between 1 and 10000000),
  moves jsonb not null,
  created_at timestamptz not null default now(),
  primary key (day, user_id)
);
create index daily_scores_top_idx on public.daily_scores (day, score desc);
create index daily_scores_user_idx on public.daily_scores (user_id);

create table public.purchases (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product text not null,
  provider text not null,
  provider_ref text not null,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'BRL',
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded')),
  created_at timestamptz not null default now(),
  unique (provider, provider_ref) -- o mesmo aviso de pagamento nunca vale duas vezes
);
create index purchases_user_idx on public.purchases (user_id);

alter table public.progress enable row level security;
alter table public.daily_scores enable row level security;
alter table public.purchases enable row level security;

create policy "progresso: ler o próprio" on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "progresso: criar o próprio" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "progresso: atualizar o próprio" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "placar: todos leem" on public.daily_scores for select to authenticated using (true);
create policy "compras: ler as próprias" on public.purchases for select to authenticated using ((select auth.uid()) = user_id);

-- permissões explícitas: nada além do necessário
revoke all on public.progress, public.daily_scores, public.purchases from anon, authenticated;
grant select, insert, update on public.progress to authenticated;
grant select (day, name, score) on public.daily_scores to authenticated; -- sem user_id nem jogadas
grant select on public.purchases to authenticated;
grant all on public.progress, public.daily_scores, public.purchases to service_role;

create function public.touch_progress() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger progress_touch before update on public.progress for each row execute function public.touch_progress();

-- grava só se for recorde; chamada apenas pela função de servidor "placar"
create function public.save_score(p_day date, p_user uuid, p_name text, p_score integer, p_moves jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.daily_scores as s (day, user_id, name, score, moves) values (p_day, p_user, p_name, p_score, p_moves)
  on conflict (day, user_id) do update set score = excluded.score, moves = excluded.moves, name = excluded.name, created_at = now() where excluded.score > s.score;
$$;
revoke execute on function public.save_score(date, uuid, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_score(date, uuid, text, integer, jsonb) to service_role;
revoke execute on function public.touch_progress() from public, anon, authenticated;
