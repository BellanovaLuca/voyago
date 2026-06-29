'use client';

import * as React from 'react';
import { Clock, X, Minus, Plus } from 'lucide-react';
import { formatDuration } from '@/lib/format';
import { cn } from '@/lib/utils';

const PRESETS = [15, 30, 45, 60, 90, 120, 180, 240];

export function DurationInput({
  value,
  onChange,
  className,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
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

  const hours = value != null ? Math.floor(value / 60) : 0;
  const mins = value != null ? value % 60 : 0;

  function setHM(h: number, m: number) {
    const total = Math.max(0, h) * 60 + Math.max(0, Math.min(59, m));
    onChange(total === 0 ? null : total);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Durata"
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-transparent px-1.5 py-1 text-sm transition-colors hover:border-border',
          value != null ? 'text-foreground' : 'text-muted-foreground',
          className,
        )}
      >
        <Clock className="size-3.5" />
        <span className="tabular">{value != null ? formatDuration(value) : 'Durata'}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-64 animate-scale-in rounded-xl border border-border bg-popover p-3 shadow-float">
          <div className="mb-3 text-center font-display text-2xl font-semibold tabular">
            {value != null ? (
              formatDuration(value)
            ) : (
              <span className="text-muted-foreground/40">—</span>
            )}
          </div>
          <div className="flex items-center justify-center gap-3">
            <Stepper label="ore" value={hours} onChange={(h) => setHM(h, mins)} max={48} />
            <span className="text-muted-foreground">:</span>
            <Stepper label="min" value={mins} onChange={(m) => setHM(hours, m)} max={59} step={5} />
          </div>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChange(p)}
                className={cn(
                  'rounded-lg border py-1 text-xs tabular transition-colors',
                  value === p
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:bg-muted',
                )}
              >
                {formatDuration(p)}
              </button>
            ))}
          </div>
          {value != null && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="mt-3 flex w-full items-center justify-center gap-1 border-t border-border pt-2 text-xs text-muted-foreground transition-colors hover:text-destructive"
            >
              <X className="size-3.5" />
              Azzera
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Stepper({
  label,
  value,
  onChange,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max: number;
  step?: number;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - step))}
          aria-label={`Diminuisci ${label}`}
          className="grid size-6 place-items-center rounded-md border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Minus className="size-3" />
        </button>
        <span className="w-7 text-center text-sm font-medium tabular">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + step))}
          aria-label={`Aumenta ${label}`}
          className="grid size-6 place-items-center rounded-md border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-3" />
        </button>
      </div>
      <span className="text-[0.65rem] uppercase tracking-wide text-muted-foreground">{label}</span>
    </div>
  );
}
