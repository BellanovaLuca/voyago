import { describe, it, expect } from 'vitest';
import {
  formatDuration,
  formatDistance,
  formatTime,
  parseDateOnly,
  toISODate,
  formatCurrency,
  pluralize,
} from './format';

describe('formatDuration', () => {
  it('formatta ore e minuti', () => {
    expect(formatDuration(90)).toBe('1h 30m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(120)).toBe('2h');
  });
  it('gestisce valori assenti o non positivi', () => {
    expect(formatDuration(0)).toBe('—');
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(undefined)).toBe('—');
  });
});

describe('formatDistance', () => {
  it('usa i metri sotto 1 km', () => {
    expect(formatDistance(0.85)).toBe('850 m');
  });
  it('usa i km sopra 1', () => {
    expect(formatDistance(12.4)).toMatch(/km$/);
  });
  it('gestisce valori assenti', () => {
    expect(formatDistance(null)).toBe('—');
  });
});

describe('formatTime', () => {
  it('tronca a HH:MM', () => {
    expect(formatTime('14:30:00')).toBe('14:30');
    expect(formatTime('09:05')).toBe('09:05');
    expect(formatTime(null)).toBe('');
  });
});

describe('parseDateOnly / toISODate', () => {
  it('parsea una data locale senza shift di timezone', () => {
    const d = parseDateOnly('2025-03-10');
    expect(d).not.toBeNull();
    expect(d!.getFullYear()).toBe(2025);
    expect(d!.getMonth()).toBe(2); // marzo (0-based)
    expect(d!.getDate()).toBe(10);
  });
  it('round-trip con toISODate', () => {
    expect(toISODate(new Date(2025, 0, 5))).toBe('2025-01-05');
    expect(toISODate(parseDateOnly('2024-12-31')!)).toBe('2024-12-31');
  });
  it('ritorna null su input non valido', () => {
    expect(parseDateOnly('')).toBeNull();
    expect(parseDateOnly(null)).toBeNull();
  });
});

describe('formatCurrency', () => {
  it('formatta un importo con simbolo di valuta', () => {
    expect(formatCurrency(10, 'EUR')).toContain('€');
  });
  it('tratta valori non finiti come 0', () => {
    expect(formatCurrency(NaN, 'EUR')).toContain('0');
  });
  it('non lancia su codici valuta malformati (fallback)', () => {
    expect(() => formatCurrency(5, '')).not.toThrow();
    expect(formatCurrency(5, '')).toContain('5');
  });
});

describe('pluralize', () => {
  it('sceglie singolare/plurale', () => {
    expect(pluralize(1, 'giorno', 'giorni')).toBe('giorno');
    expect(pluralize(2, 'giorno', 'giorni')).toBe('giorni');
    expect(pluralize(0, 'giorno', 'giorni')).toBe('giorni');
  });
});
