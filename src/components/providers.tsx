'use client';

import * as React from 'react';
import { ThemeProvider } from 'next-themes';
import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from '@/lib/query-client';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/env';
import { ToastProvider } from '@/components/ui/toast';

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  // Il QueryClient del browser è un singleton e sopravvive alle navigazioni
  // client-side: al cambio di utente (logout o login di un altro account)
  // va svuotato, altrimenti su un dispositivo condiviso l'utente successivo
  // vedrebbe i dati in cache del precedente.
  React.useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let lastUserId: string | null | undefined;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user?.id ?? null;
      if (lastUserId !== undefined && userId !== lastUserId) queryClient.clear();
      lastUserId = userId;
    });
    return () => subscription.unsubscribe();
  }, [queryClient]);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
