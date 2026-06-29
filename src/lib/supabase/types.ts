import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';

/**
 * Tipo unico del client Supabase tipato sullo schema del DB. Tutte le funzioni
 * di accesso ai dati e i due factory (browser/server) usano questo alias, così
 * i tipi delle tabelle e delle RPC sono disponibili ovunque in modo coerente.
 */
export type TypedSupabaseClient = SupabaseClient<Database>;
