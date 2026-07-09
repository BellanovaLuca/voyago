'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, AlertCircle, MailCheck } from 'lucide-react';
import { signIn, signUp, type AuthState } from '@/lib/auth/actions';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { GoogleButton } from '@/components/auth/google-button';

const INITIAL: AuthState = {};

export function AuthForm({ mode, next = '/insights' }: { mode: 'login' | 'register'; next?: string }) {
  const action = mode === 'login' ? signIn : signUp;
  const [state, formAction, pending] = useActionState(action, INITIAL);
  const [showPassword, setShowPassword] = React.useState(false);

  const isRegister = mode === 'register';
  // Il link Accedi/Registrati conserva la destinazione del deep-link.
  const withNext = (path: string) =>
    next && next !== '/insights' ? `${path}?next=${encodeURIComponent(next)}` : path;

  return (
    <div className="flex flex-col gap-5">
      {state.message ? (
        <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-foreground">
          <MailCheck className="mt-0.5 size-5 shrink-0 text-success" />
          <p>{state.message}</p>
        </div>
      ) : (
        <>
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="next" value={next} />

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="tu@esempio.com"
                defaultValue={state.email ?? ''}
                required
                autoFocus
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {!isRegister && (
                  <Link
                    href="/forgot-password"
                    className="text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Password dimenticata?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={
                    isRegister ? `Almeno ${MIN_PASSWORD_LENGTH} caratteri` : '••••••••'
                  }
                  minLength={isRegister ? MIN_PASSWORD_LENGTH : undefined}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Nascondi password' : 'Mostra password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {isRegister && (
                <p className="text-xs text-muted-foreground">
                  Almeno {MIN_PASSWORD_LENGTH} caratteri, con una lettera e un numero.
                </p>
              )}
            </div>

            {state.error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{state.error}</span>
              </div>
            )}

            <Button type="submit" disabled={pending} className="mt-1 w-full">
              {pending && <Spinner />}
              {isRegister ? 'Crea account' : 'Accedi'}
            </Button>
          </form>

          <div className="relative flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs uppercase tracking-wide text-muted-foreground">oppure</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <GoogleButton next={next} />
        </>
      )}

      <p className="text-center text-sm text-muted-foreground">
        {isRegister ? (
          <>
            Hai già un account?{' '}
            <Link href={withNext('/login')} className="font-semibold text-primary hover:underline">
              Accedi
            </Link>
          </>
        ) : (
          <>
            Non hai un account?{' '}
            <Link href={withNext('/register')} className="font-semibold text-primary hover:underline">
              Registrati
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
