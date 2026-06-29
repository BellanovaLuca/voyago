'use client';

import * as React from 'react';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface SaveStatusContextValue {
  /** Registra una promise di salvataggio: aggiorna l'indicatore di stato. */
  track: (promise: Promise<unknown>) => void;
  state: SaveState;
}

const SaveStatusContext = React.createContext<SaveStatusContextValue | null>(null);

export function useSaveStatus(): SaveStatusContextValue {
  const ctx = React.useContext(SaveStatusContext);
  if (!ctx) throw new Error('useSaveStatus deve essere usato dentro <SaveStatusProvider>');
  return ctx;
}

export function SaveStatusProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = React.useState(0);
  const [error, setError] = React.useState(false);
  const [savedOnce, setSavedOnce] = React.useState(false);

  const track = React.useCallback((promise: Promise<unknown>) => {
    setPending((n) => n + 1);
    setError(false);
    promise
      .then(() => setSavedOnce(true))
      .catch(() => setError(true))
      .finally(() => setPending((n) => Math.max(0, n - 1)));
  }, []);

  const state: SaveState = error
    ? 'error'
    : pending > 0
      ? 'saving'
      : savedOnce
        ? 'saved'
        : 'idle';

  return (
    <SaveStatusContext.Provider value={{ track, state }}>{children}</SaveStatusContext.Provider>
  );
}
