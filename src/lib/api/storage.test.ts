import { describe, it, expect } from 'vitest';
import { publicUrlToPath } from './storage';

describe('publicUrlToPath', () => {
  it('estrae il path da un URL pubblico Supabase', () => {
    const url =
      'https://ref.supabase.co/storage/v1/object/public/trip-covers/uid-1/trip-2/cover-abc.png';
    expect(publicUrlToPath(url, 'trip-covers')).toBe('uid-1/trip-2/cover-abc.png');
  });

  it('decodifica i caratteri percent-encoded', () => {
    const url =
      'https://ref.supabase.co/storage/v1/object/public/trip-covers/uid/trip/foto%20mare.png';
    expect(publicUrlToPath(url, 'trip-covers')).toBe('uid/trip/foto mare.png');
  });

  it('ritorna null se il bucket non compare', () => {
    expect(publicUrlToPath('https://x/other/file.png', 'trip-covers')).toBeNull();
    expect(publicUrlToPath(null, 'trip-covers')).toBeNull();
    expect(publicUrlToPath(undefined, 'trip-covers')).toBeNull();
  });
});
