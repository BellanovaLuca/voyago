import type { Metadata } from 'next';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Link non valido' };

export default function AuthCodeErrorPage() {
  return (
    <div className="surface-paper flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <TriangleAlert className="size-7" />
      </div>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold">Link non valido o scaduto</h1>
        <p className="max-w-sm text-muted-foreground">
          Non siamo riusciti a completare l’accesso. Il link potrebbe essere scaduto o già
          utilizzato. Riprova ad accedere.
        </p>
      </div>
      <Link href="/login" className={buttonVariants()}>
        Torna all’accesso
      </Link>
    </div>
  );
}
