'use client';

import * as React from 'react';
import { Plus, MoreVertical, Trash2, Route } from 'lucide-react';
import type { DayWithStops, Stop, DayUpdate } from '@/types/database.types';
import { GhostInput, toTextOrNull } from './fields';
import { WeatherChip } from './weather-chip';
import { DatePicker } from '@/components/ui/date-picker';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { formatCurrency, formatDistance, formatDuration } from '@/lib/format';

interface DaySectionProps {
  day: DayWithStops;
  index: number;
  currency: string;
  onUpdateDay: (dayId: string, patch: DayUpdate) => void;
  onDeleteDay: (day: DayWithStops) => void;
  onAddStop: (dayId: string) => void;
  /** Area delle tappe (lista ordinabile, iniettata dal contenitore DnD). */
  children: React.ReactNode;
}

function DaySectionBase({
  day,
  index,
  currency,
  onUpdateDay,
  onDeleteDay,
  onAddStop,
  children,
}: DaySectionProps) {
  const subtotal = day.stops.reduce((sum, s) => sum + (s.costo ?? 0), 0);
  const firstGeo = day.stops.find((s) => s.lat != null && s.lng != null);

  return (
    <section className="scroll-mt-32">
      <div className="mb-3 flex items-center gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 font-display text-sm font-semibold text-primary">
          {index + 1}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <h2 className="font-display text-lg font-semibold">Giorno {index + 1}</h2>
            <DatePicker
              value={day.data ?? ''}
              onChange={(v) => onUpdateDay(day.id, { data: v || null })}
              ghost
              placeholder="Aggiungi data"
              ariaLabel={`Data del giorno ${index + 1}`}
            />
          </div>
        </div>
        {day.data && firstGeo?.lat != null && firstGeo.lng != null && (
          <WeatherChip lat={firstGeo.lat} lng={firstGeo.lng} date={day.data} />
        )}
        {subtotal > 0 && (
          <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium tabular text-secondary-foreground">
            {formatCurrency(subtotal, currency)}
          </span>
        )}
        <Dropdown
          trigger={
            <button
              type="button"
              aria-label="Azioni giorno"
              className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <MoreVertical className="size-4" />
            </button>
          }
        >
          <DropdownItem variant="destructive" icon={<Trash2 />} onSelect={() => onDeleteDay(day)}>
            Elimina giorno
          </DropdownItem>
        </Dropdown>
      </div>

      <GhostInput
        value={day.note_del_giorno ?? ''}
        onChange={(e) => onUpdateDay(day.id, { note_del_giorno: toTextOrNull(e.target.value) })}
        placeholder="Note del giorno…"
        className="mb-3 text-sm text-muted-foreground"
        aria-label="Note del giorno"
      />

      {children}

      <button
        type="button"
        onClick={() => onAddStop(day.id)}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
      >
        <Plus className="size-4" />
        Aggiungi tappa
      </button>
    </section>
  );
}

export const DaySection = React.memo(DaySectionBase);

export function StopConnector({ stop }: { stop: Stop }) {
  const dist = stop.distanza_dal_precedente_km;
  const dur = stop.durata_tragitto_min;

  if (dist == null && dur == null) {
    return <div className="ml-[1.45rem] h-2.5 w-0.5 route-line" aria-hidden />;
  }

  return (
    <div className="ml-[0.9rem] flex items-center gap-2 py-0.5 text-xs text-muted-foreground">
      <div className="h-5 w-0.5 route-line" />
      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5">
        <Route className="size-3" />
        {dist != null && <span className="tabular">{formatDistance(dist)}</span>}
        {dist != null && dur != null && <span aria-hidden>·</span>}
        {dur != null && <span className="tabular">{formatDuration(dur)}</span>}
      </span>
    </div>
  );
}
