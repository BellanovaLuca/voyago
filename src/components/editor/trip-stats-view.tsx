'use client';

import { Route, Clock, Wallet, MapPin, CalendarDays, BarChart3 } from 'lucide-react';
import type { TripWithDays } from '@/types/database.types';
import { categoryMeta } from '@/lib/categories';
import { formatDistance, formatDuration, formatCurrency } from '@/lib/format';

export function TripStatsView({ trip }: { trip: TripWithDays }) {
  const stops = trip.days.flatMap((d) => d.stops);

  if (stops.length === 0) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-border py-20 text-center">
        <BarChart3 className="mb-3 size-8 text-muted-foreground" />
        <p className="font-display text-lg font-medium">Ancora nessuna statistica</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Aggiungi tappe (con costi, durate e coordinate) per vedere qui i numeri del viaggio.
        </p>
      </div>
    );
  }

  const totalKm = stops.reduce((s, st) => s + (st.distanza_dal_precedente_km ?? 0), 0);
  const totalTravel = stops.reduce((s, st) => s + (st.durata_tragitto_min ?? 0), 0);
  const totalCost = stops.reduce((s, st) => s + (st.costo ?? 0), 0);

  const catCount = new Map<string, number>();
  for (const st of stops) catCount.set(st.categoria, (catCount.get(st.categoria) ?? 0) + 1);
  const categories = [...catCount.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
  const maxCat = Math.max(1, ...categories.map((c) => c.count));

  // Segmenti del donut (conic-gradient): percentuali cumulative sul totale tappe.
  let acc = 0;
  const donutSegments = categories.map((c) => {
    const start = acc;
    acc += (c.count / stops.length) * 100;
    return `${categoryMeta(c.key).color} ${start}% ${acc}%`;
  });
  const donutBackground = `conic-gradient(${donutSegments.join(', ')})`;

  const perDay = trip.days.map((d, i) => ({
    label: `Giorno ${i + 1}`,
    stops: d.stops.length,
    km: d.stops.reduce((s, st) => s + (st.distanza_dal_precedente_km ?? 0), 0),
    cost: d.stops.reduce((s, st) => s + (st.costo ?? 0), 0),
  }));

  const cards = [
    { icon: <Wallet />, label: 'Budget totale', value: formatCurrency(totalCost, trip.valuta) },
    { icon: <Route />, label: 'Distanza', value: totalKm > 0 ? formatDistance(totalKm) : '—' },
    { icon: <Clock />, label: 'In viaggio', value: totalTravel > 0 ? formatDuration(totalTravel) : '—' },
    { icon: <MapPin />, label: 'Tappe', value: String(stops.length) },
    { icon: <CalendarDays />, label: 'Giorni', value: String(trip.days.length) },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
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

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-card">
          <h2 className="mb-4 font-display text-lg font-semibold">Tappe per categoria</h2>
          <div className="flex flex-col items-center gap-6">
            <div className="relative grid size-44 shrink-0 place-items-center">
              <div
                className="size-44 rounded-full"
                style={{ background: donutBackground }}
                aria-hidden
              />
              <div className="absolute grid size-28 place-items-center rounded-full bg-card text-center shadow-sm">
                <div>
                  <div className="font-display text-3xl font-semibold leading-none tabular">
                    {stops.length}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">tappe</div>
                </div>
              </div>
            </div>

            <ul className="w-full space-y-2.5">
              {categories.map((c) => {
                const m = categoryMeta(c.key);
                const Icon = m.Icon;
                const pct = Math.round((c.count / stops.length) * 100);
                return (
                  <li key={c.key} className="flex items-center gap-3">
                    <span
                      className="grid size-7 shrink-0 place-items-center rounded-lg"
                      style={{ background: `${m.color}1a`, color: m.color }}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium">{m.label}</span>
                        <span className="shrink-0 tabular text-muted-foreground">
                          {c.count} · {pct}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${(c.count / maxCat) * 100}%`, background: m.color }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-card">
          <h2 className="mb-3 font-display text-lg font-semibold">Dettaglio per giorno</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 font-medium">Giorno</th>
                  <th className="pb-2 text-right font-medium">Tappe</th>
                  <th className="pb-2 text-right font-medium">Km</th>
                  <th className="pb-2 text-right font-medium">Costo</th>
                </tr>
              </thead>
              <tbody>
                {perDay.map((d) => (
                  <tr key={d.label} className="border-t border-border/60">
                    <td className="py-1.5 text-muted-foreground">{d.label}</td>
                    <td className="py-1.5 text-right tabular">{d.stops}</td>
                    <td className="py-1.5 text-right tabular">{d.km > 0 ? formatDistance(d.km) : '—'}</td>
                    <td className="py-1.5 text-right tabular">
                      {d.cost > 0 ? formatCurrency(d.cost, trip.valuta) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
