/**
 * Content-Security-Policy calibrata sugli origin realmente usati dall'app.
 * Costruita per-richiesta con un `nonce`: in produzione NON usa 'unsafe-inline'
 * per gli script (mitigazione XSS reale), ma un nonce + 'strict-dynamic'.
 *
 * NB: gli endpoint esterni sono configurabili via env (vedi lib/env.ts) ma la
 * CSP elenca gli host di DEFAULT — se cambi provider aggiorna anche questi.
 */
export function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === 'development';
  return [
    "default-src 'self'",
    // nonce + 'strict-dynamic': gli script fidati (nonce'd, bundle Next) possono
    // caricarne altri; 'self' resta come fallback per browser pre-CSP3.
    // 'wasm-unsafe-eval' serve a @react-pdf; 'unsafe-eval' solo in dev (Refresh).
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${
      isDev ? " 'unsafe-eval'" : ''
    }`,
    // Gli stili inline di Next/Leaflet restano: l'injection di stile è a rischio
    // molto più basso e un nonce sugli stili romperebbe il framework.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co https://*.supabase.in https://tile.openstreetmap.org",
    "font-src 'self' data:",
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.supabase.in wss://*.supabase.in https://nominatim.openstreetmap.org https://router.project-osrm.org https://api.open-meteo.com${
      isDev ? ' ws:' : ''
    }`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
