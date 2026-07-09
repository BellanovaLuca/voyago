/**
 * Accesso centralizzato e validato alle variabili d'ambiente pubbliche.
 * La validazione è "lazy" (alla creazione del client) così `next build` non
 * fallisce se l'ambiente non è ancora configurato.
 */

export function getSupabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Supabase non configurato: imposta NEXT_PUBLIC_SUPABASE_URL e ' +
        'NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local (vedi .env.local.example).',
    );
  }
  return { url, anonKey };
}

export function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'http://localhost:3000'
  );
}

/** Email di contatto inviata a Nominatim/OSM (consigliata dalla Usage Policy). */
export function getNominatimEmail(): string {
  return process.env.NEXT_PUBLIC_NOMINATIM_EMAIL ?? '';
}

/**
 * Endpoint dei servizi esterni. Configurabili via env per puntare a un mirror
 * o a un'istanza self-hosted (i default pubblici NON hanno SLA di produzione).
 * NB: cambiando host va aggiornata di pari passo la CSP in `next.config.mjs`.
 */
function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

export function getGeocodingUrl(): string {
  return trimTrailingSlash(
    process.env.NEXT_PUBLIC_NOMINATIM_URL || 'https://nominatim.openstreetmap.org/search',
  );
}

export function getRoutingUrl(): string {
  return trimTrailingSlash(
    process.env.NEXT_PUBLIC_OSRM_URL || 'https://router.project-osrm.org/route/v1/driving',
  );
}

export function getWeatherUrl(): string {
  return trimTrailingSlash(
    process.env.NEXT_PUBLIC_OPEN_METEO_URL || 'https://api.open-meteo.com/v1/forecast',
  );
}

export function getMapTileUrl(): string {
  return (
    process.env.NEXT_PUBLIC_MAP_TILE_URL ||
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
  );
}

/** True se le variabili Supabase sono presenti (per UI di onboarding). */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
