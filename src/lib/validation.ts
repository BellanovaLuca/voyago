/**
 * Validazione condivisa di credenziali e password.
 *
 * Il login NON applica la policy forte (gli account esistenti possono avere
 * password create con regole precedenti): valida solo forma e lunghezza max.
 * Registrazione e cambio/reset password applicano `strongPasswordSchema`.
 */

import { z } from 'zod';

/** Lunghezza minima per le password nuove (CLAUDE.md §2.3: ≥ 12). */
export const MIN_PASSWORD_LENGTH = 12;
/** bcrypt (usato da Supabase Auth) tronca oltre 72 byte: rifiutiamo prima. */
export const MAX_PASSWORD_LENGTH = 72;

export const emailSchema = z
  .string()
  .trim()
  .min(3, 'Inserisci un indirizzo email valido')
  .max(254, 'Email troppo lunga')
  .email('Inserisci un indirizzo email valido');

/**
 * Ritorna il primo problema di robustezza della password, o `null` se valida.
 * Complessità minima: lunghezza + almeno una lettera e una cifra. Volutamente
 * semplice e senza dipendenze: alza la barra rispetto a min-length pura senza
 * imporre regole ostili (uno "zxcvbn" completo è overkill per questo dominio).
 */
export function passwordIssue(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `La password deve avere almeno ${MIN_PASSWORD_LENGTH} caratteri`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `La password è troppo lunga (max ${MAX_PASSWORD_LENGTH} caratteri)`;
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Usa almeno una lettera e un numero';
  }
  return null;
}

export const strongPasswordSchema = z.string().superRefine((password, ctx) => {
  const issue = passwordIssue(password);
  if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
});

/** Schema di login: password solo non-vuota (nessuna policy forte retroattiva). */
export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Inserisci la password')
    .max(MAX_PASSWORD_LENGTH, 'La password è troppo lunga'),
});

/** Schema di registrazione: applica la policy forte alla nuova password. */
export const signupSchema = z.object({
  email: emailSchema,
  password: strongPasswordSchema,
});
