-- A conta da Michele entra só com email e password (sem código de 6 dígitos): o que ela vê é só a
-- parte da família (calendário da família, bancos e lista de compras). O Pedro continua a precisar do código.

create or replace function public.is_family() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_config where key = 'family_user_id' and value = (select auth.uid())::text);
$$;
revoke execute on function public.is_family() from public, anon;
grant execute on function public.is_family() to authenticated;

alter policy "outlook: exige segundo fator" on public.outlook_events
  using ((select auth.jwt() ->> 'aal') = 'aal2' or (select public.is_family()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or (select public.is_family()));
alter policy "compras: exige segundo fator" on public.shopping_items
  using ((select auth.jwt() ->> 'aal') = 'aal2' or (select public.is_family()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or (select public.is_family()));
alter policy "tasks: exige segundo fator" on public.tasks
  using ((select auth.jwt() ->> 'aal') = 'aal2' or (select public.is_family()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or (select public.is_family()));

-- whoami: o papel sabe-se antes do código (para a app não o pedir à Michele).
create or replace function public.whoami() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when public.family_owner() is not null then jsonb_build_object(
      'role', 'family',
      'owner', public.family_owner(),
      'weather', (select b.payload -> 'weather' from public.briefs b
                  where b.user_id = public.family_owner() order by b.brief_date desc limit 1))
    when exists (select 1 from public.app_config where key = 'owner_user_id' and value = (select auth.uid())::text)
      then jsonb_build_object('role', 'owner')
    else jsonb_build_object('role', 'none')
  end;
$$;
