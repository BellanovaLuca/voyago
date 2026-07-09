import { describe, it, expect } from 'vitest';
import { safeInternalPath, cn } from './utils';

describe('safeInternalPath', () => {
  it('accetta percorsi interni', () => {
    expect(safeInternalPath('/dashboard')).toBe('/dashboard');
    expect(safeInternalPath('/trips/123?tab=map')).toBe('/trips/123?tab=map');
  });

  it('blocca open-redirect protocol-relative e backslash', () => {
    expect(safeInternalPath('//evil.com')).toBe('/insights');
    expect(safeInternalPath('/\\evil.com')).toBe('/insights');
    expect(safeInternalPath('https://evil.com')).toBe('/insights');
  });

  it('usa il fallback per valori assenti o non-path', () => {
    expect(safeInternalPath(null)).toBe('/insights');
    expect(safeInternalPath(undefined)).toBe('/insights');
    expect(safeInternalPath('relativo')).toBe('/insights');
    expect(safeInternalPath('/ok', '/home')).toBe('/ok');
    expect(safeInternalPath('bad', '/home')).toBe('/home');
  });
});

describe('cn', () => {
  it('unisce classi e risolve i conflitti Tailwind', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4');
    expect(cn('text-sm', false, undefined, 'font-bold')).toBe('text-sm font-bold');
  });
});
