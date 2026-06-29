import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Logo } from '@/components/brand/logo';
import { UserMenu } from '@/components/app/user-menu';
import { AppNav } from '@/components/app/app-nav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/65">
        <div className="container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-5">
            <Link href="/insights" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
              <Logo />
            </Link>
            <AppNav />
          </div>
          <div className="flex items-center gap-2">
            <UserMenu email={user.email ?? ''} />
          </div>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
