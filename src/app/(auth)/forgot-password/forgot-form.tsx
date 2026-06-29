'use client';

import * as React from 'react';
import { MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export function ForgotForm() {
  const { toast } = useToast();
  const [email, setEmail] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      // Risposta uniforme: non riveliamo se l'email esiste o meno.
      if (error && !error.message.toLowerCase().includes('rate')) {
        toast({ variant: 'error', title: 'Errore', description: 'Riprova tra qualche minuto.' });
      } else {
        setSent(true);
      }
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-3 text-sm">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-success" />
        <p>
          Se esiste un account con <span className="font-medium">{email}</span>, riceverai
          un’email con il link per reimpostare la password.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="tu@esempio.com"
          required
          autoFocus
        />
      </div>
      <Button type="submit" disabled={loading} className="w-full">
        {loading && <Spinner />}
        Invia link di reset
      </Button>
    </form>
  );
}
