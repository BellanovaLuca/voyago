-- ===========================================================================
-- Voyago — 0007_hardening.sql
-- Correzioni di sicurezza e robustezza emerse dalla gap-analysis:
--   1. RLS checklist_items: verifica anche la proprietà di `checklist_id`
--      (finora solo `trip_id`) — chiude un riferimento cross-tenant.
--   2. default-deny sull'EXECUTE delle funzioni (revoke da public/anon).
--   3. search_path fissato su set_updated_at (function_search_path_mutable).
--   4. vincoli di lunghezza sui campi testo liberi (DoS/abuso storage).
--   5. allowed_mime_types sul bucket `attachments` (blocca SVG e binari attivi).
--   6. RPC delete_user(): cancellazione self-service dell'account (GDPR).
-- Idempotente: rieseguibile senza errori. Esegui dopo 0006.
-- ===========================================================================

-- --- 1. RLS checklist_items: proprietà di checklist_id ----------------------
-- Le voci possono agganciarsi solo a checklist dell'utente e dello stesso trip.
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
-- Nullable: il vincolo consente NULL. Cap generosi ma finiti.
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
-- Il controllo client è bypassabile chiamando l'API storage: lo Storage deve
-- rifiutare a monte i tipi non previsti (in particolare image/svg+xml, attivo).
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
-- SECURITY DEFINER: elimina la riga in auth.users dell'utente CHIAMANTE
-- (auth.uid() resta quello del JWT anche in definer). La cancellazione cascata
-- rimuove profilo, viaggi, giorni, tappe, allegati e checklist.
-- NB: i FILE su Storage NON sono in cascade — l'app li rimuove PRIMA di chiamare
-- questa funzione (vedi src/lib/api/account.ts).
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
