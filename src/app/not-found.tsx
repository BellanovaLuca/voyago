import Link from 'next/link';
import { Compass } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="surface-paper flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Compass className="size-8" />
      </div>
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold">Pagina non trovata</h1>
        <p className="max-w-sm text-muted-foreground">
          La rotta che cercavi non esiste o è stata spostata.
        </p>
      </div>
      <Link href="/dashboard" className={buttonVariants()}>
        Torna alla dashboard
      </Link>
    </div>
  );
}
