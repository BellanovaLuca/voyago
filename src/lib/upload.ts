/**
 * Validazione dei file caricati dall'utente (allegati e copertine).
 *
 * `file.type` è fornito dal browser e derivato dall'estensione: inaffidabile e
 * falsificabile. Qui verifichiamo i **magic-byte** reali (CLAUDE.md §2.7) e
 * rifiutiamo in particolare `image/svg+xml` e i file che mentono sul proprio
 * tipo. Il controllo lato Storage (allowed_mime_types) resta la difesa a monte.
 */

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // coerente col bucket
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

/** Immagini raster consentite. Volutamente SENZA SVG (contenuto attivo). */
export const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/heic',
  'image/heif',
]);

/** Immagini per le copertine (bucket pubblico): niente GIF/heic, no SVG. */
export const ALLOWED_COVER_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
]);

export const ALLOWED_DOC_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
]);

type SniffResult = 'image' | 'binary-doc' | 'text' | 'unknown';

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

/** Identifica la famiglia del file dai primi byte. */
function sniff(bytes: Uint8Array): SniffResult {
  // Immagini raster
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image'; // PNG
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image'; // JPEG
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return 'image'; // GIF8
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return 'image'; // RIFF....WEBP
  if (startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4)) return 'image'; // ....ftyp (avif/heic/heif)

  // Documenti binari
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return 'binary-doc'; // %PDF
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return 'binary-doc'; // PK.. (docx/xlsx = zip)
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) return 'binary-doc'; // OLE (doc/xls)

  // Nessun byte NUL nell'header → plausibilmente testo (csv/txt)
  if (!bytes.slice(0, 16).includes(0x00)) return 'text';
  return 'unknown';
}

async function readHeader(file: File, n = 16): Promise<Uint8Array> {
  const buf = await file.slice(0, n).arrayBuffer();
  return new Uint8Array(buf);
}

export interface ValidatedUpload {
  isImage: boolean;
  /** MIME dichiarato, normalizzato (mai vuoto). */
  mime: string;
}

/**
 * Valida un allegato: dimensione, tipo dichiarato in whitelist e coerenza con i
 * magic-byte reali. Lancia `Error` con messaggio mostrabile all'utente.
 */
export async function validateAttachment(file: File): Promise<ValidatedUpload> {
  if (file.size === 0) throw new Error('Il file è vuoto.');
  if (file.size > MAX_ATTACHMENT_BYTES) throw new Error('Il file supera i 25 MB.');

  const declared = file.type;
  const header = await readHeader(file);
  const detected = sniff(header);

  if (ALLOWED_IMAGE_MIME.has(declared)) {
    if (detected !== 'image') throw new Error('Il contenuto non è un’immagine valida.');
    return { isImage: true, mime: declared };
  }
  if (ALLOWED_DOC_MIME.has(declared)) {
    const isText = declared === 'text/plain' || declared === 'text/csv';
    if (isText) {
      if (detected !== 'text') throw new Error('Il file di testo non è valido.');
    } else if (detected !== 'binary-doc') {
      throw new Error('Il contenuto del documento non è valido.');
    }
    return { isImage: false, mime: declared };
  }
  throw new Error('Tipo di file non supportato.');
}

/** Valida un'immagine di copertina (immagini raster, no SVG). */
export async function validateCoverImage(file: File): Promise<ValidatedUpload> {
  if (file.size === 0) throw new Error('Il file è vuoto.');
  if (file.size > MAX_COVER_BYTES) throw new Error("L'immagine supera i 5 MB.");
  if (!ALLOWED_COVER_MIME.has(file.type)) {
    throw new Error('Formato non supportato: usa PNG, JPG, WebP o AVIF.');
  }
  const detected = sniff(await readHeader(file));
  if (detected !== 'image') throw new Error('Il contenuto non è un’immagine valida.');
  return { isImage: true, mime: file.type };
}
