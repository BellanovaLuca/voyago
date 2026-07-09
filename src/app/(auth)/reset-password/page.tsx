'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { passwordIssue, MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { logger, errorContext } from '@/lib/logger';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

export default function ResetPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();
  const supabase = React.useMemo(() => createClient(), []);
  const [password, setPassword] = React.useState('');
  const [show, setShow] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  // La pagina è raggiungibile solo con una sessione (il link di recovery ne crea
  // una passando dal callback). Se manca, il link è scaduto o già usato.
  const [hasSession, setHasSession] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session));
    });
    return () => {
      active = false;
    };
  }, [supabase]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const issue = passwordIssue(password);
    if (issue) {
      toast({ variant: 'error', title: 'Password non valida', description: issue });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        logger.error('Reset password fallito', errorContext(error));
        toast({
          variant: 'error',
          title: 'Reset non riuscito',
          description: 'Il link potrebbe essere scaduto. Richiedine uno nuovo.',
        });
        setLoading(false);
        return;
      }
      toast({ variant: 'success', title: 'Password aggiornata' });
      router.replace('/dashboard');
    } catch (err) {
      logger.error('Reset password: eccezione', errorContext(err));
      toast({ variant: 'error', title: 'Errore imprevisto', description: 'Riprova tra poco.' });
      setLoading(false);
    }
  }

  if (hasSession === false) {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Link non valido</h1>
          <p className="text-muted-foreground">
            Questo link di reset è scaduto o è già stato usato. Richiedine uno nuovo.
          </p>
        </div>
        <Link href="/forgot-password" className={cn(buttonVariants(), 'w-full')}>
          Richiedi un nuovo link
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Nuova password</h1>
        <p className="text-muted-foreground">Scegli una nuova password per il tuo account.</p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={`Almeno ${MIN_PASSWORD_LENGTH} caratteri`}
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              required
              autoFocus
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Nascondi password' : 'Mostra password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
              tabIndex={-1}
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Almeno {MIN_PASSWORD_LENGTH} caratteri, con una lettera e un numero.
          </p>
        </div>
        <Button type="submit" disabled={loading || hasSession === null} className="w-full">
          {loading && <Spinner />}
          Aggiorna password
        </Button>
      </form>
    </div>
  );
}
