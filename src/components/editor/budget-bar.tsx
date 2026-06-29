'use client';

import * as React from 'react';
import { Wallet, Download, CalendarDays, MapPin } from 'lucide-react';
import type { TripWithDays } from '@/types/database.types';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ExportDialog } from './export-dialog';

export function BudgetBar({ trip }: { trip: TripWithDays }) {
  const [exportOpen, setExportOpen] = React.useState(false);

  const total = trip.days.reduce(
    (sum, d) => sum + d.stops.reduce((a, s) => a + (s.costo ?? 0), 0),
    0,
  );
  const stopCount = trip.days.reduce((sum, d) => sum + d.stops.length, 0);

  return (
    <div className="sticky bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="container flex items-center justify-between gap-3 py-3">
        <div className="flex items-center divide-x divide-border overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <Metric icon={<CalendarDays />} value={trip.days.length} label="Giorni" />
          <Metric icon={<MapPin />} value={stopCount} label="Tappe" />
          <Metric icon={<Wallet />} value={formatCurrency(total, trip.valuta)} label="Budget" accent />
        </div>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          aria-label="Scarica itinerario"
          title="Scarica (PDF o Excel)"
          className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-card text-foreground/80 shadow-sm transition-colors hover:bg-muted"
        >
          <Download className="size-4" />
        </button>
      </div>

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} trip={trip} />
    </div>
  );
}

function Metric({
  icon,
  value,
  label,
  accent,
}: {
  icon: React.ReactNode;
  value: React.ReactNode;
  label: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
      <span
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-4',
          accent ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
        )}
      >
        {icon}
      </span>
      <div className="leading-tight">
        <div
          className={cn(
            'font-display font-semibold tabular',
            accent ? 'text-base text-primary' : 'text-sm',
          )}
        >
          {value}
        </div>
        <div className="text-[11px] text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}
