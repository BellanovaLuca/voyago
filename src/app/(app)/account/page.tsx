import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AccountClient } from '@/components/account/account-client';

export const metadata: Metadata = { title: 'Account' };

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  return (
    <div className="container max-w-2xl py-8">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Account</h1>
        <p className="mt-1 text-muted-foreground">Gestisci email, password e i tuoi dati.</p>
      </header>
      <AccountClient email={user.email ?? ''} userId={user.id} />
    </div>
  );
}
