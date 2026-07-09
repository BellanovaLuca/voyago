'use client';

import * as React from 'react';
import { Mail, KeyRound, TriangleAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { changeEmail, changePassword, deleteAccount } from '@/lib/api/account';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { logger, errorContext } from '@/lib/logger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export function AccountClient({ email, userId }: { email: string; userId: string }) {
  const supabase = React.useMemo(() => createClient(), []);
  const { toast } = useToast();

  return (
    <div className="space-y-6">
      <EmailSection supabase={supabase} currentEmail={email} toast={toast} />
      <PasswordSection supabase={supabase} email={email} toast={toast} />
      <DangerSection supabase={supabase} userId={userId} toast={toast} />
    </div>
  );
}

type Supabase = ReturnType<typeof createClient>;
type ToastFn = ReturnType<typeof useToast>['toast'];

function Section({
  icon,
  title,
  description,
  children,
  tone = 'default',
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  tone?: 'default' | 'danger';
}) {
  return (
    <section
      className={
        tone === 'danger'
          ? 'rounded-xl border border-destructive/40 bg-card p-5 shadow-card'
          : 'rounded-xl border border-border/80 bg-card p-5 shadow-card'
      }
    >
      <div className="mb-4 flex items-start gap-3">
        <div
          className={
            tone === 'danger'
              ? 'grid size-9 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive'
              : 'grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary'
          }
        >
          {icon}
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function EmailSection({
  supabase,
  currentEmail,
  toast,
}: {
  supabase: Supabase;
  currentEmail: string;
  toast: ToastFn;
}) {
  const [email, setEmail] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next = email.trim();
    if (!next || next === currentEmail) {
      toast({ variant: 'error', title: 'Inserisci un indirizzo diverso da quello attuale.' });
      return;
    }
    setLoading(true);
    try {
      await changeEmail(supabase, next);
      toast({
        variant: 'success',
        title: 'Controlla la tua email',
        description: `Ti abbiamo inviato un link di conferma a ${next}.`,
      });
      setEmail('');
    } catch (err) {
      logger.error('Cambio email fallito', errorContext(err));
      toast({
        variant: 'error',
        title: 'Cambio email non riuscito',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Section
      icon={<Mail className="size-5" />}
      title="Email"
      description={`Attuale: ${currentEmail || '—'}`}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="new-email">Nuova email</Label>
          <Input
            id="new-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nuova@esempio.com"
            autoComplete="email"
          />
        </div>
        <Button type="submit" disabled={loading}>
          {loading && <Spinner />}
          Aggiorna email
        </Button>
      </form>
    </Section>
  );
}

function PasswordSection({
  supabase,
  email,
  toast,
}: {
  supabase: Supabase;
  email: string;
  toast: ToastFn;
}) {
  const [current, setCurrent] = React.useState('');
  const [next, setNext] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) {
      toast({ variant: 'error', title: 'Le password non coincidono.' });
      return;
    }
    setLoading(true);
    try {
      await changePassword(supabase, email, current, next);
      toast({ variant: 'success', title: 'Password aggiornata' });
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      logger.error('Cambio password fallito', errorContext(err));
      toast({
        variant: 'error',
        title: 'Cambio password non riuscito',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Section
      icon={<KeyRound className="size-5" />}
      title="Password"
      description="Serve la password attuale per confermare la modifica."
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="current-password">Password attuale</Label>
          <Input
            id="current-password"
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="next-password">Nuova password</Label>
            <Input
              id="next-password"
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Conferma nuova password</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Almeno {MIN_PASSWORD_LENGTH} caratteri, con una lettera e un numero.
        </p>
        <Button type="submit" disabled={loading}>
          {loading && <Spinner />}
          Cambia password
        </Button>
      </form>
    </Section>
  );
}

function DangerSection({
  supabase,
  userId,
  toast,
}: {
  supabase: Supabase;
  userId: string;
  toast: ToastFn;
}) {
  const [open, setOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteAccount(supabase, userId);
      // Sessione ormai invalida: reload completo verso la landing pubblica.
      window.location.assign('/');
    } catch (err) {
      logger.error('Cancellazione account fallita', errorContext(err));
      toast({
        variant: 'error',
        title: 'Eliminazione non riuscita',
        description: err instanceof Error ? err.message : 'Riprova tra poco.',
      });
      setDeleting(false);
      setOpen(false);
    }
  }

  return (
    <Section
      icon={<TriangleAlert className="size-5" />}
      title="Elimina account"
      description="Rimuove per sempre account, viaggi, allegati e checklist. Non è reversibile."
      tone="danger"
    >
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Elimina il mio account
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(o) => !o && setOpen(false)}
        title="Eliminare definitivamente l'account?"
        description="Tutti i tuoi dati — viaggi, giorni, tappe, allegati e checklist — verranno cancellati e non potranno essere recuperati."
        confirmLabel="Elimina tutto"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </Section>
  );
}
