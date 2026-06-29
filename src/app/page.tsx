import Link from 'next/link';
import {
  Map,
  CalendarRange,
  Wallet,
  CloudSun,
  ListChecks,
  Route,
  ArrowRight,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const FEATURES = [
  { Icon: Route, title: 'Giorni e tappe', desc: 'Costruisci l’itinerario tappa per tappa, con orari, costi e logistica.' },
  { Icon: Map, title: 'Mappa interattiva', desc: 'Tutte le tappe numerate sulla mappa, con il percorso e le distanze.' },
  { Icon: CalendarRange, title: 'Timeline', desc: 'Vedi il viaggio come una linea temporale per giorni e orari.' },
  { Icon: Wallet, title: 'Budget', desc: 'Totali per giorno e complessivi, sempre sotto controllo.' },
  { Icon: CloudSun, title: 'Meteo', desc: 'Previsioni per data e luogo di ogni tappa, dove ci sono le coordinate.' },
  { Icon: ListChecks, title: 'Checklist', desc: 'Liste bagagli e cose da fare, spuntabili e per categoria.' },
];

export default function LandingPage() {
  return (
    <div className="surface-paper min-h-dvh">
      <header className="container flex h-16 items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'hidden sm:inline-flex')}>
            Accedi
          </Link>
          <Link href="/register" className={buttonVariants({ size: 'sm' })}>
            Inizia gratis
          </Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="container relative grid place-items-center py-20 text-center sm:py-28">
          <div className="max-w-3xl animate-fade-up space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-sm text-muted-foreground">
              <span className="size-1.5 rounded-full bg-accent" />
              Il tuo compagno di viaggio, dal piano alla partenza
            </span>
            <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-6xl">
              Pianifica viaggi che{' '}
              <span className="text-primary">funzionano davvero</span>.
            </h1>
            <p className="mx-auto max-w-xl text-lg text-muted-foreground text-pretty">
              Voyago organizza i tuoi viaggi giorno per giorno e tappa per tappa.
              Mappe, distanze, budget, meteo e checklist — tutto in un posto, sincronizzato
              su ogni dispositivo.
            </p>
            <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
              <Link href="/register" className={cn(buttonVariants({ size: 'lg' }), 'group w-full sm:w-auto')}>
                Crea il tuo primo viaggio
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/login" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full sm:w-auto')}>
                Ho già un account
              </Link>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="container pb-24">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, title, desc }, i) => (
              <div
                key={title}
                className="animate-fade-up rounded-xl border border-border/80 bg-card p-6 shadow-card transition-shadow hover:shadow-float"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="mb-4 inline-flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <h3 className="font-display text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60">
        <div className="container flex flex-col items-center justify-between gap-3 py-8 text-sm text-muted-foreground sm:flex-row">
          <Logo className="opacity-80" />
          <p>Mappe © OpenStreetMap · Meteo Open-Meteo · Realizzato con Next.js & Supabase</p>
        </div>
      </footer>
    </div>
  );
}
