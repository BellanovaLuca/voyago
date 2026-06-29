-- ===========================================================================
-- Voyago — 0002_rls.sql
-- Row Level Security: ogni utente vede e modifica SOLO i propri dati.
-- Esegui dopo 0001_schema.sql.
--
-- Strategia: ogni tabella ha `user_id` (default auth.uid()) per policy rapide
-- e indicizzate. Su insert/update verifichiamo anche la proprietà del record
-- padre (trip/day/stop) per impedire riferimenti cross-tenant.
-- ===========================================================================

alter table public.profiles        enable row level security;
alter table public.trips           enable row level security;
alter table public.days            enable row level security;
alter table public.stops           enable row level security;
alter table public.attachments     enable row level security;
alter table public.checklist_items enable row level security;

-- --- profiles ---------------------------------------------------------------
drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

create policy profiles_select_own on public.profiles
  for select using (id = auth.uid());
create policy profiles_insert_own on public.profiles
  for insert with check (id = auth.uid());
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- --- trips ------------------------------------------------------------------
drop policy if exists trips_select_own on public.trips;
drop policy if exists trips_insert_own on public.trips;
drop policy if exists trips_update_own on public.trips;
drop policy if exists trips_delete_own on public.trips;

create policy trips_select_own on public.trips
  for select using (user_id = auth.uid());
create policy trips_insert_own on public.trips
  for insert with check (user_id = auth.uid());
create policy trips_update_own on public.trips
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy trips_delete_own on public.trips
  for delete using (user_id = auth.uid());

-- --- days -------------------------------------------------------------------
drop policy if exists days_select_own on public.days;
drop policy if exists days_insert_own on public.days;
drop policy if exists days_update_own on public.days;
drop policy if exists days_delete_own on public.days;

create policy days_select_own on public.days
  for select using (user_id = auth.uid());
create policy days_insert_own on public.days
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );
create policy days_update_own on public.days
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );
create policy days_delete_own on public.days
  for delete using (user_id = auth.uid());

-- --- stops ------------------------------------------------------------------
drop policy if exists stops_select_own on public.stops;
drop policy if exists stops_insert_own on public.stops;
drop policy if exists stops_update_own on public.stops;
drop policy if exists stops_delete_own on public.stops;

create policy stops_select_own on public.stops
  for select using (user_id = auth.uid());
create policy stops_insert_own on public.stops
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.days d where d.id = day_id and d.user_id = auth.uid())
  );
create policy stops_update_own on public.stops
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.days d where d.id = day_id and d.user_id = auth.uid())
  );
create policy stops_delete_own on public.stops
  for delete using (user_id = auth.uid());

-- --- attachments ------------------------------------------------------------
drop policy if exists attachments_select_own on public.attachments;
drop policy if exists attachments_insert_own on public.attachments;
drop policy if exists attachments_update_own on public.attachments;
drop policy if exists attachments_delete_own on public.attachments;

create policy attachments_select_own on public.attachments
  for select using (user_id = auth.uid());
create policy attachments_insert_own on public.attachments
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.stops s where s.id = stop_id and s.user_id = auth.uid())
  );
create policy attachments_update_own on public.attachments
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.stops s where s.id = stop_id and s.user_id = auth.uid())
  );
create policy attachments_delete_own on public.attachments
  for delete using (user_id = auth.uid());

-- --- checklist_items --------------------------------------------------------
drop policy if exists checklist_select_own on public.checklist_items;
drop policy if exists checklist_insert_own on public.checklist_items;
drop policy if exists checklist_update_own on public.checklist_items;
drop policy if exists checklist_delete_own on public.checklist_items;

create policy checklist_select_own on public.checklist_items
  for select using (user_id = auth.uid());
create policy checklist_insert_own on public.checklist_items
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );
create policy checklist_update_own on public.checklist_items
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );
create policy checklist_delete_own on public.checklist_items
  for delete using (user_id = auth.uid());
