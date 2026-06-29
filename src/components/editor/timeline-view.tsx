'use client';

import { CalendarOff } from 'lucide-react';
import type { TripWithDays } from '@/types/database.types';
import { categoryMeta } from '@/lib/categories';
import { formatDateFull, formatTime, formatCurrency, formatDuration } from '@/lib/format';

export function TimelineView({ trip }: { trip: TripWithDays }) {
  const hasAny = trip.days.some((d) => d.stops.length > 0);

  if (!hasAny) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-border py-20 text-center">
        <CalendarOff className="mb-3 size-8 text-muted-foreground" />
        <p className="font-display text-lg font-medium">Timeline vuota</p>
        <p className="text-sm text-muted-foreground">
          Aggiungi tappe (con un orario) per vederle qui in ordine cronologico.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {trip.days.map((day, di) => (
        <div key={day.id}>
          <div className="mb-4 flex flex-wrap items-baseline gap-x-2">
            <h2 className="font-display text-lg font-semibold">Giorno {di + 1}</h2>
            {day.data && (
              <span className="text-sm capitalize text-muted-foreground">{formatDateFull(day.data)}</span>
            )}
          </div>

          {day.stops.length === 0 ? (
            <p className="pl-4 text-sm text-muted-foreground">Nessuna tappa in questo giorno.</p>
          ) : (
            <ol className="relative ml-3 border-l border-border pl-7">
              {day.stops.map((stop) => {
                const meta = categoryMeta(stop.categoria);
                const Icon = meta.Icon;
                return (
                  <li key={stop.id} className="relative pb-6 last:pb-0">
                    <span
                      className="absolute -left-[2.2rem] grid size-7 place-items-center rounded-full border-2 border-background shadow-sm"
                      style={{ backgroundColor: meta.color }}
                    >
                      <Icon className="size-3.5 text-white" />
                    </span>
                    <div className="flex flex-wrap items-baseline gap-2">
                      {stop.ora && (
                        <span className="font-mono text-sm tabular text-primary">{formatTime(stop.ora)}</span>
                      )}
                      <p className="font-medium">
                        {stop.attivita || stop.luogo_di_interesse || 'Tappa senza nome'}
                      </p>
                    </div>
                    {stop.attivita && stop.luogo_di_interesse && (
                      <p className="text-sm text-muted-foreground">{stop.luogo_di_interesse}</p>
                    )}
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span style={{ color: meta.color }}>{meta.label}</span>
                      {stop.durata_minuti != null && <span>{formatDuration(stop.durata_minuti)}</span>}
                      {stop.costo != null && (
                        <span className="tabular">{formatCurrency(stop.costo, trip.valuta)}</span>
                      )}
                      {stop.indirizzo && <span className="max-w-[16rem] truncate">{stop.indirizzo}</span>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ))}
    </div>
  );
}
