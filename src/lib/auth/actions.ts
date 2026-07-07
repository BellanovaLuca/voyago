'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/env';
import { safeInternalPath } from '@/lib/utils';

export interface AuthState {
  error?: string;
  message?: string;
  /** Ultima email digitata: React 19 resetta i form dopo l'action, la ripristiniamo. */
  email?: string;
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
  const email = formData.get('email')?.toString() ?? '';
  const parsed = credentialsSchema.safeParse({
    email,
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Dati non validi', email };
  }

  const next = safeInternalPath(formData.get('next')?.toString());
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: 'Email o password non corretti.', email };
  }

  redirect(next);
}

/** Registrazione con email + password. Onora `next` come il login. */
export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = formData.get('email')?.toString() ?? '';
  const parsed = credentialsSchema.safeParse({
    email,
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Dati non validi', email };
  }

  const next = safeInternalPath(formData.get('next')?.toString());
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('already') || msg.includes('registered')) {
      return { error: 'Esiste già un account con questa email. Prova ad accedere.', email };
    }
    if (msg.includes('password')) {
      return { error: 'Password non valida: scegline una più robusta.', email };
    }
    return { error: 'Registrazione non riuscita. Riprova tra poco.', email };
  }

  // Se la conferma email è attiva non c'è ancora una sessione.
  if (!data.session) {
    return {
      message:
        'Ti abbiamo inviato un’email di conferma. Aprila per attivare l’account e poi accedi.',
    };
  }

  redirect(next);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
