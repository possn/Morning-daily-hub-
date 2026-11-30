-- Prazos da casa e da família (seguro, IUC, inspeção, vacinas…) e jantares da semana.
-- Só o dono, e só com segundo fator (aal2), como as tarefas.
create table if not exists public.deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  due date not null,
  every_months int not null default 0 check (every_months between 0 and 120),
  created_at timestamptz not null default now()
);
create index if not exists deadlines_due_idx on public.deadlines (user_id, due);

create table if not exists public.meals (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  text text not null check (char_length(text) between 1 and 120),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.deadlines enable row level security;
alter table public.meals enable row level security;

create policy "prazos: os meus" on public.deadlines
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "prazos: exige segundo fator" on public.deadlines
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "jantares: os meus" on public.meals
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "jantares: exige segundo fator" on public.meals
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

-- Limpeza diária: jantares com mais de 14 dias saem.
create or replace function public.daily_hub_cleanup() returns void
language sql security definer set search_path = '' as $$
  delete from public.briefs where brief_date < (now() - interval '30 days')::date;
  delete from public.outlook_events
   where end_at < now() - interval '7 days'
     and not (title ~* '^\s*banco\M' and end_at > now() - interval '62 days');
  delete from public.tasks where done_at < now() - interval '30 days';
  delete from public.shopping_items where done_at < now() - interval '2 days';
  delete from public.meals where day < (now() - interval '14 days')::date;
$$;
revoke execute on function public.daily_hub_cleanup() from public, anon, authenticated;
