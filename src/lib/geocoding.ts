import { getNominatimEmail } from '@/lib/env';
import { sleep } from '@/lib/utils';
import { fetchWithTimeout } from '@/lib/http';

export interface GeoResult {
  /** Nome breve del luogo. */
  name: string;
  /** Indirizzo completo (display_name di Nominatim). */
  displayName: string;
  lat: number;
  lng: number;
  type?: string;
}

interface NominatimItem {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  type?: string;
  addresstype?: string;
}

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const MIN_INTERVAL_MS = 1100; // Usage Policy OSM: max ~1 richiesta/secondo
const MIN_QUERY_LEN = 3;
const CACHE_MAX_ENTRIES = 200;

// Cache in-memory dei risultati per query normalizzata, con tetto: una
// sessione lunga di ricerche non deve crescere senza limite.
const cache = new Map<string, GeoResult[]>();

function cacheSet(key: string, results: GeoResult[]): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, results);
}

// Catena di promise per serializzare le richieste e rispettare il rate-limit.
let queue: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;

function shortName(item: NominatimItem): string {
  if (item.name && item.name.trim()) return item.name;
  const first = item.display_name.split(',')[0];
  return first?.trim() || item.display_name;
}

function toGeoResult(item: NominatimItem): GeoResult {
  return {
    name: shortName(item),
    displayName: item.display_name,
    lat: Number(item.lat),
    lng: Number(item.lon),
    type: item.addresstype ?? item.type,
  };
}

/**
 * Cerca luoghi su Nominatim. Rispetta il rate-limit (≤1 req/s, serializzate),
 * usa una cache locale e supporta l'abort. Ritorna [] sotto i 3 caratteri.
 */
export async function searchPlaces(
  query: string,
  signal?: AbortSignal,
): Promise<GeoResult[]> {
  const q = query.trim();
  if (q.length < MIN_QUERY_LEN) return [];

  const key = q.toLowerCase();
  const cached = cache.get(key);
  if (cached) return cached;

  // Serializza le richieste mantenendo ≥ MIN_INTERVAL_MS tra una e l'altra.
  const run = queue.then(async () => {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();

    const url = new URL(NOMINATIM_URL);
    url.searchParams.set('q', q);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '0');
    url.searchParams.set('limit', '6');
    const email = getNominatimEmail();
    if (email) url.searchParams.set('email', email);

    // Timeout esplicito: una richiesta appesa non deve bloccare la coda.
    const res = await fetchWithTimeout(url.toString(), {
      signal,
      timeoutMs: 8000,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const data = (await res.json()) as NominatimItem[];
    const results = data
      .map(toGeoResult)
      .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
    cacheSet(key, results);
    return results;
  });

  // Mantiene la coda viva anche se questa richiesta fallisce.
  queue = run.catch(() => undefined);
  return run;
}
