import { describe, it, expect } from 'vitest';
import { buildCsp } from './csp';

describe('buildCsp', () => {
  const csp = buildCsp('NONCE123');

  it('include il nonce negli script', () => {
    expect(csp).toContain("'nonce-NONCE123'");
    expect(csp).toContain("'strict-dynamic'");
  });

  it('NON usa unsafe-inline per gli script (fuori da dev)', () => {
    // In ambiente test NODE_ENV !== 'development' → policy di produzione.
    const scriptSrc = csp.split(';').find((d) => d.trim().startsWith('script-src')) ?? '';
    expect(scriptSrc).not.toContain('unsafe-inline');
  });

  it('blocca object e framing', () => {
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
  });

  it('consente i connect verso i servizi previsti', () => {
    expect(csp).toContain('nominatim.openstreetmap.org');
    expect(csp).toContain('router.project-osrm.org');
    expect(csp).toContain('api.open-meteo.com');
    expect(csp).toContain('*.supabase.co');
  });
});
