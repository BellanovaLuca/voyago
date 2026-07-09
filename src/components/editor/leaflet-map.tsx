'use client';

import 'leaflet/dist/leaflet.css';
import * as React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { TripWithDays, Stop } from '@/types/database.types';
import { categoryMeta } from '@/lib/categories';
import { formatTime, formatCurrency } from '@/lib/format';
import { getMapTileUrl } from '@/lib/env';

interface MappedStop {
  stop: Stop;
  order: number;
  dayIndex: number;
  position: [number, number];
}

function buildPoints(trip: TripWithDays, selectedDayId: string | null): MappedStop[] {
  const points: MappedStop[] = [];
  let order = 0;
  trip.days.forEach((day, dayIndex) => {
    if (selectedDayId && day.id !== selectedDayId) return;
    day.stops.forEach((stop) => {
      if (stop.lat != null && stop.lng != null) {
        order += 1;
        points.push({ stop, order, dayIndex, position: [stop.lat, stop.lng] });
      }
    });
  });
  return points;
}

function numberedIcon(color: string, n: number): L.DivIcon {
  return L.divIcon({
    className: 'voyago-marker',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};color:#fff;font:600 12px/1 ui-sans-serif,system-ui;border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45)">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -15],
  });
}

function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  const lastSignature = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (positions.length === 0) return;
    // Rifitta solo se le coordinate sono cambiate davvero: un re-render del
    // parent (autosave, ricalcolo routing) non deve resettare pan/zoom
    // dell'utente.
    const signature = positions.map((p) => p.join(',')).join(';');
    if (signature === lastSignature.current) return;
    lastSignature.current = signature;
    if (positions.length === 1) {
      map.setView(positions[0]!, 13);
      return;
    }
    map.fitBounds(L.latLngBounds(positions), { padding: [48, 48], maxZoom: 15 });
  }, [positions, map]);
  return null;
}

export default function LeafletMap({
  trip,
  selectedDayId = null,
}: {
  trip: TripWithDays;
  selectedDayId?: string | null;
}) {
  const points = React.useMemo(() => buildPoints(trip, selectedDayId), [trip, selectedDayId]);
  const positions = React.useMemo(() => points.map((p) => p.position), [points]);
  const center: [number, number] = positions[0] ?? [41.9028, 12.4964];

  return (
    // `isolate` + z-0: contiene gli z-index interni di Leaflet (controlli a
    // z-1000) così non coprono la barra budget e i suoi popover.
    <div className="relative z-0 h-[65vh] w-full overflow-hidden rounded-2xl border border-border shadow-card isolate sm:h-[72vh]">
      <MapContainer
        center={center}
        zoom={positions.length > 0 ? 12 : 5}
        scrollWheelZoom
        style={{ height: '100%', width: '100%' }}
      >
        {/* Endpoint canonico: i sottodomini {s} sono deprecati dalla policy OSM. */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url={getMapTileUrl()}
        />

        {positions.length > 1 && (
          <Polyline
            positions={positions}
            pathOptions={{ color: '#0d7a85', weight: 3, opacity: 0.8, dashArray: '6 9' }}
          />
        )}

        {points.map(({ stop, order, dayIndex, position }) => {
          const meta = categoryMeta(stop.categoria);
          return (
            <Marker key={stop.id} position={position} icon={numberedIcon(meta.color, order)}>
              <Popup>
                <div className="min-w-[12rem] space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: meta.color }}>
                    Giorno {dayIndex + 1} · {meta.label}
                  </p>
                  <p className="text-sm font-semibold">
                    {stop.attivita || stop.luogo_di_interesse || 'Tappa senza nome'}
                  </p>
                  {stop.attivita && stop.luogo_di_interesse && (
                    <p className="text-xs text-neutral-600">{stop.luogo_di_interesse}</p>
                  )}
                  <div className="flex flex-wrap gap-x-3 text-xs text-neutral-600">
                    {stop.ora && <span>🕑 {formatTime(stop.ora)}</span>}
                    {stop.costo != null && <span>{formatCurrency(stop.costo, trip.valuta)}</span>}
                  </div>
                  {stop.indirizzo && (
                    <p className="text-xs text-neutral-500">{stop.indirizzo}</p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        <FitBounds positions={positions} />
      </MapContainer>
    </div>
  );
}
