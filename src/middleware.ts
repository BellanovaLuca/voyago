import { type NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { isSupabaseConfigured } from '@/lib/env';

export async function middleware(request: NextRequest): Promise<NextResponse> {
  // Senza configurazione Supabase non possiamo gestire le sessioni: lasciamo
  // passare così l'app può mostrare la schermata di onboarding/errore.
  if (!isSupabaseConfigured()) return NextResponse.next();
  return updateSession(request);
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
