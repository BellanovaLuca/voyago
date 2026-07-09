import { describe, it, expect } from 'vitest';
import { validateAttachment, validateCoverImage, MAX_ATTACHMENT_BYTES } from './upload';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0];
const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34];
const HTML = Array.from('<html><script>', (c) => c.charCodeAt(0));

function file(bytes: number[], name: string, type: string, size?: number): File {
  const blob = new Blob([new Uint8Array(bytes)], { type });
  const f = new File([blob], name, { type });
  if (size != null) Object.defineProperty(f, 'size', { value: size });
  return f;
}

describe('validateAttachment', () => {
  it('accetta un PNG dichiarato image/png', async () => {
    await expect(validateAttachment(file(PNG, 'foto.png', 'image/png'))).resolves.toEqual({
      isImage: true,
      mime: 'image/png',
    });
  });

  it('accetta un PDF dichiarato application/pdf', async () => {
    const res = await validateAttachment(file(PDF, 'doc.pdf', 'application/pdf'));
    expect(res.isImage).toBe(false);
  });

  it('rifiuta un SVG (contenuto attivo, non in whitelist)', async () => {
    await expect(
      validateAttachment(file([0x3c, 0x73, 0x76, 0x67], 'x.svg', 'image/svg+xml')),
    ).rejects.toThrow(/non supportato/i);
  });

  it('rifiuta HTML che si spaccia per PNG (magic-byte incoerenti)', async () => {
    await expect(validateAttachment(file(HTML, 'evil.png', 'image/png'))).rejects.toThrow(
      /immagine valida/i,
    );
  });

  it('rifiuta file oltre la dimensione massima', async () => {
    await expect(
      validateAttachment(file(PNG, 'big.png', 'image/png', MAX_ATTACHMENT_BYTES + 1)),
    ).rejects.toThrow(/25 MB/i);
  });

  it('rifiuta file vuoti', async () => {
    await expect(validateAttachment(file([], 'x.png', 'image/png'))).rejects.toThrow(/vuoto/i);
  });
});

describe('validateCoverImage', () => {
  it('accetta un JPEG', async () => {
    const res = await validateCoverImage(file(JPEG, 'cover.jpg', 'image/jpeg'));
    expect(res.isImage).toBe(true);
  });
  it('rifiuta un GIF per la copertina (non in whitelist copertine)', async () => {
    await expect(
      validateCoverImage(file([0x47, 0x49, 0x46, 0x38], 'c.gif', 'image/gif')),
    ).rejects.toThrow(/non supportato/i);
  });
  it('rifiuta un PNG falso (contenuto non immagine)', async () => {
    await expect(validateCoverImage(file(HTML, 'c.png', 'image/png'))).rejects.toThrow(
      /immagine valida/i,
    );
  });
});
