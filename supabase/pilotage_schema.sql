-- Pilotage financier : réservé au gérant (is_gerant()).
-- Les montants ne sont PAS dans ce dépôt (public) : ils sont uniquement dans la base.
create table if not exists public.pilotage_modele (
  id text primary key,
  valeurs jsonb not null,
  maj_le timestamptz not null default now()
);
create table if not exists public.pilotage_scenarios (
  id text primary key,
  nom text not null,
  ordre bigint not null default 0,
  cellules jsonb not null default '{}'::jsonb,
  lignes jsonb not null default '[]'::jsonb,
  maj_le timestamptz not null default now()
);
alter table public.pilotage_modele enable row level security;
alter table public.pilotage_scenarios enable row level security;
revoke all on public.pilotage_modele, public.pilotage_scenarios from anon, authenticated;
grant select on public.pilotage_modele to authenticated;
grant select, insert, update, delete on public.pilotage_scenarios to authenticated;
create policy pilotage_modele_gerant on public.pilotage_modele
  for select to authenticated using ((select public.is_gerant()));
create policy pilotage_scenarios_gerant on public.pilotage_scenarios
  for all to authenticated using ((select public.is_gerant())) with check ((select public.is_gerant()));
