'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { MapPinned, CalendarDays, ChevronDown, Check } from 'lucide-react';
import type { TripWithDays } from '@/types/database.types';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateShort } from '@/lib/format';
import { cn } from '@/lib/utils';

// Leaflet usa `window`: caricamento solo lato client.
const LeafletMap = dynamic(() => import('./leaflet-map'), {
  ssr: false,
  loading: () => <Skeleton className="h-[65vh] w-full rounded-2xl sm:h-[72vh]" />,
});

interface DayOption {
  value: string;
  label: string;
  sub?: string;
}

export function MapView({ trip }: { trip: TripWithDays }) {
  const [selectedDay, setSelectedDay] = React.useState<string>('all');

  const geoDays = trip.days
    .map((d, i) => ({ day: d, index: i }))
    .filter(({ day }) => day.stops.some((s) => s.lat != null && s.lng != null));

  if (geoDays.length === 0) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-border py-20 text-center">
        <MapPinned className="mb-3 size-8 text-muted-foreground" />
        <p className="font-display text-lg font-medium">Nessuna tappa sulla mappa</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Aggiungi le coordinate alle tappe (attiva il geocoding e cerca un luogo, oppure
          inseriscile a mano) per vederle qui con il percorso.
        </p>
      </div>
    );
  }

  const options: DayOption[] = [
    { value: 'all', label: 'Tutti i giorni', sub: `${geoDays.length} sulla mappa` },
    ...geoDays.map(({ day, index }) => ({
      value: day.id,
      label: `Giorno ${index + 1}`,
      sub: day.data ? formatDateShort(day.data) : undefined,
    })),
  ];

  return (
    <div className="space-y-3">
      <DayPicker options={options} value={selectedDay} onChange={setSelectedDay} />
      <LeafletMap trip={trip} selectedDayId={selectedDay === 'all' ? null : selectedDay} />
    </div>
  );
}

function DayPicker({
  options,
  value,
  onChange,
}: {
  options: DayOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) ?? options[0];

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-card py-2 pl-3 pr-2.5 text-sm font-medium shadow-sm transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <CalendarDays className="size-4 text-primary" />
        <span>{current?.label}</span>
        {current?.sub && (
          <span className="text-xs font-normal text-muted-foreground">· {current.sub}</span>
        )}
        <ChevronDown
          className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1.5 w-64 animate-scale-in overflow-hidden rounded-xl border border-border bg-popover p-1.5 shadow-float"
        >
          <div className="no-scrollbar max-h-72 overflow-y-auto">
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    active ? 'bg-primary/10 font-medium text-primary' : 'hover:bg-muted',
                  )}
                >
                  <span className="flex-1">
                    {opt.label}
                    {opt.sub && (
                      <span
                        className={cn(
                          'ml-1.5 text-xs font-normal',
                          active ? 'text-primary/70' : 'text-muted-foreground',
                        )}
                      >
                        {opt.sub}
                      </span>
                    )}
                  </span>
                  {active && <Check className="size-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
