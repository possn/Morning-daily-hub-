-- Leituras (PubMed) que se acumulam até o Pedro as marcar como lidas.
-- O job (service role) junta novas todas as manhãs; a app esconde as marcadas com seen_at.
create table if not exists public.readings (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pmid text not null check (pmid ~ '^[0-9]{1,10}$'),
  item jsonb not null,
  added_at timestamptz not null default now(),
  seen_at timestamptz,
  primary key (user_id, pmid)
);
create index if not exists readings_unseen_idx on public.readings (user_id, added_at desc) where seen_at is null;

alter table public.readings enable row level security;

create policy "leituras: as minhas" on public.readings
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "leituras: exige segundo fator" on public.readings
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2');

grant select, update on public.readings to authenticated;
