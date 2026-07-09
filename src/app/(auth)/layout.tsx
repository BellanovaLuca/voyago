import Link from 'next/link';
import { Logo, LogoMark } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme/theme-toggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[1.05fr_1fr]">
      <ThemeToggle className="absolute right-4 top-4 z-20" />

      {/* Pannello decorativo (solo desktop) */}
      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 30% 20%, transparent 0, transparent 38px, rgba(255,255,255,0.5) 39px, transparent 40px), radial-gradient(circle at 30% 20%, transparent 0, transparent 78px, rgba(255,255,255,0.4) 79px, transparent 80px), radial-gradient(circle at 30% 20%, transparent 0, transparent 128px, rgba(255,255,255,0.3) 129px, transparent 130px), radial-gradient(circle at 75% 80%, transparent 0, transparent 48px, rgba(255,255,255,0.4) 49px, transparent 50px), radial-gradient(circle at 75% 80%, transparent 0, transparent 98px, rgba(255,255,255,0.3) 99px, transparent 100px)',
          }}
        />
        <Link href="/" className="relative z-10 inline-flex items-center gap-2">
          <LogoMark className="size-8 [&_path]:!stroke-white/80 [&_circle]:!fill-primary [&>path:nth-child(2)]:!fill-white" />
          <span className="font-display text-2xl font-semibold">Voyago</span>
        </Link>

        <div className="relative z-10 max-w-md">
          <p className="font-display text-3xl font-medium leading-snug text-balance">
            Ogni grande viaggio comincia da un buon piano.
          </p>
          <p className="mt-4 text-primary-foreground/75">
            Organizza i tuoi itinerari giorno per giorno, tappa per tappa. Mappa,
            timeline, budget e meteo — sempre con te, su ogni dispositivo.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-6 text-sm text-primary-foreground/70">
          <span>Mappe OpenStreetMap</span>
          <span className="h-1 w-1 rounded-full bg-current" />
          <span>Sincronizzazione cloud</span>
          <span className="h-1 w-1 rounded-full bg-current" />
          <span>Export PDF</span>
        </div>
      </aside>

      {/* Form */}
      <main className="surface-paper flex min-h-dvh flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-7 animate-fade-up">
          <Link href="/" className="inline-flex lg:hidden">
            <Logo />
          </Link>
          {children}
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/privacy" className="hover:text-foreground hover:underline">
              Informativa privacy
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
