import 'server-only';

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database.types';
import type { TypedSupabaseClient } from '@/lib/supabase/types';
import { getSupabaseEnv } from '@/lib/env';

/**
 * Client Supabase lato server (Server Component / Route Handler / Server
 * Action). Legge e aggiorna i cookie di sessione tramite l'API `cookies()`
 * di Next 15 (asincrona).
 */
export async function createClient(): Promise<TypedSupabaseClient> {
  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Chiamato da un Server Component: la scrittura cookie non è
          // permessa qui. È innocuo — il middleware rinfresca la sessione.
        }
      },
    },
  });

  return supabase as unknown as TypedSupabaseClient;
}
