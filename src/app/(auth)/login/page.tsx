import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';
import { safeInternalPath } from '@/lib/utils';

export const metadata: Metadata = { title: 'Accedi' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeInternalPath((await searchParams).next);

  return (
    <div className="space-y-7">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Bentornato</h1>
        <p className="text-muted-foreground">Accedi per continuare a pianificare i tuoi viaggi.</p>
      </div>
      <AuthForm mode="login" next={next} />
    </div>
  );
}
