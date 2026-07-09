import type { TypedSupabaseClient } from '@/lib/supabase/types';
import { getSiteUrl } from '@/lib/env';
import { emailSchema, passwordIssue } from '@/lib/validation';
import { publicUrlToPath, removePaths } from '@/lib/api/storage';

type DB = TypedSupabaseClient;

/**
 * Avvia il cambio email: Supabase invia un link di conferma al nuovo indirizzo
 * (e una notifica al vecchio). L'email cambia solo dopo la conferma.
 */
export async function changeEmail(supabase: DB, newEmail: string): Promise<void> {
  const parsed = emailSchema.safeParse(newEmail);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Email non valida.');
  }
  const { error } = await supabase.auth.updateUser(
    { email: parsed.data },
    { emailRedirectTo: `${getSiteUrl()}/auth/callback?next=/account` },
  );
  if (error) throw error;
}

/**
 * Cambia la password di un utente loggato. Richiede la password ATTUALE e la
 * riverifica (reautenticazione): una sessione rubata non può cambiare la
 * password senza conoscere quella corrente.
 */
export async function changePassword(
  supabase: DB,
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const issue = passwordIssue(newPassword);
  if (issue) throw new Error(issue);

  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (reauthError) throw new Error('La password attuale non è corretta.');

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

/**
 * Cancella definitivamente l'account e tutti i dati (GDPR, diritto all'oblio).
 * Ordine: prima i file su Storage (dopo la delete la sessione è invalida), poi
 * la RPC `delete_user` (cascade su tutte le tabelle), infine il logout locale.
 */
export async function deleteAccount(supabase: DB, userId: string): Promise<void> {
  // 1. Raccogli i path dei file finché la sessione è valida.
  const [{ data: attachments }, { data: trips }] = await Promise.all([
    supabase.from('attachments').select('file_path').eq('user_id', userId),
    supabase.from('trips').select('immagine_copertina').eq('user_id', userId),
  ]);

  await removePaths(
    supabase,
    'attachments',
    (attachments ?? []).map((a) => a.file_path),
  );
  await removePaths(
    supabase,
    'trip-covers',
    (trips ?? []).map((t) => publicUrlToPath(t.immagine_copertina, 'trip-covers')),
  );

  // 2. Elimina l'account: la cascade da auth.users rimuove tutte le righe.
  const { error } = await supabase.rpc('delete_user');
  if (error) throw error;

  // 3. Pulisci la sessione locale (i cookie).
  await supabase.auth.signOut();
}
