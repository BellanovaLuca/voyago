import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge conditional class names while resolving Tailwind conflicts.
 * The single styling helper used across the app — keep usage consistent.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Restituisce `path` solo se è un percorso interno sicuro (stesso sito),
 * altrimenti `fallback`. Difesa contro open-redirect su `?next=`.
 */
export function safeInternalPath(
  path: string | null | undefined,
  fallback = '/insights',
): string {
  // Deve iniziare con un solo '/', niente '//' né backslash (i browser
  // normalizzano '\' in '/', quindi '/\evil.com' diventerebbe '//evil.com').
  if (!path || path[0] !== '/' || path[1] === '/' || path.includes('\\')) return fallback;
  return path;
}

/** Pausa asincrona (per debounce/rate-limit, mai in handler bloccanti). */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
