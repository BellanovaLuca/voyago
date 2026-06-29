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
