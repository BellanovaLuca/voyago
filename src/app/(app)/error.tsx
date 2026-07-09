'use client';

import * as React from 'react';
import { RefreshCcw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { logger, errorContext } from '@/lib/logger';

/**
 * Error boundary dell'area autenticata: un errore di caricamento (rete, DB,
 * migration mancante) mostra un errore esplicito con retry, mai uno stato
 * vuoto che sembra "non hai dati".
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    logger.error('Errore area app', { ...errorContext(error), digest: error.digest });
  }, [error]);

  return (
    <div className="container py-16">
      <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-dashed border-border px-6 py-14 text-center">
        <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <TriangleAlert className="size-7" />
        </div>
        <h1 className="font-display text-xl font-semibold">Qualcosa è andato storto</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Non siamo riusciti a caricare i tuoi dati. Controlla la connessione e riprova
          {error.digest ? ` (codice: ${error.digest})` : ''}.
        </p>
        <Button onClick={reset} className="mt-5">
          <RefreshCcw />
          Riprova
        </Button>
      </div>
    </div>
  );
}
