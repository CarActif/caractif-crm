-- Vérification + correctif RLS pour la checklist qualité.
-- À coller tel quel dans le SQL Editor Supabase et exécuter (Run).

select count(*) as total_points_avant from public.checklist_points;

drop policy if exists "checklist_categories_select" on public.checklist_categories;
create policy "checklist_categories_select" on public.checklist_categories
  for select using (true);

drop policy if exists "checklist_points_select" on public.checklist_points;
create policy "checklist_points_select" on public.checklist_points
  for select using (true);

drop policy if exists "mandat_checklist_responses_select" on public.mandat_checklist_responses;
create policy "mandat_checklist_responses_select" on public.mandat_checklist_responses
  for select using (true);

drop policy if exists "mandat_checklist_responses_insert" on public.mandat_checklist_responses;
create policy "mandat_checklist_responses_insert" on public.mandat_checklist_responses
  for insert with check (true);

drop policy if exists "mandat_checklist_responses_update" on public.mandat_checklist_responses;
create policy "mandat_checklist_responses_update" on public.mandat_checklist_responses
  for update using (true) with check (true);

select count(*) as total_points_apres from public.checklist_points;

notify pgrst, 'reload schema';
