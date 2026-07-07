'use client';

import * as React from 'react';
import { Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5); // 0,5,…,55

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function TimeInput({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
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

  const [hStr, mStr] = value ? value.split(':') : ['', ''];
  const h = hStr ? Number(hStr) : null;
  const m = mStr ? Number(mStr) : null;

  function setTime(hh: number, mm: number) {
    onChange(`${pad(hh)}:${pad(mm)}`);
  }

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Orario"
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-transparent px-1.5 py-1 text-sm transition-colors hover:border-border',
          value ? 'text-foreground' : 'text-muted-foreground',
          className,
        )}
      >
        <Clock className="size-3.5" />
        <span className="tabular">{value || 'Ora'}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-36 animate-scale-in rounded-xl border border-border bg-popover p-2 shadow-float">
          <div className="flex items-stretch gap-1">
            <Column items={HOURS} selected={h} onSelect={(hh) => setTime(hh, m ?? 0)} />
            <span className="self-center text-muted-foreground">:</span>
            <Column items={MINUTES} selected={m} onSelect={(mm) => setTime(h ?? 0, mm)} />
          </div>
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-md py-1 text-xs text-muted-foreground transition-colors hover:text-destructive"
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

function Column({
  items,
  selected,
  onSelect,
}: {
  items: number[];
  selected: number | null;
  onSelect: (n: number) => void;
}) {
  const selRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    // Scrolla solo la colonna interna: scrollIntoView scrollerebbe anche gli
    // antenati (pagina inclusa), facendo saltare la vista all'apertura.
    const el = selRef.current;
    const column = el?.parentElement;
    if (!el || !column) return;
    column.scrollTop +=
      el.getBoundingClientRect().top -
      column.getBoundingClientRect().top -
      (column.clientHeight - el.clientHeight) / 2;
  }, []);

  return (
    <div className="no-scrollbar max-h-44 flex-1 overflow-y-auto rounded-lg bg-muted/40 p-1">
      {items.map((n) => (
        <button
          key={n}
          ref={n === selected ? selRef : undefined}
          type="button"
          onClick={() => onSelect(n)}
          className={cn(
            'block w-full rounded-md py-1 text-center text-sm tabular transition-colors',
            selected === n
              ? 'bg-primary font-semibold text-primary-foreground'
              : 'hover:bg-muted',
          )}
        >
          {pad(n)}
        </button>
      ))}
    </div>
  );
}
