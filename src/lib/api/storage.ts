import type { TypedSupabaseClient } from '@/lib/supabase/types';
import { logger } from '@/lib/logger';

type DB = TypedSupabaseClient;

/** Estrae il path nello Storage da un URL pubblico Supabase, o `null`. */
export function publicUrlToPath(
  url: string | null | undefined,
  bucket: string,
): string | null {
  if (!url) return null;
  const marker = `/object/public/${bucket}/`;
  const i = url.indexOf(marker);
  if (i === -1) return null;
  const raw = url.slice(i + marker.length);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Rimuove path da un bucket in blocco. Best-effort: logga e prosegue, non lancia
 * (la fonte di verità è la riga DB già cancellata; al più restano file orfani).
 */
export async function removePaths(
  supabase: DB,
  bucket: string,
  paths: (string | null | undefined)[],
): Promise<void> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return;
  // L'API `remove` accetta un numero limitato di path per chiamata: batch di 500.
  for (let i = 0; i < unique.length; i += 500) {
    const batch = unique.slice(i, i + 500);
    const { error } = await supabase.storage.from(bucket).remove(batch);
    if (error) {
      logger.warn('Pulizia Storage non riuscita', {
        bucket,
        count: batch.length,
        error: error.message,
      });
    }
  }
}
