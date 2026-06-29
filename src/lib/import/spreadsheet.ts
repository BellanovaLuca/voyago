export interface ParsedSheet {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Legge la prima scheda di un file Excel/CSV e ne estrae intestazioni e righe
 * (tutte come stringhe). `xlsx` è importato dinamicamente per non pesare sul
 * bundle finché l'utente non importa davvero un file.
 */
export async function parseSpreadsheet(file: File): Promise<ParsedSheet> {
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
