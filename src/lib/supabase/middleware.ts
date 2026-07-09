import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database.types';
import { getSupabaseEnv } from '@/lib/env';

const PUBLIC_PREFIXES = ['/login', '/register', '/auth', '/forgot-password', '/privacy'];

function isPublicPath(pathname: string): boolean {
  if (pathname === '/') return true;
  return PUBLIC_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/** Header (nonce + CSP) da propagare alla richiesta forwardata verso l'app. */
export interface SecurityHeaders {
  nonce: string;
  csp: string;
}

/**
 * Rinfresca la sessione Supabase a ogni richiesta e protegge le route private.
 * IMPORTANTE: ritorna sempre `supabaseResponse` (con i cookie aggiornati) per
 * non perdere il refresh del token. Se passato, inietta anche nonce/CSP nella
 * richiesta forwardata (necessario perché Next applichi il nonce ai suoi script).
 */
export async function updateSession(
  request: NextRequest,
  security?: SecurityHeaders,
): Promise<NextResponse> {
  const requestHeaders = new Headers(request.headers);
  if (security) {
    requestHeaders.set('x-nonce', security.nonce);
    requestHeaders.set('Content-Security-Policy', security.csp);
  }

  let supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });

  const { url, anonKey } = getSupabaseEnv();
  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        // Propaga i cookie aggiornati alla richiesta forwardata insieme al nonce,
        // così i Server Component in questa stessa richiesta vedono la sessione
        // rinfrescata (non solo la response verso il browser).
        requestHeaders.set(
          'cookie',
          request.cookies
            .getAll()
            .map((c) => `${c.name}=${c.value}`)
            .join('; '),
        );
        supabaseResponse = NextResponse.next({ request: { headers: requestHeaders } });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // Non inserire logica tra createServerClient e getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Utente non autenticato su route privata -> /login (con redirect di ritorno)
  if (!user && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Utente autenticato su landing/pagine di auth -> home autenticata (/insights)
  if (
    user &&
    (pathname === '/login' || pathname === '/register' || pathname === '/')
  ) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = '/insights';
    homeUrl.search = '';
    return NextResponse.redirect(homeUrl);
  }

  return supabaseResponse;
}
