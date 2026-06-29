'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database.types';
import type { TypedSupabaseClient } from '@/lib/supabase/types';
import { getSupabaseEnv } from '@/lib/env';

let client: TypedSupabaseClient | undefined;

/**
 * Client Supabase lato browser (singleton per processo, come da best practice
 * di @supabase/ssr — evita istanze multiple e race sui cookie di sessione).
 */
export function createClient(): TypedSupabaseClient {
  if (client) return client;
  const { url, anonKey } = getSupabaseEnv();
  // Cast al tipo unificato: l'istanza è identica a runtime.
  client = createBrowserClient<Database>(url, anonKey) as unknown as TypedSupabaseClient;
  return client;
}
