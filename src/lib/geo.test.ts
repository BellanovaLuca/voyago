import { describe, it, expect } from 'vitest';
import { haversineKm, roundTo } from './geo';

describe('haversineKm', () => {
  it('è zero per punti coincidenti', () => {
    expect(haversineKm(45, 9, 45, 9)).toBe(0);
  });
  it('un grado di longitudine all’equatore è circa 111 km', () => {
    expect(haversineKm(0, 0, 0, 1)).toBeCloseTo(111.19, 0);
  });
  it('è simmetrica', () => {
    const a = haversineKm(41.9, 12.5, 48.85, 2.35); // Roma → Parigi
    const b = haversineKm(48.85, 2.35, 41.9, 12.5);
    expect(a).toBeCloseTo(b, 6);
    expect(a).toBeGreaterThan(1100); // ~1100 km reali
    expect(a).toBeLessThan(1200);
  });
});

describe('roundTo', () => {
  it('arrotonda al numero di decimali', () => {
    expect(roundTo(3.14159, 2)).toBe(3.14);
    expect(roundTo(2.5, 0)).toBe(3);
    expect(roundTo(1.005, 1)).toBe(1);
  });
});
