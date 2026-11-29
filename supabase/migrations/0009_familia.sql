-- Versão família: a Michele entra com conta própria (e segundo fator) e vê só o que é partilhado:
-- lista de compras, bancos dos dois, calendário da família e feriados, e o tempo.
-- Os emails, tarefas, resumo, leituras e o calendário do hospital do Pedro continuam só dele.
-- A conta dela fica em app_config.family_user_id; as tarefas dela são dela (política já existente).

-- Dono dos dados partilhados, se quem pede é a Michele; null para os outros.
create or replace function public.family_owner() returns uuid
language sql stable security definer set search_path = '' as $$
  select o.value::uuid
  from public.app_config f, public.app_config o
  where f.key = 'family_user_id' and o.key = 'owner_user_id'
    and f.value = (select auth.uid())::text;
$$;
revoke execute on function public.family_owner() from public, anon;
grant execute on function public.family_owner() to authenticated;

create policy "outlook: familia ve o partilhado" on public.outlook_events
  for select to authenticated
  using (
    user_id = (select public.family_owner())
    and (coalesce(calendar, '') ~* '(fam[ií]l|feriad|holiday|anivers|birthday)' or title ~* '^\s*banco\M')
  );

create policy "compras: familia" on public.shopping_items
  for all to authenticated
  using (user_id = (select public.family_owner()))
  with check (user_id = (select public.family_owner()));

-- Quem sou eu na app, e o tempo do último brief (sem o resto do brief).
create or replace function public.whoami() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when (select auth.jwt() ->> 'aal') is distinct from 'aal2' then null
    when exists (select 1 from public.app_config where key = 'owner_user_id' and value = (select auth.uid())::text)
      then jsonb_build_object('role', 'owner')
    when public.family_owner() is not null then jsonb_build_object(
      'role', 'family',
      'owner', public.family_owner(),
      'weather', (select b.payload -> 'weather' from public.briefs b
                  where b.user_id = public.family_owner() order by b.brief_date desc limit 1))
    else jsonb_build_object('role', 'none')
  end;
$$;
revoke execute on function public.whoami() from public, anon;
grant execute on function public.whoami() to authenticated;

-- Liga a conta da Michele (criada antes em Authentication › Users): é a única conta além da do Pedro.
insert into public.app_config (key, value)
select 'family_user_id', u.id::text
from auth.users u
where u.id::text <> (select value from public.app_config where key = 'owner_user_id')
order by u.created_at desc
limit 1
on conflict (key) do update set value = excluded.value, updated_at = now();
