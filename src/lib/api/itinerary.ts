import type {
  Day,
  DayUpdate,
  DayWithStops,
  Stop,
  StopInsert,
  StopUpdate,
  TripWithDays,
} from '@/types/database.types';
import type { TypedSupabaseClient } from '@/lib/supabase/types';

type DB = TypedSupabaseClient;

/**
 * Carica un viaggio con i suoi giorni e tappe ordinati. Usa tre query semplici
 * (trip, days, stops) invece di una select annidata: tipi più puliti e nessun
 * problema di inferenza sugli aggregati.
 */
export async function fetchTripWithDays(
  supabase: DB,
  tripId: string,
): Promise<TripWithDays | null> {
  const { data: trip, error } = await supabase
    .from('trips')
    .select('*')
    .eq('id', tripId)
    .maybeSingle();
  if (error) throw error;
  if (!trip) return null;

  const { data: days, error: daysErr } = await supabase
    .from('days')
    .select('*')
    .eq('trip_id', tripId)
    .order('ordine', { ascending: true });
  if (daysErr) throw daysErr;

  const dayList = days ?? [];
  const dayIds = dayList.map((d) => d.id);

  let stops: Stop[] = [];
  if (dayIds.length > 0) {
    const { data: stopData, error: stopsErr } = await supabase
      .from('stops')
      .select('*')
      .in('day_id', dayIds)
      .order('ordine', { ascending: true });
    if (stopsErr) throw stopsErr;
    stops = stopData ?? [];
  }

  const stopsByDay = new Map<string, Stop[]>();
  for (const stop of stops) {
    const arr = stopsByDay.get(stop.day_id);
    if (arr) arr.push(stop);
    else stopsByDay.set(stop.day_id, [stop]);
  }

  const daysWithStops: DayWithStops[] = dayList.map((day) => ({
    ...day,
    stops: stopsByDay.get(day.id) ?? [],
  }));

  return { ...trip, days: daysWithStops };
}

// --- Giorni ----------------------------------------------------------------

export async function addDay(
  supabase: DB,
  tripId: string,
  ordine: number,
  data: string | null = null,
): Promise<Day> {
  const { data: day, error } = await supabase
    .from('days')
    .insert({ trip_id: tripId, ordine, data })
    .select('*')
    .single();
  if (error) throw error;
  return day;
}

export async function updateDay(supabase: DB, id: string, patch: DayUpdate): Promise<Day> {
  const { data, error } = await supabase
    .from('days')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDay(supabase: DB, id: string): Promise<void> {
  const { error } = await supabase.from('days').delete().eq('id', id);
  if (error) throw error;
}

// --- Tappe -----------------------------------------------------------------

export async function addStop(
  supabase: DB,
  dayId: string,
  ordine: number,
  partial: Partial<StopInsert> = {},
): Promise<Stop> {
  const { data, error } = await supabase
    .from('stops')
    .insert({ ...partial, day_id: dayId, ordine })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateStop(supabase: DB, id: string, patch: StopUpdate): Promise<Stop> {
  const { data, error } = await supabase
    .from('stops')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteStop(supabase: DB, id: string): Promise<void> {
  const { error } = await supabase.from('stops').delete().eq('id', id);
  if (error) throw error;
}

/** Posizione di una tappa dopo un riordino (drag & drop). */
export interface StopPosition {
  id: string;
  day_id: string;
  ordine: number;
}

/**
 * Persiste il nuovo ordine/giorno delle tappe modificate. Le singole update
 * sono indipendenti: vengono eseguite in parallelo.
 */
export async function persistStopPositions(
  supabase: DB,
  positions: StopPosition[],
): Promise<void> {
  await Promise.all(
    positions.map(({ id, day_id, ordine }) =>
      supabase.from('stops').update({ day_id, ordine }).eq('id', id),
    ),
  );
}
