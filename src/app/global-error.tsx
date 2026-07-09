'use client';

/**
 * Error boundary di ultima istanza: cattura errori del root layout, dove
 * l'`error.tsx` per-segmento non arriva. Rende un documento HTML minimale e
 * autoconsistente (non può fare affidamento sul layout, che è appena fallito).
 */

import * as React from 'react';
import { logger, errorContext } from '@/lib/logger';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    logger.error('Errore globale (root layout)', { ...errorContext(error), digest: error.digest });
  }, [error]);

  return (
    <html lang="it">
      <body
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          margin: 0,
          padding: '2rem',
          fontFamily: 'system-ui, sans-serif',
          background: '#0d1722',
          color: '#f8f4ec',
        }}
      >
        <div style={{ maxWidth: '28rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            Qualcosa è andato storto
          </h1>
          <p style={{ opacity: 0.8, marginBottom: '1.5rem', lineHeight: 1.5 }}>
            Si è verificato un errore imprevisto. Riprova; se il problema persiste, ricarica la
            pagina{error.digest ? ` (codice: ${error.digest})` : ''}.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              cursor: 'pointer',
              borderRadius: '0.5rem',
              border: 'none',
              padding: '0.625rem 1.25rem',
              fontSize: '0.875rem',
              fontWeight: 500,
              background: '#0d7a85',
              color: '#fff',
            }}
          >
            Riprova
          </button>
        </div>
      </body>
    </html>
  );
}
