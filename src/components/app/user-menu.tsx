'use client';

import { useRouter } from 'next/navigation';
import { LogOut, UserCog } from 'lucide-react';
import { Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui/dropdown';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { signOut } from '@/lib/auth/actions';

export function UserMenu({ email }: { email: string }) {
  const router = useRouter();
  const initial = (email.trim()[0] ?? '?').toUpperCase();

  return (
    <Dropdown
      className="w-56"
      trigger={
        <button
          type="button"
          aria-label="Menu account"
          className="grid size-9 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {initial}
        </button>
      }
    >
      <p className="truncate px-2.5 py-2 text-xs text-muted-foreground" title={email}>
        {email}
      </p>
      <DropdownSeparator />
      <DropdownItem icon={<UserCog />} onSelect={() => router.push('/account')}>
        Account
      </DropdownItem>
      <DropdownSeparator />
      <div className="flex items-center justify-between gap-2 px-1.5 py-1">
        <ThemeToggle className="size-8" />
        <form action={signOut}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 [&_svg]:size-4"
          >
            <LogOut />
            Esci
          </button>
        </form>
      </div>
    </Dropdown>
  );
}
