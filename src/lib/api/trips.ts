import type { Database, Trip, TripUpdate } from '@/types/database.types';
import type { TypedSupabaseClient } from '@/lib/supabase/types';
import { parseDateOnly, toISODate } from '@/lib/format';
import { logger } from '@/lib/logger';
import { validateCoverImage } from '@/lib/upload';
import { publicUrlToPath, removePaths } from '@/lib/api/storage';

export type DB = TypedSupabaseClient;

/** Viaggio con il conteggio dei giorni, per le card della dashboard. */
export interface TripCard extends Trip {
  dayCount: number;
}

export async function fetchTripCards(supabase: DB): Promise<TripCard[]> {
  const { data, error } = await supabase
    .from('trips')
    .select('*, days(count)')
    .order('is_archived', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<
    Trip & { days: { count: number }[] | null }
  >;
  return rows.map(({ days, ...trip }) => ({
    ...trip,
    dayCount: days?.[0]?.count ?? 0,
  }));
}

export interface CreateTripInput {
  nome: string;
  destinazione?: string | null;
  data_inizio?: string | null;
  data_fine?: string | null;
  note?: string | null;
  valuta?: string;
}

/** Numero massimo di giorni generati automaticamente alla creazione. */
const MAX_SEEDED_DAYS = 60;

export async function createTrip(supabase: DB, input: CreateTripInput): Promise<Trip> {
  const { data, error } = await supabase
    .from('trips')
    .insert({
      nome: input.nome.trim(),
      destinazione: input.destinazione?.trim() || null,
      data_inizio: input.data_inizio || null,
      data_fine: input.data_fine || null,
      note: input.note?.trim() || null,
      valuta: input.valuta || 'EUR',
    })
    .select('*')
    .single();
  if (error) throw error;

  await seedDaysFromRange(supabase, data.id, input.data_inizio ?? null, input.data_fine ?? null);
  return data;
}

/** Crea un giorno per ciascuna data dell'intervallo (best-effort, non bloccante). */
async function seedDaysFromRange(
  supabase: DB,
  tripId: string,
  start: string | null,
  end: string | null,
): Promise<void> {
  const s = parseDateOnly(start);
  const e = parseDateOnly(end);
  if (!s || !e || e < s) return;

  const rows: Database['public']['Tables']['days']['Insert'][] = [];
  const cursor = new Date(s);
  let ordine = 0;
  while (cursor <= e && ordine < MAX_SEEDED_DAYS) {
    rows.push({ trip_id: tripId, data: toISODate(cursor), ordine });
    cursor.setDate(cursor.getDate() + 1);
    ordine += 1;
  }
  if (rows.length > 0) {
    // Se fallisce non è critico (l'utente può aggiungere i giorni a mano),
    // ma il degrado va reso visibile, non silenziato.
    const { error } = await supabase.from('days').insert(rows);
    if (error) {
      logger.warn('Creazione automatica dei giorni non riuscita', { error: error.message });
    }
  }
}

export async function updateTrip(supabase: DB, id: string, patch: TripUpdate): Promise<Trip> {
  const { data, error } = await supabase
    .from('trips')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export function setTripArchived(supabase: DB, id: string, archived: boolean): Promise<Trip> {
  return updateTrip(supabase, id, { is_archived: archived });
}

/** Duplica un viaggio (RPC atomica lato DB). Ritorna l'id del nuovo viaggio. */
export async function duplicateTrip(supabase: DB, id: string): Promise<string> {
  const { data, error } = await supabase.rpc('duplicate_trip', { p_trip_id: id });
  if (error) throw error;
  return data;
}

export async function deleteTrip(supabase: DB, id: string): Promise<void> {
  // Raccogli i path dei file PRIMA della delete: il cascade elimina anche le
  // righe `attachments`, rendendone irrecuperabili i path subito dopo.
  const { data: info } = await supabase
    .from('trips')
    .select('user_id, immagine_copertina')
    .eq('id', id)
    .maybeSingle();

  let attachmentPaths: string[] = [];
  if (info?.user_id) {
    const { data: atts } = await supabase
      .from('attachments')
      .select('file_path')
      .like('file_path', `${info.user_id}/${id}/%`);
    attachmentPaths = (atts ?? [])
      .map((a) => a.file_path)
      .filter((p): p is string => Boolean(p));
  }

  const { error } = await supabase.from('trips').delete().eq('id', id);
  if (error) throw error;

  // Best-effort: rimuove copertina (bucket pubblico) e allegati (privato) orfani.
  await removePaths(supabase, 'trip-covers', [
    publicUrlToPath(info?.immagine_copertina, 'trip-covers'),
  ]);
  await removePaths(supabase, 'attachments', attachmentPaths);
}

// --- Copertina --------------------------------------------------------------

const COVER_BUCKET = 'trip-covers';

function coverId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
}

/** Carica un'immagine di copertina (bucket pubblico) e aggiorna il viaggio. */
export async function uploadTripCover(
  supabase: DB,
  { file, userId, tripId }: { file: File; userId: string; tripId: string },
): Promise<string> {
  await validateCoverImage(file);

  const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `${userId}/${tripId}/cover-${coverId()}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from(COVER_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: true });
  if (uploadErr) throw uploadErr;

  const { data } = supabase.storage.from(COVER_BUCKET).getPublicUrl(path);
  const url = data.publicUrl;
  await updateTrip(supabase, tripId, { immagine_copertina: url });
  return url;
}
