/**
 * Helper di formattazione condivisi (locale it-IT di default).
 * Centralizzati per coerenza in tutta l'app: budget, distanze, durate, date.
 */

// Un formatter per valuta, riusato: crearne uno a ogni chiamata è costoso
// nelle liste (budget bar, card, PDF). In cache solo le valute valide.
const currencyFormatters = new Map<string, Intl.NumberFormat>();

export function formatCurrency(value: number | null | undefined, currency = 'EUR'): string {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  let formatter = currencyFormatters.get(currency);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat('it-IT', {
        style: 'currency',
        currency,
        maximumFractionDigits: 2,
      });
    } catch {
      // Codice valuta malformato su una riga: non deve far crashare la pagina.
      return `${n.toLocaleString('it-IT', { maximumFractionDigits: 2 })} ${currency}`;
    }
    currencyFormatters.set(currency, formatter);
  }
  return formatter.format(n);
}

/** Distanza in km -> "850 m" oppure "12,4 km". */
export function formatDistance(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km)) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toLocaleString('it-IT', { maximumFractionDigits: 1 })} km`;
}

/** Minuti -> "1h 30m" / "45m" / "2h". */
export function formatDuration(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return '—';
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

/** "HH:MM:SS" o "HH:MM" -> "HH:MM" (vuoto se assente). */
export function formatTime(time: string | null | undefined): string {
  if (!time) return '';
  return time.slice(0, 5);
}

const DATE_FULL = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const DATE_SHORT = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });

/** Parsea una data "YYYY-MM-DD" come data locale (no shift di timezone). */
export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function formatDateFull(value: string | null | undefined): string {
  const date = parseDateOnly(value);
  return date ? DATE_FULL.format(date) : '';
}

export function formatDateShort(value: string | null | undefined): string {
  const date = parseDateOnly(value);
  return date ? DATE_SHORT.format(date) : '';
}

/** Intervallo date di un viaggio -> "12 – 18 mag 2025". */
export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
): string {
  const s = parseDateOnly(start);
  const e = parseDateOnly(end);
  if (s && e) {
    const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
    if (sameMonth) {
      const day = new Intl.DateTimeFormat('it-IT', { day: 'numeric' }).format(s);
      const rest = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }).format(e);
      return `${day} – ${rest}`;
    }
    return `${DATE_SHORT.format(s)} – ${DATE_SHORT.format(e)} ${e.getFullYear()}`;
  }
  if (s) return `dal ${formatDateShort(start)}`;
  if (e) return `fino al ${formatDateShort(end)}`;
  return 'Date da definire';
}

export function pluralize(n: number, singular: string, plural: string): string {
  return n === 1 ? singular : plural;
}

/** Date locale -> "YYYY-MM-DD" (senza shift di timezone). */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
