'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/env';
import { safeInternalPath } from '@/lib/utils';

export interface AuthState {
  error?: string;
  message?: string;
}

const credentialsSchema = z.object({
  email: z.string().trim().email('Inserisci un indirizzo email valido'),
  password: z
    .string()
    .min(8, 'La password deve avere almeno 8 caratteri')
    .max(72, 'La password è troppo lunga'),
});

/** Login con email + password. Messaggio uniforme per evitare user-enumeration. */
export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Dati non validi' };
  }

  const next = safeInternalPath(formData.get('next')?.toString());
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: 'Email o password non corretti.' };
  }

  redirect(next);
}

/** Registrazione con email + password. */
export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Dati non validi' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${getSiteUrl()}/auth/callback` },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('already') || msg.includes('registered')) {
      return { error: 'Esiste già un account con questa email. Prova ad accedere.' };
    }
    if (msg.includes('password')) {
      return { error: 'Password non valida: scegline una più robusta.' };
    }
    return { error: 'Registrazione non riuscita. Riprova tra poco.' };
  }

  // Se la conferma email è attiva non c'è ancora una sessione.
  if (!data.session) {
    return {
      message:
        'Ti abbiamo inviato un’email di conferma. Aprila per attivare l’account e poi accedi.',
    };
  }

  redirect('/dashboard');
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
