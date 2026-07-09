import { describe, it, expect } from 'vitest';
import {
  parseDate,
  parseCosto,
  parseDurata,
  guessMapping,
  previewImport,
  type ImportConfig,
} from './import-trip';

describe('parseDate', () => {
  it('accetta ISO e formati europei', () => {
    expect(parseDate('2025-03-10')).toBe('2025-03-10');
    expect(parseDate('10/03/2025')).toBe('2025-03-10');
    expect(parseDate('10.03.25')).toBe('2025-03-10');
  });
  it('rifiuta date fuori range (fix mese/giorno 99)', () => {
    expect(parseDate('99/99/2025')).toBeNull();
    expect(parseDate('2025-13-01')).toBeNull();
    expect(parseDate('2025-02-30')).toBeNull();
  });
  it('rifiuta valori vuoti o non-date', () => {
    expect(parseDate('')).toBeNull();
    expect(parseDate('ciao')).toBeNull();
  });
});

describe('parseCosto', () => {
  it('arrotonda a 2 decimali e clampa i negativi a 0', () => {
    expect(parseCosto('12,50')).toBe(12.5);
    expect(parseCosto('-5')).toBe(0);
  });
  it('applica il tetto massimo', () => {
    expect(parseCosto('99999999999')).toBe(9_999_999);
  });
  it('ritorna null su valori non numerici', () => {
    expect(parseCosto('gratis')).toBeNull();
    expect(parseCosto('')).toBeNull();
  });
});

describe('parseDurata', () => {
  it('arrotonda all’intero e clampa i negativi', () => {
    expect(parseDurata('90')).toBe(90);
    expect(parseDurata('90.7')).toBe(91);
    expect(parseDurata('-10')).toBe(0);
  });
  it('applica il tetto di sanità', () => {
    expect(parseDurata('9999999')).toBe(525_600);
  });
});

describe('guessMapping', () => {
  it('indovina le colonne dalle intestazioni', () => {
    const { mapping, dayColumn } = guessMapping(['Giorno', 'Luogo', 'Ora', 'Costo €']);
    expect(dayColumn).toBe('Giorno');
    expect(mapping.luogo_di_interesse).toBe('Luogo');
    expect(mapping.ora).toBe('Ora');
    expect(mapping.costo).toBe('Costo €');
  });
});

describe('previewImport', () => {
  it('raggruppa per giorno e salta le righe senza contenuto', () => {
    const config: ImportConfig = {
      nome: 'Roma',
      valuta: 'EUR',
      dayColumn: 'Giorno',
      mapping: { luogo_di_interesse: 'Luogo' },
      rows: [
        { Giorno: '1', Luogo: 'Colosseo' },
        { Giorno: '1', Luogo: 'Foro Romano' },
        { Giorno: '2', Luogo: 'Duomo' },
        { Giorno: '2', Luogo: '' }, // vuota → non conta come tappa
      ],
    };
    const preview = previewImport(config);
    expect(preview.dayCount).toBe(2);
    expect(preview.stopCount).toBe(3);
  });

  it('un solo giorno quando non c’è colonna di raggruppamento', () => {
    const config: ImportConfig = {
      nome: 'Gita',
      valuta: 'EUR',
      dayColumn: '',
      mapping: { luogo_di_interesse: 'Posto' },
      rows: [{ Posto: 'A' }, { Posto: 'B' }],
    };
    const preview = previewImport(config);
    expect(preview.dayCount).toBe(1);
    expect(preview.stopCount).toBe(2);
  });
});
