'use client';

import { Document, Page, View, Text, StyleSheet, pdf } from '@react-pdf/renderer';
import type { TripWithDays } from '@/types/database.types';
import {
  formatDateFull,
  formatDateRange,
  formatTime,
  formatCurrency,
  formatDistance,
  formatDuration,
} from '@/lib/format';

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: '#1f2933', fontFamily: 'Helvetica' },
  title: { fontSize: 22, fontFamily: 'Helvetica-Bold', marginBottom: 2 },
  subtitle: { fontSize: 11, color: '#52606d', marginBottom: 18 },
  day: { marginBottom: 14 },
  dayTitle: {
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    color: '#0d7a85',
    borderBottom: '1pt solid #cbd2d9',
    paddingBottom: 3,
    marginBottom: 6,
  },
  dayNote: { fontSize: 9, color: '#52606d', marginBottom: 6 },
  stop: { marginBottom: 7, paddingLeft: 8 },
  stopHead: { fontSize: 10.5, fontFamily: 'Helvetica-Bold' },
  stopSub: { fontSize: 9.5, color: '#3e4c59', marginTop: 1 },
  stopMeta: { fontSize: 9, color: '#7b8794', marginTop: 1 },
  stopNote: { fontSize: 9, color: '#52606d', marginTop: 1 },
  daySubtotal: { fontSize: 9, color: '#52606d', marginTop: 5, textAlign: 'right' },
  total: {
    marginTop: 12,
    paddingTop: 8,
    borderTop: '1pt solid #cbd2d9',
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    color: '#0d7a85',
    textAlign: 'right',
  },
  footer: {
    position: 'absolute',
    bottom: 22,
    left: 40,
    right: 40,
    fontSize: 8,
    color: '#9aa5b1',
    textAlign: 'center',
  },
});

function dayTotal(stops: TripWithDays['days'][number]['stops']): number {
  return stops.reduce((sum, s) => sum + (s.costo ?? 0), 0);
}

function TripDoc({ trip }: { trip: TripWithDays }) {
  const total = trip.days.reduce((sum, d) => sum + dayTotal(d.stops), 0);
  const currency = trip.valuta;

  return (
    <Document title={trip.nome} author="Voyago">
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{trip.nome}</Text>
        <Text style={styles.subtitle}>
          {[trip.destinazione, formatDateRange(trip.data_inizio, trip.data_fine)]
            .filter(Boolean)
            .join('  ·  ')}
        </Text>

        {trip.days.map((day, di) => (
          <View key={day.id} style={styles.day} wrap={false}>
            <Text style={styles.dayTitle}>
              Giorno {di + 1}
              {day.data ? `  —  ${formatDateFull(day.data)}` : ''}
            </Text>
            {day.note_del_giorno ? <Text style={styles.dayNote}>{day.note_del_giorno}</Text> : null}

            {day.stops.map((stop, i) => {
              const meta: string[] = [];
              if (stop.durata_minuti != null) meta.push(`Durata ${formatDuration(stop.durata_minuti)}`);
              if (i > 0 && stop.distanza_dal_precedente_km != null) {
                meta.push(`${formatDistance(stop.distanza_dal_precedente_km)} dalla precedente`);
              }
              const head = [
                `${i + 1}.`,
                stop.ora ? formatTime(stop.ora) : null,
                stop.attivita || stop.luogo_di_interesse || 'Tappa',
                stop.costo != null ? `· ${formatCurrency(stop.costo, currency)}` : null,
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <View key={stop.id} style={styles.stop}>
                  <Text style={styles.stopHead}>{head}</Text>
                  {stop.attivita && stop.luogo_di_interesse ? (
                    <Text style={styles.stopSub}>{stop.luogo_di_interesse}</Text>
                  ) : null}
                  {stop.indirizzo ? <Text style={styles.stopMeta}>{stop.indirizzo}</Text> : null}
                  {meta.length > 0 ? <Text style={styles.stopMeta}>{meta.join('  ·  ')}</Text> : null}
                  {stop.note ? <Text style={styles.stopNote}>{stop.note}</Text> : null}
                </View>
              );
            })}

            {dayTotal(day.stops) > 0 ? (
              <Text style={styles.daySubtotal}>
                Subtotale giorno: {formatCurrency(dayTotal(day.stops), currency)}
              </Text>
            ) : null}
          </View>
        ))}

        <Text style={styles.total}>Totale viaggio: {formatCurrency(total, currency)}</Text>

        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Voyago  ·  ${trip.nome}  ·  ${pageNumber} / ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

/** Genera il PDF dell'itinerario e avvia il download lato client. */
export async function downloadTripPdf(trip: TripWithDays): Promise<void> {
  const blob = await pdf(<TripDoc trip={trip} />).toBlob();
  const url = URL.createObjectURL(blob);
  const slug = trip.nome.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'itinerario'}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
