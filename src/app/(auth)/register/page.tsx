import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { safeInternalPath } from '@/lib/utils';

export const metadata: Metadata = { title: 'Crea un account' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeInternalPath((await searchParams).next);

  return (
    <div className="space-y-7">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Crea il tuo account</h1>
        <p className="text-muted-foreground">Inizia a pianificare il tuo prossimo viaggio in pochi secondi.</p>
      </div>
      <AuthForm mode="register" next={next} />
    </div>
  );
}
