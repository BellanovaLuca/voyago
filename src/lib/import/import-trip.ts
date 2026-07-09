import type { Database, StopCategory } from '@/types/database.types';
import type { TypedSupabaseClient } from '@/lib/supabase/types';
import { CATEGORY_META } from '@/lib/categories';

type DB = TypedSupabaseClient;
type StopInsert = Database['public']['Tables']['stops']['Insert'];
type StopDraft = Omit<StopInsert, 'day_id' | 'ordine'>;

/** Quale colonna del foglio mappa quale campo dell'app (header sorgente o ''). */
export interface ImportFieldMapping {
  luogo_di_interesse?: string;
  attivita?: string;
  ora?: string;
  durata_minuti?: string;
  costo?: string;
  indirizzo?: string;
  categoria?: string;
  note?: string;
}

export interface ImportConfig {
  nome: string;
  valuta: string;
  /** Colonna che identifica il giorno (valore o data). '' = un solo giorno. */
  dayColumn: string;
  mapping: ImportFieldMapping;
  rows: Record<string, string>[];
}

export interface ImportPreview {
  dayCount: number;
  stopCount: number;
  days: { label: string; data: string | null; stops: number }[];
}

// --- Limiti (allineati ai vincoli DB) ---------------------------------------

const TEXT_CAPS = { luogo: 200, attivita: 300, indirizzo: 300, note: 4000 } as const;
const COSTO_MAX = 9_999_999;
const DURATA_MAX = 525_600; // un anno in minuti: cap di sanità
/** Tetto giorni/tappe per singolo import (difesa da fogli enormi). */
export const MAX_IMPORT_DAYS = 366;
export const MAX_STOPS_PER_DAY = 200;

// --- Parser di valori --------------------------------------------------------

function isValidYmd(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

export function parseDate(value: string): string | null {
  const s = value.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return isValidYmd(y, mo, d) ? `${m[1]}-${m[2]}-${m[3]}` : null;
  }
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (m) {
    const day = m[1]!.padStart(2, '0');
    const month = m[2]!.padStart(2, '0');
    const year = m[3]!.length === 2 ? `20${m[3]}` : m[3]!;
    return isValidYmd(Number(year), Number(month), Number(day))
      ? `${year}-${month}-${day}`
      : null;
  }
  return null;
}

function capText(value: string, max: number): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function parseTime(value: string): string | null {
  const m = value.trim().match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return `${m[1]!.padStart(2, '0')}:${m[2]}`;
}

function parseNumber(value: string): number | null {
  const s = value.trim().replace(/[^\d.,-]/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Costo: non negativo, entro il range del vincolo DB, arrotondato a 2 decimali. */
export function parseCosto(value: string): number | null {
  const n = parseNumber(value);
  if (n == null) return null;
  return Math.round(Math.min(Math.max(n, 0), COSTO_MAX) * 100) / 100;
}

/** Durata in minuti: intero non negativo entro un cap di sanità. */
export function parseDurata(value: string): number | null {
  const n = parseNumber(value);
  if (n == null) return null;
  return Math.min(Math.max(Math.round(n), 0), DURATA_MAX);
}

const CATEGORY_LOOKUP = new Map<string, StopCategory>();
for (const meta of Object.values(CATEGORY_META)) {
  CATEGORY_LOOKUP.set(meta.key, meta.key);
  CATEGORY_LOOKUP.set(meta.label.toLowerCase(), meta.key);
}
function mapCategory(value: string): StopCategory {
  return CATEGORY_LOOKUP.get(value.trim().toLowerCase()) ?? 'other';
}

function cell(row: Record<string, string>, header?: string): string {
  return header ? (row[header] ?? '') : '';
}

function mapStopFromRow(row: Record<string, string>, mapping: ImportFieldMapping): StopDraft {
  return {
    luogo_di_interesse: capText(cell(row, mapping.luogo_di_interesse), TEXT_CAPS.luogo),
    attivita: capText(cell(row, mapping.attivita), TEXT_CAPS.attivita),
    ora: parseTime(cell(row, mapping.ora)),
    durata_minuti: parseDurata(cell(row, mapping.durata_minuti)),
    costo: parseCosto(cell(row, mapping.costo)),
    indirizzo: capText(cell(row, mapping.indirizzo), TEXT_CAPS.indirizzo),
    categoria: mapping.categoria ? mapCategory(cell(row, mapping.categoria)) : 'other',
    note: capText(cell(row, mapping.note), TEXT_CAPS.note),
  };
}

function hasContent(stop: StopDraft): boolean {
  return Boolean(stop.luogo_di_interesse || stop.attivita || stop.indirizzo || stop.note);
}

// --- Raggruppamento per giorno ----------------------------------------------

interface DayGroup {
  label: string;
  data: string | null;
  rows: Record<string, string>[];
}

function groupRows(config: ImportConfig): DayGroup[] {
  const { dayColumn, rows } = config;
  if (!dayColumn) {
    return [{ label: 'Giorno 1', data: null, rows }];
  }
  const order: string[] = [];
  const map = new Map<string, Record<string, string>[]>();
  for (const row of rows) {
    const key = (row[dayColumn] ?? '').trim() || '—';
    let bucket = map.get(key);
    if (!bucket) {
      bucket = [];
      map.set(key, bucket);
      order.push(key);
    }
    bucket.push(row);
  }
  return order.map((key) => ({ label: key, data: parseDate(key), rows: map.get(key) ?? [] }));
}

/** Anteprima (giorni/tappe) senza scrivere su DB. */
export function previewImport(config: ImportConfig): ImportPreview {
  const groups = groupRows(config);
  const days = groups.map((g) => ({
    label: g.label,
    data: g.data,
    stops: g.rows.map((r) => mapStopFromRow(r, config.mapping)).filter(hasContent).length,
  }));
  return {
    dayCount: days.length,
    stopCount: days.reduce((sum, d) => sum + d.stops, 0),
    days,
  };
}

/** Crea trip + giorni + tappe dalla configurazione. Ritorna l'id del trip. */
export async function importTrip(supabase: DB, config: ImportConfig): Promise<string> {
  const nome = (config.nome.trim() || 'Viaggio importato').slice(0, 200);
  const valuta = /^[A-Za-z]{3}$/.test(config.valuta) ? config.valuta.toUpperCase() : 'EUR';
  const { data: trip, error } = await supabase
    .from('trips')
    .insert({ nome, valuta })
    .select('id')
    .single();
  if (error) throw error;
  const tripId = trip.id;

  try {
    const groups = groupRows(config).slice(0, MAX_IMPORT_DAYS);
    let dayOrdine = 0;
    for (const group of groups) {
      const drafts = group.rows
        .map((r) => mapStopFromRow(r, config.mapping))
        .filter(hasContent)
        .slice(0, MAX_STOPS_PER_DAY);
      if (drafts.length === 0 && groups.length > 1) continue; // salta giorni vuoti

      const { data: day, error: dayErr } = await supabase
        .from('days')
        .insert({ trip_id: tripId, data: group.data, ordine: dayOrdine })
        .select('id')
        .single();
      if (dayErr) throw dayErr;
      dayOrdine += 1;

      if (drafts.length > 0) {
        const stops: StopInsert[] = drafts.map((draft, i) => ({
          ...draft,
          day_id: day.id,
          ordine: i,
        }));
        const { error: stopErr } = await supabase.from('stops').insert(stops);
        if (stopErr) throw stopErr;
      }
    }
    return tripId;
  } catch (e) {
    // Compensazione: niente trip a metà se qualcosa fallisce.
    await supabase.from('trips').delete().eq('id', tripId);
    throw e;
  }
}

/** Tenta di indovinare la mappatura dalle intestazioni. */
export function guessMapping(headers: string[]): {
  mapping: ImportFieldMapping;
  dayColumn: string;
} {
  const find = (...keys: string[]): string =>
    headers.find((h) => keys.some((k) => h.toLowerCase().includes(k))) ?? '';
  return {
    dayColumn: find('giorno', 'day', 'data', 'date'),
    mapping: {
      luogo_di_interesse: find('luogo', 'posto', 'place', 'poi', 'tappa', 'meta', 'nome'),
      attivita: find('attiv', 'activity', 'cosa'),
      ora: find('ora', 'orario', 'time', 'hour'),
      durata_minuti: find('durat', 'duration', 'minut'),
      costo: find('costo', 'prezzo', 'spesa', 'cost', 'price', 'budget'),
      indirizzo: find('indiriz', 'address', 'via'),
      categoria: find('categ', 'tipo', 'type'),
      note: find('note', 'nota', 'descr'),
    },
  };
}
