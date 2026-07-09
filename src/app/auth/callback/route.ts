import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeInternalPath } from '@/lib/utils';

/**
 * Base canonica per i redirect post-login. Usa l'URL configurato quando
 * presente (produzione), MAI l'header `x-forwarded-host`: è spoofabile e
 * porterebbe a un open-redirect verso un host arbitrario dopo l'autenticazione.
 */
function redirectBase(origin: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  return configured ? configured.replace(/\/$/, '') : origin;
}

/**
 * Scambia il `code` OAuth / magic-link con una sessione e reindirizza.
 * Usato sia per Google OAuth sia per conferma email / reset password.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeInternalPath(searchParams.get('next'));
  const base = redirectBase(origin);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${base}${next}`);
    }
  }

  return NextResponse.redirect(`${base}/auth/auth-code-error`);
}
