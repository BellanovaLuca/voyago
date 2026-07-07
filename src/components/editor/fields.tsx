'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/** Input "fantasma" per editing inline: invisibile finché non lo si tocca. */
export const GhostInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full rounded-md border border-transparent bg-transparent px-2 py-1 transition-colors',
      'placeholder:text-muted-foreground/55',
      'hover:border-border focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/25',
      className,
    )}
    {...props}
  />
));
GhostInput.displayName = 'GhostInput';

/** Stringa di un input numerico -> number | null (rifiuta NaN/Infinity). */
export function toNumberOrNull(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Come `toNumberOrNull`, ma vincola il risultato a [min, max]: gli attributi
 * min/max degli input non impediscono di digitare valori fuori range, che il
 * DB rifiuterebbe (CHECK) lasciando la cache incoerente.
 */
export function toClampedNumberOrNull(value: string, min: number, max: number): number | null {
  const n = toNumberOrNull(value);
  if (n == null) return null;
  return Math.min(max, Math.max(min, n));
}

/** Valore string-only -> string | null (vuoto = null). */
export function toTextOrNull(value: string): string | null {
  return value.trim() === '' ? null : value;
}
