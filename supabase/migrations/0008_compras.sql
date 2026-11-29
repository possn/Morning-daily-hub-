-- Lista de compras partilhada. O Pedro usa-a na app (segundo fator); a Michele através de uma ligação
-- com token (função «compras»), sem conta. Os itens comprados são apagados ao fim de 2 dias.
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 120),
  section text not null default 'outros',
  added_by text not null default 'P' check (added_by in ('P', 'M')),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists shopping_open_idx on public.shopping_items (user_id, created_at);

alter table public.shopping_items enable row level security;

create policy "compras: as minhas" on public.shopping_items
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "compras: exige segundo fator" on public.shopping_items
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

-- Token próprio da lista (não é o do Atalho: dá acesso só às compras).
insert into public.app_config (key, value)
values ('shopping_token', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (key) do nothing;

-- A app obtém a ligação para partilhar com a Michele.
create or replace function public.shopping_url() returns text
language sql stable security definer set search_path = '' as $$
  select 'https://possn.github.io/Morning-daily-hub-/lista.html#' || t.value
  from public.app_config t, public.app_config o
  where t.key = 'shopping_token' and o.key = 'owner_user_id'
    and o.value = (select auth.uid())::text
    and (select auth.jwt() ->> 'aal') = 'aal2';
$$;
revoke execute on function public.shopping_url() from public, anon;
grant execute on function public.shopping_url() to authenticated;

create or replace function public.daily_hub_cleanup() returns void
language sql security definer set search_path = '' as $$
  delete from public.briefs where brief_date < (now() - interval '30 days')::date;
  delete from public.outlook_events
   where end_at < now() - interval '7 days'
     and not (title ~* '^\s*banco\M' and end_at > now() - interval '62 days');
  delete from public.tasks where done_at < now() - interval '30 days';
  delete from public.shopping_items where done_at < now() - interval '2 days';
$$;
revoke execute on function public.daily_hub_cleanup() from public, anon, authenticated;
