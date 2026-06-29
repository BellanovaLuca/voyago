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
