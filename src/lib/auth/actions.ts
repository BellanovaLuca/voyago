'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/env';
import { safeInternalPath } from '@/lib/utils';
import { loginSchema, signupSchema } from '@/lib/validation';

export interface AuthState {
  error?: string;
  message?: string;
  /** Ultima email digitata: React 19 resetta i form dopo l'action, la ripristiniamo. */
  email?: string;
}

/**
 * Messaggio neutro mostrato dopo la registrazione, identico sia per un'email
 * nuova sia per una già registrata: impedisce la user-enumeration (CLAUDE.md
 * §2.6). Chi possiede davvero quell'account non riceve nulla di nuovo.
 */
const SIGNUP_NEUTRAL_MESSAGE =
  'Se l’indirizzo è valido e non già registrato, ti abbiamo inviato un’email di conferma. Aprila per attivare l’account e poi accedi.';

/** Login con email + password. Messaggio uniforme per evitare user-enumeration. */
export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = formData.get('email')?.toString() ?? '';
  const parsed = loginSchema.safeParse({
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
  const parsed = signupSchema.safeParse({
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
    // Email già registrata: NON rivelarlo. Stesso messaggio del caso "nuova
    // email in attesa di conferma", così i due esiti sono indistinguibili.
    if (msg.includes('already') || msg.includes('registered')) {
      return { message: SIGNUP_NEUTRAL_MESSAGE };
    }
    if (msg.includes('password')) {
      return { error: 'Password non valida: scegline una più robusta.', email };
    }
    return { error: 'Registrazione non riuscita. Riprova tra poco.', email };
  }

  // Supabase, con conferma email attiva, per un'email già esistente ritorna un
  // utente senza `identities` e senza sessione: stesso ramo del nuovo utente.
  if (!data.session) {
    return { message: SIGNUP_NEUTRAL_MESSAGE };
  }

  redirect(next);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
