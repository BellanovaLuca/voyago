'use client';

import * as React from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Compass, Globe2, CalendarDays, MapPin, Route, Clock, Wallet } from 'lucide-react';
import type { VisitedCountry } from '@/lib/geo-countries';
import { formatDistance, formatDuration, formatCurrency } from '@/lib/format';
import { buttonVariants } from '@/components/ui/button';

const WorldMap = dynamic(() => import('./world-map'), {
  ssr: false,
  loading: () => <div className="h-[60vh] w-full animate-pulse rounded-2xl bg-muted" />,
});

export interface InsightsStats {
  tripCount: number;
  dayCount: number;
  stopCount: number;
  totalKm: number;
  totalTravelMin: number;
  spendByCurrency: { valuta: string; total: number }[];
}

export function InsightsClient({
  stats,
  coords,
}: {
  stats: InsightsStats;
  coords: { lat: number; lng: number }[];
}) {
  const [countries, setCountries] = React.useState<VisitedCountry[]>([]);

  const cards = [
    { icon: <Compass />, label: 'Viaggi', value: String(stats.tripCount) },
    { icon: <Globe2 />, label: 'Paesi visitati', value: String(countries.length) },
    { icon: <CalendarDays />, label: 'Giorni', value: String(stats.dayCount) },
    { icon: <MapPin />, label: 'Tappe', value: String(stats.stopCount) },
    { icon: <Route />, label: 'Distanza', value: stats.totalKm > 0 ? formatDistance(stats.totalKm) : '—' },
    { icon: <Clock />, label: 'In viaggio', value: stats.totalTravelMin > 0 ? formatDuration(stats.totalTravelMin) : '—' },
  ];

  return (
    <div className="container space-y-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Esplora</h1>
        <p className="mt-1 text-muted-foreground">Una panoramica su tutti i tuoi viaggi.</p>
      </div>

      {stats.tripCount === 0 ? (
        <div className="surface-paper flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-20 text-center">
          <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Globe2 className="size-7" />
          </div>
          <h2 className="font-display text-xl font-semibold">Ancora nessun dato</h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            Crea un viaggio e aggiungi tappe: qui vedrai chilometri, spese e i paesi visitati sulla
            mappa.
          </p>
          <Link href="/dashboard" className={`${buttonVariants()} mt-5`}>
            Vai ai viaggi
          </Link>
        </div>
      ) : (
        <>
          {/* KPI */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {cards.map((c) => (
              <div key={c.label} className="rounded-xl border border-border/80 bg-card p-4 shadow-card">
                <div className="mb-2 inline-flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4">
                  {c.icon}
                </div>
                <div className="font-display text-2xl font-semibold tabular">{c.value}</div>
                <div className="text-xs text-muted-foreground">{c.label}</div>
              </div>
            ))}
          </div>

          {/* Spese per valuta */}
          <section className="rounded-xl border border-border/80 bg-card p-5 shadow-card">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
              <Wallet className="size-4 text-primary" />
              Spese per valuta
            </h2>
            {stats.spendByCurrency.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nessun costo registrato.</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {stats.spendByCurrency.map((s) => (
                  <div
                    key={s.valuta}
                    className="rounded-lg border border-border/70 bg-muted/30 px-4 py-2.5"
                  >
                    <div className="text-xs text-muted-foreground">{s.valuta}</div>
                    <div className="font-display text-xl font-semibold tabular">
                      {formatCurrency(s.total, s.valuta)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Mappa dei paesi visitati */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold">
              Paesi visitati
              {countries.length > 0 && (
                <span className="text-muted-foreground"> · {countries.length}</span>
              )}
            </h2>
            {coords.length === 0 ? (
              <div className="grid place-items-center rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
                Aggiungi le coordinate alle tappe (geocoding) per vedere i paesi colorati sulla
                mappa.
              </div>
            ) : (
              <>
                <WorldMap points={coords} onVisited={setCountries} />
                {countries.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {countries.map((c) => (
                      <span
                        key={c.id}
                        className="rounded-full border border-border bg-card px-2.5 py-1 text-xs"
                      >
                        {c.name}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
