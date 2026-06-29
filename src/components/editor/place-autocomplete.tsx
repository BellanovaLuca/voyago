'use client';

import * as React from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { searchPlaces, type GeoResult } from '@/lib/geocoding';
import { GhostInput } from './fields';
import { cn } from '@/lib/utils';

interface PlaceAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (place: GeoResult) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export function PlaceAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder,
  className,
  ariaLabel,
}: PlaceAutocompleteProps) {
  const [open, setOpen] = React.useState(false);
  const [results, setResults] = React.useState<GeoResult[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(false);
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  React.useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  function runSearch(q: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    abortRef.current?.abort();
    if (q.trim().length < 3) {
      setResults([]);
      setLoading(false);
      setError(false);
      setOpen(false);
      return;
    }
    setLoading(true);
    setError(false);
    setOpen(true);
    debounceRef.current = setTimeout(async () => {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const r = await searchPlaces(q, ctrl.signal);
        if (!ctrl.signal.aborted) {
          setResults(r);
          setError(false);
          setLoading(false);
        }
      } catch (e) {
        // Ignora le richieste superate/annullate: non devono toccare lo stato.
        if (ctrl.signal.aborted) return;
        if (!(e instanceof DOMException && e.name === 'AbortError')) {
          setError(true);
          setLoading(false);
        }
      }
    }, 450);
  }

  return (
    <div ref={wrapRef} className="relative flex-1">
      <GhostInput
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          runSearch(e.target.value);
        }}
        onFocus={() => {
          if (results.length > 0) setOpen(true);
        }}
        placeholder={placeholder}
        className={cn('pr-7', className)}
        aria-label={ariaLabel}
        autoComplete="off"
      />
      {loading && (
        <Loader2 className="absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
      )}

      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 w-full min-w-[18rem] overflow-hidden rounded-lg border border-border bg-popover shadow-float">
          {loading && (
            <div className="px-3 py-2 text-sm text-muted-foreground">Ricerca in corso…</div>
          )}
          {!loading && error && (
            <div className="px-3 py-2 text-sm text-destructive">Errore nella ricerca. Riprova.</div>
          )}
          {!loading && !error && results.length === 0 && (
            <div className="px-3 py-2 text-sm text-muted-foreground">Nessun risultato.</div>
          )}
          {!loading &&
            results.map((r, i) => (
              <button
                key={`${r.lat},${r.lng},${i}`}
                type="button"
                onClick={() => {
                  onSelect(r);
                  setOpen(false);
                  setResults([]);
                }}
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.displayName}</span>
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
