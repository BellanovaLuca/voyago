-- ===========================================================================
-- Voyago — 0005_currency_and_checklists.sql
-- Aggiunge la valuta per viaggio e il supporto a checklist multiple per viaggio.
-- Idempotente: si può rieseguire senza problemi.
-- ===========================================================================

-- --- Valuta del viaggio (ISO 4217, default EUR) -----------------------------
alter table public.trips
  add column if not exists valuta text not null default 'EUR';

do $$ begin
  alter table public.trips add constraint trips_valuta_len check (char_length(valuta) = 3);
exception when duplicate_object then null; end $$;

-- --- Checklist multiple -----------------------------------------------------
create table if not exists public.checklists (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome       text not null default 'Checklist',
  ordine     integer not null default 0,
  created_at timestamptz not null default now(),
  constraint checklists_nome_len check (char_length(nome) between 1 and 120)
);

create index if not exists idx_checklists_trip on public.checklists (trip_id, ordine);
create index if not exists idx_checklists_user on public.checklists (user_id);

-- Collega le voci a una checklist (oltre al trip_id già presente).
alter table public.checklist_items
  add column if not exists checklist_id uuid references public.checklists(id) on delete cascade;

create index if not exists idx_checklist_items_checklist
  on public.checklist_items (checklist_id, ordine);

-- --- RLS per checklists ------------------------------------------------------
alter table public.checklists enable row level security;

drop policy if exists checklists_select_own on public.checklists;
drop policy if exists checklists_insert_own on public.checklists;
drop policy if exists checklists_update_own on public.checklists;
drop policy if exists checklists_delete_own on public.checklists;

create policy checklists_select_own on public.checklists
  for select using (user_id = auth.uid());
create policy checklists_insert_own on public.checklists
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );
create policy checklists_update_own on public.checklists
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );
create policy checklists_delete_own on public.checklists
  for delete using (user_id = auth.uid());
