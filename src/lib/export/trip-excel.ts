import type { TripWithDays } from '@/types/database.types';
import { categoryMeta } from '@/lib/categories';
import { formatTime } from '@/lib/format';

/**
 * Esporta l'itinerario in un file .xlsx (una riga per tappa). Le intestazioni
 * sono pensate per essere ri-importabili dall'import guidato dell'app.
 */
export async function downloadTripExcel(trip: TripWithDays): Promise<void> {
  const XLSX = await import('xlsx');

  const rows: Record<string, string | number>[] = [];
  trip.days.forEach((day, di) => {
    day.stops.forEach((stop) => {
      rows.push({
        Giorno: di + 1,
        Data: day.data ?? '',
        Ora: formatTime(stop.ora),
        Luogo: stop.luogo_di_interesse ?? '',
        Attività: stop.attivita ?? '',
        Categoria: categoryMeta(stop.categoria).label,
        'Durata (min)': stop.durata_minuti ?? '',
        Costo: stop.costo ?? '',
        Indirizzo: stop.indirizzo ?? '',
        'Distanza dal prec. (km)': stop.distanza_dal_precedente_km ?? '',
        Note: stop.note ?? '',
      });
    });
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Itinerario');

  const slug =
    trip.nome.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'itinerario';
  XLSX.writeFile(workbook, `${slug}.xlsx`);
}
