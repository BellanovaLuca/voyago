'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import {
  startOfMonth,
  startOfWeek,
  addDays,
  addMonths,
  format,
  isSameDay,
  isSameMonth,
  isBefore,
  startOfDay,
  startOfToday,
} from 'date-fns';
import { it } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { parseDateOnly, toISODate } from '@/lib/format';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
const POPOVER_WIDTH = 288;
const POPOVER_HEIGHT = 372;

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  placeholder?: string;
  className?: string;
  ghost?: boolean;
  ariaLabel?: string;
}

export function DatePicker({
  value,
  onChange,
  min,
  placeholder = 'Scegli data',
  className,
  ghost,
  ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);

  const selected = parseDateOnly(value);
  const minDate = parseDateOnly(min);
  const [viewMonth, setViewMonth] = React.useState<Date>(
    () => startOfMonth(selected ?? startOfToday()),
  );

  const updatePosition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let left = rect.left;
    if (left + POPOVER_WIDTH > window.innerWidth - 8) left = window.innerWidth - POPOVER_WIDTH - 8;
    if (left < 8) left = 8;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < POPOVER_HEIGHT + 12 && rect.top > POPOVER_HEIGHT;
    const top = openUp ? rect.top - POPOVER_HEIGHT - 6 : rect.bottom + 6;
    setPos({ top, left });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    setViewMonth(startOfMonth(parseDateOnly(value) ?? startOfToday()));
    updatePosition();

    const onDocClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || popoverRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Fase capture + preventDefault: l'Escape chiude solo il calendario,
      // non anche l'eventuale Dialog che lo contiene.
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const gridStart = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 1 });
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const today = startOfToday();

  function pick(day: Date) {
    onChange(toISODate(day));
    setOpen(false);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel ?? placeholder}
        className={cn(
          ghost
            ? 'inline-flex items-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm text-muted-foreground transition-colors hover:border-border hover:text-foreground'
            : 'inline-flex h-10 w-full items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm shadow-sm transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
          className,
        )}
      >
        <CalendarDays className={cn('size-4 shrink-0', ghost ? '' : 'text-muted-foreground')} />
        <span className={cn('tabular', !selected && 'text-muted-foreground/70')}>
          {selected ? format(selected, 'd MMM yyyy', { locale: it }) : placeholder}
        </span>
      </button>

      {open &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ position: 'fixed', top: pos.top, left: pos.left, width: POPOVER_WIDTH }}
            className="z-[120] animate-scale-in rounded-xl border border-border bg-popover p-3 shadow-float"
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewMonth((m) => addMonths(m, -1))}
                aria-label="Mese precedente"
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="text-sm font-semibold capitalize">
                {format(viewMonth, 'MMMM yyyy', { locale: it })}
              </span>
              <button
                type="button"
                onClick={() => setViewMonth((m) => addMonths(m, 1))}
                aria-label="Mese successivo"
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>

            <div className="mb-1 grid grid-cols-7 text-center text-[0.7rem] font-medium uppercase text-muted-foreground">
              {WEEKDAYS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-0.5">
              {days.map((day) => {
                const inMonth = isSameMonth(day, viewMonth);
                const isSel = selected ? isSameDay(day, selected) : false;
                const isToday = isSameDay(day, today);
                const disabled = minDate ? isBefore(startOfDay(day), startOfDay(minDate)) : false;
                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    disabled={disabled}
                    onClick={() => pick(day)}
                    className={cn(
                      'grid size-9 place-items-center rounded-md text-sm tabular transition-colors',
                      !inMonth && 'text-muted-foreground/40',
                      inMonth && !isSel && 'hover:bg-muted',
                      isSel && 'bg-primary font-semibold text-primary-foreground',
                      !isSel && isToday && 'font-semibold text-primary ring-1 ring-inset ring-primary/40',
                      disabled && 'cursor-not-allowed opacity-30 hover:bg-transparent',
                    )}
                  >
                    {day.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2">
              <button
                type="button"
                onClick={() => pick(today)}
                className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
              >
                Oggi
              </button>
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-destructive"
                >
                  <X className="size-3.5" />
                  Rimuovi
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
