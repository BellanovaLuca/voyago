'use client';

import 'leaflet/dist/leaflet.css';
import * as React from 'react';
import { MapContainer, GeoJSON } from 'react-leaflet';
import type { Layer, PathOptions } from 'leaflet';
import type { Feature, GeoJsonObject } from 'geojson';
import {
  computeVisited,
  featureId,
  type CountryCollection,
  type VisitedCountry,
} from '@/lib/geo-countries';
import { fetchWithTimeout } from '@/lib/http';
import { logger, errorContext } from '@/lib/logger';

// Servito da /public: niente dipendenza runtime da CDN di terzi (disponibilità
// e supply-chain — il contenuto remoto finirebbe in un sink innerHTML di Leaflet).
const GEOJSON_URL = '/data/countries.geo.json';

export default function WorldMap({
  points,
  onVisited,
}: {
  points: { lat: number; lng: number }[];
  onVisited?: (countries: VisitedCountry[]) => void;
}) {
  const [collection, setCollection] = React.useState<CountryCollection | null>(null);
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    const controller = new AbortController();
    fetchWithTimeout(GEOJSON_URL, { signal: controller.signal, timeoutMs: 8000 })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`GeoJSON ${r.status}`))))
      .then((data) => setCollection(data as CountryCollection))
      .catch((e) => {
        if (controller.signal.aborted) return; // smontaggio: non è un errore
        logger.warn('Caricamento mappa paesi non riuscito', errorContext(e));
        setError(true);
      });
    return () => controller.abort();
  }, []);

  const visited = React.useMemo(
    () => (collection ? computeVisited(points, collection) : []),
    [collection, points],
  );
  const visitedIds = React.useMemo(() => new Set(visited.map((v) => v.id)), [visited]);

  const onVisitedRef = React.useRef(onVisited);
  onVisitedRef.current = onVisited;
  React.useEffect(() => {
    if (collection) onVisitedRef.current?.(visited);
  }, [collection, visited]);

  if (error) {
    return (
      <div className="grid h-[60vh] place-items-center rounded-2xl border border-dashed border-border text-sm text-muted-foreground">
        Impossibile caricare la mappa dei paesi.
      </div>
    );
  }
  if (!collection) {
    return <div className="h-[60vh] w-full animate-pulse rounded-2xl bg-muted" />;
  }

  const styleFn = (feature?: Feature): PathOptions => {
    const isVisited = feature ? visitedIds.has(featureId(feature)) : false;
    return {
      fillColor: isVisited ? '#15807e' : '#94a3b8',
      fillOpacity: isVisited ? 0.78 : 0.12,
      color: '#ffffff',
      weight: 0.5,
    };
  };

  const onEach = (feature: Feature, layer: Layer): void => {
    const name = (feature.properties as { name?: string } | null)?.name;
    if (!name) return;
    // Leaflet renderizza i tooltip stringa via innerHTML: passiamo un nodo di
    // testo così il nome non viene mai interpretato come HTML.
    const el = document.createElement('span');
    el.textContent = name;
    layer.bindTooltip(el, { sticky: true });
  };

  return (
    <div className="relative z-0 h-[60vh] w-full overflow-hidden rounded-2xl border border-border bg-card isolate">
      <MapContainer
        center={[25, 5]}
        zoom={1.6}
        minZoom={1}
        worldCopyJump
        scrollWheelZoom
        attributionControl={false}
        style={{ height: '100%', width: '100%', background: 'transparent' }}
      >
        <GeoJSON
          key={[...visitedIds].sort().join('|')}
          data={collection as unknown as GeoJsonObject}
          style={styleFn}
          onEachFeature={onEach}
        />
      </MapContainer>
    </div>
  );
}
