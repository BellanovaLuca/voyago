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

/** True se le variabili Supabase sono presenti (per UI di onboarding). */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
