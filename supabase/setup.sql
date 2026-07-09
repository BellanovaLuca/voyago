-- ============================================================
-- Voyago — setup completo del database (esegui tutto in una volta)
-- Generato concatenando supabase/migrations/0001..0006
-- ============================================================

-- >>>>>>>>>>>>>>>>>>>> supabase/migrations/0001_schema.sql <<<<<<<<<<<<<<<<<<<<
-- ===========================================================================
-- Voyago — 0001_schema.sql
-- Tabelle, enum, indici e trigger. Esegui questo file per primo nello
-- SQL Editor di Supabase (oppure `supabase db push` con la CLI).
-- ===========================================================================

create extension if not exists "pgcrypto";

-- --- Enum -------------------------------------------------------------------
do $$ begin
  create type public.stop_category as enum (
    'sightseeing','food','lodging','transport','activity',
    'shopping','nature','nightlife','culture','relax','other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.attachment_type as enum ('photo','document');
exception when duplicate_object then null; end $$;

-- --- Helper: updated_at -----------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- --- profiles ---------------------------------------------------------------
create table if not exists public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  display_name      text,
  geocoding_enabled boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- crea automaticamente il profilo alla registrazione di un nuovo utente
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- --- trips ------------------------------------------------------------------
create table if not exists public.trips (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome               text not null,
  destinazione       text,
  data_inizio        date,
  data_fine          date,
  immagine_copertina text,
  note               text,
  geocoding_enabled  boolean,                 -- null => eredita il default del profilo
  is_archived        boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint trips_date_order check (
    data_fine is null or data_inizio is null or data_fine >= data_inizio
  ),
  constraint trips_nome_len check (char_length(nome) between 1 and 200)
);

create index if not exists idx_trips_user
  on public.trips (user_id, is_archived, created_at desc);

drop trigger if exists trg_trips_updated_at on public.trips;
create trigger trg_trips_updated_at
  before update on public.trips
  for each row execute function public.set_updated_at();

-- --- days -------------------------------------------------------------------
create table if not exists public.days (
  id              uuid primary key default gen_random_uuid(),
  trip_id         uuid not null references public.trips(id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data            date,
  ordine          integer not null default 0,
  note_del_giorno text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_days_trip on public.days (trip_id, ordine);
create index if not exists idx_days_user on public.days (user_id);

drop trigger if exists trg_days_updated_at on public.days;
create trigger trg_days_updated_at
  before update on public.days
  for each row execute function public.set_updated_at();

-- --- stops ------------------------------------------------------------------
create table if not exists public.stops (
  id                         uuid primary key default gen_random_uuid(),
  day_id                     uuid not null references public.days(id) on delete cascade,
  user_id                    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ordine                     integer not null default 0,
  luogo_di_interesse         text,
  attivita                   text,
  ora                        time,
  durata_minuti              integer,
  costo                      numeric(12,2),
  indirizzo                  text,
  lat                        double precision,
  lng                        double precision,
  distanza_dal_precedente_km numeric(10,2),
  durata_tragitto_min        integer,
  categoria                  public.stop_category not null default 'other',
  note                       text,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  constraint stops_durata_pos check (durata_minuti is null or durata_minuti >= 0),
  constraint stops_costo_pos  check (costo is null or costo >= 0),
  constraint stops_lat_range  check (lat is null or (lat between -90 and 90)),
  constraint stops_lng_range  check (lng is null or (lng between -180 and 180)),
  constraint stops_dist_pos   check (distanza_dal_precedente_km is null or distanza_dal_precedente_km >= 0),
  constraint stops_trag_pos   check (durata_tragitto_min is null or durata_tragitto_min >= 0)
);

create index if not exists idx_stops_day  on public.stops (day_id, ordine);
create index if not exists idx_stops_user on public.stops (user_id);

drop trigger if exists trg_stops_updated_at on public.stops;
create trigger trg_stops_updated_at
  before update on public.stops
  for each row execute function public.set_updated_at();

-- --- attachments ------------------------------------------------------------
create table if not exists public.attachments (
  id         uuid primary key default gen_random_uuid(),
  stop_id    uuid not null references public.stops(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo       public.attachment_type not null default 'document',
  file_url   text not null,
  file_path  text,                -- percorso nello Storage, usato per la cancellazione
  nome       text,
  mime_type  text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create index if not exists idx_attachments_stop on public.attachments (stop_id);
create index if not exists idx_attachments_user on public.attachments (user_id);

-- --- checklist_items --------------------------------------------------------
create table if not exists public.checklist_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  testo      text not null,
  completato boolean not null default false,
  categoria  text,
  ordine     integer not null default 0,
  created_at timestamptz not null default now(),
  constraint checklist_testo_len check (char_length(testo) between 1 and 500)
);

create index if not exists idx_checklist_trip on public.checklist_items (trip_id, ordine);
create index if not exists idx_checklist_user on public.checklist_items (user_id);

-- >>>>>>>>>>>>>>>>>>>> supabase/migrations/0002_rls.sql <<<<<<<<<<<<<<<<<<<<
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

-- >>>>>>>>>>>>>>>>>>>> supabase/migrations/0003_storage.sql <<<<<<<<<<<<<<<<<<<<
-- ===========================================================================
-- Voyago — 0003_storage.sql
-- Bucket di Storage e policy. Esegui dopo 0002_rls.sql.
--
-- Convenzione dei path: il PRIMO segmento della cartella è sempre l'user id,
-- es. `<user_id>/<trip_id>/<file>`. Le policy verificano quel segmento.
-- ===========================================================================

-- Bucket pubblico per le immagini di copertina dei viaggi (lettura pubblica,
-- scrittura solo del proprietario).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trip-covers', 'trip-covers', true, 5242880,
  array['image/png','image/jpeg','image/webp','image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Bucket privato per allegati (biglietti, prenotazioni, foto): accesso via
-- signed URL, scrittura/lettura solo del proprietario.
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 26214400)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

-- --- Policy: trip-covers ----------------------------------------------------
drop policy if exists covers_read_all   on storage.objects;
drop policy if exists covers_insert_own on storage.objects;
drop policy if exists covers_update_own on storage.objects;
drop policy if exists covers_delete_own on storage.objects;

create policy covers_read_all on storage.objects
  for select using (bucket_id = 'trip-covers');

create policy covers_insert_own on storage.objects
  for insert with check (
    bucket_id = 'trip-covers' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy covers_update_own on storage.objects
  for update using (
    bucket_id = 'trip-covers' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy covers_delete_own on storage.objects
  for delete using (
    bucket_id = 'trip-covers' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- --- Policy: attachments (privato, owner-only su tutte le operazioni) --------
drop policy if exists attachments_select_own on storage.objects;
drop policy if exists attachments_insert_own on storage.objects;
drop policy if exists attachments_update_own on storage.objects;
drop policy if exists attachments_delete_own on storage.objects;

create policy attachments_select_own on storage.objects
  for select using (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy attachments_insert_own on storage.objects
  for insert with check (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy attachments_update_own on storage.objects
  for update using (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy attachments_delete_own on storage.objects
  for delete using (
    bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- >>>>>>>>>>>>>>>>>>>> supabase/migrations/0004_functions.sql <<<<<<<<<<<<<<<<<<<<
-- ===========================================================================
-- Voyago — 0004_functions.sql
-- Funzione di duplicazione viaggio (atomica). SECURITY INVOKER: rispetta la
-- RLS, quindi un utente può duplicare solo i propri viaggi.
-- Gli allegati (file su Storage) NON vengono duplicati di proposito.
-- ===========================================================================

create or replace function public.duplicate_trip(p_trip_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_new_trip uuid;
  v_day record;
  v_new_day uuid;
begin
  insert into public.trips (
    user_id, nome, destinazione, data_inizio, data_fine,
    immagine_copertina, note, geocoding_enabled
  )
  select
    user_id, nome || ' (copia)', destinazione, data_inizio, data_fine,
    immagine_copertina, note, geocoding_enabled
  from public.trips
  where id = p_trip_id and user_id = auth.uid()
  returning id into v_new_trip;

  if v_new_trip is null then
    raise exception 'Viaggio non trovato o non autorizzato';
  end if;

  for v_day in
    select * from public.days
    where trip_id = p_trip_id and user_id = auth.uid()
    order by ordine
  loop
    insert into public.days (trip_id, user_id, data, ordine, note_del_giorno)
    values (v_new_trip, v_day.user_id, v_day.data, v_day.ordine, v_day.note_del_giorno)
    returning id into v_new_day;

    insert into public.stops (
      day_id, user_id, ordine, luogo_di_interesse, attivita, ora, durata_minuti,
      costo, indirizzo, lat, lng, distanza_dal_precedente_km, durata_tragitto_min,
      categoria, note
    )
    select
      v_new_day, user_id, ordine, luogo_di_interesse, attivita, ora, durata_minuti,
      costo, indirizzo, lat, lng, distanza_dal_precedente_km, durata_tragitto_min,
      categoria, note
    from public.stops
    where day_id = v_day.id and user_id = auth.uid();
  end loop;

  insert into public.checklist_items (trip_id, user_id, testo, completato, categoria, ordine)
  select v_new_trip, user_id, testo, completato, categoria, ordine
  from public.checklist_items
  where trip_id = p_trip_id and user_id = auth.uid();

  return v_new_trip;
end;
$$;

-- >>>>>>>>>>>>>>>>>>>> supabase/migrations/0005_currency_and_checklists.sql <<<<<<<<<<<<<<<<<<<<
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


-- >>>>>>>>>>>>>>>>>>>> supabase/migrations/0006_duplicate_trip_v2.sql <<<<<<<<<<<<<<<<<<<<
-- ===========================================================================
-- Voyago — 0006_duplicate_trip_v2.sql
-- Allinea duplicate_trip allo schema della 0005: la versione precedente non
-- copiava la valuta (la copia tornava a EUR) e copiava le voci di checklist
-- senza checklist_id, rendendole invisibili nell'app (la UI raggruppa per
-- lista). Ora duplica anche le checklists mappando le voci sulle nuove liste.
-- Include un backfill che rende di nuovo visibili le voci orfane già create.
-- Idempotente: si può rieseguire senza problemi.
-- ===========================================================================

create or replace function public.duplicate_trip(p_trip_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_new_trip uuid;
  v_day record;
  v_new_day uuid;
  v_list record;
  v_new_list uuid;
begin
  insert into public.trips (
    user_id, nome, destinazione, data_inizio, data_fine,
    immagine_copertina, note, geocoding_enabled, valuta
  )
  select
    user_id, nome || ' (copia)', destinazione, data_inizio, data_fine,
    immagine_copertina, note, geocoding_enabled, valuta
  from public.trips
  where id = p_trip_id and user_id = auth.uid()
  returning id into v_new_trip;

  if v_new_trip is null then
    raise exception 'Viaggio non trovato o non autorizzato';
  end if;

  for v_day in
    select * from public.days
    where trip_id = p_trip_id and user_id = auth.uid()
    order by ordine
  loop
    insert into public.days (trip_id, user_id, data, ordine, note_del_giorno)
    values (v_new_trip, v_day.user_id, v_day.data, v_day.ordine, v_day.note_del_giorno)
    returning id into v_new_day;

    insert into public.stops (
      day_id, user_id, ordine, luogo_di_interesse, attivita, ora, durata_minuti,
      costo, indirizzo, lat, lng, distanza_dal_precedente_km, durata_tragitto_min,
      categoria, note
    )
    select
      v_new_day, user_id, ordine, luogo_di_interesse, attivita, ora, durata_minuti,
      costo, indirizzo, lat, lng, distanza_dal_precedente_km, durata_tragitto_min,
      categoria, note
    from public.stops
    where day_id = v_day.id and user_id = auth.uid();
  end loop;

  -- Checklist: prima le liste (mappando vecchia -> nuova), poi le loro voci.
  for v_list in
    select * from public.checklists
    where trip_id = p_trip_id and user_id = auth.uid()
    order by ordine
  loop
    insert into public.checklists (trip_id, user_id, nome, ordine)
    values (v_new_trip, v_list.user_id, v_list.nome, v_list.ordine)
    returning id into v_new_list;

    insert into public.checklist_items (
      trip_id, checklist_id, user_id, testo, completato, categoria, ordine
    )
    select v_new_trip, v_new_list, user_id, testo, completato, categoria, ordine
    from public.checklist_items
    where checklist_id = v_list.id and user_id = auth.uid();
  end loop;

  -- Voci legacy senza lista (pre-0005 o create dalla vecchia duplicate_trip):
  -- copiate così com'erano, per mantenere la parità con l'originale.
  insert into public.checklist_items (trip_id, user_id, testo, completato, categoria, ordine)
  select v_new_trip, user_id, testo, completato, categoria, ordine
  from public.checklist_items
  where trip_id = p_trip_id and checklist_id is null and user_id = auth.uid();

  return v_new_trip;
end;
$$;

-- ---------------------------------------------------------------------------
-- Backfill: le voci con checklist_id NULL non compaiono nell'app. Ogni viaggio
-- che ne ha riceve una lista "Checklist" a cui vengono agganciate. Eseguito
-- dal ruolo della migration (bypassa RLS), quindi user_id è impostato
-- esplicitamente dal dato esistente.
-- ---------------------------------------------------------------------------
do $$
declare
  v_orphan record;
  v_list uuid;
begin
  for v_orphan in
    select distinct trip_id, user_id
    from public.checklist_items
    where checklist_id is null
  loop
    insert into public.checklists (trip_id, user_id, nome, ordine)
    values (
      v_orphan.trip_id,
      v_orphan.user_id,
      'Checklist',
      coalesce(
        (select max(ordine) + 1 from public.checklists c where c.trip_id = v_orphan.trip_id),
        0
      )
    )
    returning id into v_list;

    update public.checklist_items
      set checklist_id = v_list
      where trip_id = v_orphan.trip_id and checklist_id is null;
  end loop;
end $$;

-- ===========================================================================
-- Voyago — 0007_hardening.sql
-- Correzioni di sicurezza e robustezza emerse dalla gap-analysis:
--   1. RLS checklist_items: verifica anche la proprietà di `checklist_id`.
--   2. default-deny sull'EXECUTE delle funzioni (revoke da public).
--   3. search_path fissato su set_updated_at.
--   4. vincoli di lunghezza sui campi testo liberi.
--   5. allowed_mime_types sul bucket `attachments`.
--   6. RPC delete_user(): cancellazione self-service dell'account (GDPR).
-- ===========================================================================

-- --- 1. RLS checklist_items: proprietà di checklist_id ----------------------
drop policy if exists checklist_insert_own on public.checklist_items;
drop policy if exists checklist_update_own on public.checklist_items;

create policy checklist_insert_own on public.checklist_items
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
    and (
      checklist_id is null
      or exists (
        select 1 from public.checklists c
        where c.id = checklist_id and c.user_id = auth.uid() and c.trip_id = trip_id
      )
    )
  );

create policy checklist_update_own on public.checklist_items
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
    and (
      checklist_id is null
      or exists (
        select 1 from public.checklists c
        where c.id = checklist_id and c.user_id = auth.uid() and c.trip_id = trip_id
      )
    )
  );

-- --- 2. Default-deny EXECUTE sulle funzioni ---------------------------------
revoke all on function public.duplicate_trip(uuid) from public;
grant execute on function public.duplicate_trip(uuid) to authenticated;

-- --- 3. search_path fissato su set_updated_at -------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- --- 4. Vincoli di lunghezza sui campi testo liberi -------------------------
do $$ begin
  alter table public.profiles add constraint profiles_display_name_len
    check (display_name is null or char_length(display_name) <= 120);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.days add constraint days_note_len
    check (note_del_giorno is null or char_length(note_del_giorno) <= 4000);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.stops add constraint stops_luogo_len
    check (luogo_di_interesse is null or char_length(luogo_di_interesse) <= 200);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.stops add constraint stops_attivita_len
    check (attivita is null or char_length(attivita) <= 300);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.stops add constraint stops_indirizzo_len
    check (indirizzo is null or char_length(indirizzo) <= 300);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.stops add constraint stops_note_len
    check (note is null or char_length(note) <= 4000);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.attachments add constraint attachments_nome_len
    check (nome is null or char_length(nome) <= 255);
exception when duplicate_object then null; end $$;

-- --- 5. MIME whitelist sul bucket privato `attachments` ---------------------
update storage.buckets
set allowed_mime_types = array[
  'image/png','image/jpeg','image/webp','image/avif','image/gif','image/heic','image/heif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain','text/csv'
]
where id = 'attachments';

-- --- 6. Cancellazione account (GDPR, self-service) --------------------------
create or replace function public.delete_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Non autenticato';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_user() from public;
grant execute on function public.delete_user() to authenticated;
