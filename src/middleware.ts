import { type NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { isSupabaseConfigured } from '@/lib/env';
import { buildCsp } from '@/lib/csp';

/** Nonce per-richiesta per la CSP (Edge runtime: Web Crypto disponibile). */
function generateNonce(): string {
  return btoa(crypto.randomUUID());
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const nonce = generateNonce();
  const csp = buildCsp(nonce);

  let response: NextResponse;
  if (isSupabaseConfigured()) {
    // Il refresh sessione forwarda anche nonce/CSP nella richiesta.
    response = await updateSession(request, { nonce, csp });
  } else {
    // Senza configurazione Supabase mostriamo comunque l'app (onboarding/errore),
    // applicando lo stesso il nonce/CSP.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', csp);
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }

  // La CSP va anche sulla response inviata al browser.
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    /*
     * Tutte le route tranne:
     * - _next/static, _next/image
     * - favicon e file statici comuni (immagini, font, dati JSON di /public)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?|json)$).*)',
  ],
};
