import { haversineKm, roundTo } from '@/lib/geo';
import { fetchWithTimeout } from '@/lib/http';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  source: 'osrm' | 'haversine';
}

const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';
/** Velocità media presunta per stimare la durata quando si usa la linea d'aria. */
const FALLBACK_SPEED_KMH = 40;

function haversineFallback(from: LatLng, to: LatLng): RouteResult {
  const km = haversineKm(from.lat, from.lng, to.lat, to.lng);
  return {
    distanceKm: roundTo(km, 2),
    durationMin: Math.max(1, Math.round((km / FALLBACK_SPEED_KMH) * 60)),
    source: 'haversine',
  };
}

/**
 * Distanza e tempo di percorrenza tra due punti via OSRM pubblico.
 * In caso di errore/rete assente, fallback alla distanza in linea d'aria.
 */
export async function routeBetween(
  from: LatLng,
  to: LatLng,
  signal?: AbortSignal,
): Promise<RouteResult> {
  try {
    const url = `${OSRM_URL}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false&alternatives=false`;
    // Timeout esplicito: se OSRM non risponde, si va in fallback Haversine.
    const res = await fetchWithTimeout(url, { signal, timeoutMs: 8000 });
    if (res.ok) {
      const data = (await res.json()) as {
        code?: string;
        routes?: { distance: number; duration: number }[];
      };
      const route = data.routes?.[0];
      if (data.code === 'Ok' && route) {
        return {
          distanceKm: roundTo(route.distance / 1000, 2),
          durationMin: Math.max(1, Math.round(route.duration / 60)),
          source: 'osrm',
        };
      }
    }
  } catch {
    // rete assente o richiesta annullata: si usa il fallback
  }
  return haversineFallback(from, to);
}
