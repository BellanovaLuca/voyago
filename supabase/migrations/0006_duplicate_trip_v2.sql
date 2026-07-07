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
