export interface ParsedSheet {
  headers: string[];
  rows: Record<string, string>[];
}

/** Tetto dimensione del file: un .xlsx è uno zip, cap prima di decomprimere. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
/** Tetto righe processate: evita freeze/OOM su file ostili o enormi. */
export const MAX_IMPORT_ROWS = 2000;

/**
 * Legge la prima scheda di un file Excel/CSV e ne estrae intestazioni e righe
 * (tutte come stringhe). `xlsx` è importato dinamicamente per non pesare sul
 * bundle finché l'utente non importa davvero un file.
 *
 * NB: il parsing gira sul main thread — accettabile entro i cap qui sopra; per
 * import massivi valuterebbe un Web Worker (vedi backlog).
 */
export async function parseSpreadsheet(file: File): Promise<ParsedSheet> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error('Il file supera i 5 MB. Riduci le righe o esporta un CSV più snello.');
  }
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return { headers: [], rows: [] };
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return { headers: [], rows: [] };

  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });
  if (json.length === 0) return { headers: [], rows: [] };
  if (json.length > MAX_IMPORT_ROWS) {
    throw new Error(`Troppe righe (max ${MAX_IMPORT_ROWS}). Suddividi il file e riprova.`);
  }

  const headers = Object.keys(json[0] ?? {}).filter((h) => h && !h.startsWith('__EMPTY'));
  const rows = json.map((record) => {
    const out: Record<string, string> = {};
    for (const header of headers) {
      out[header] = String(record[header] ?? '').trim();
    }
    return out;
  });

  return { headers, rows };
}
