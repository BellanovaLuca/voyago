/**
 * Rilevamento dei paesi visitati: point-in-polygon (ray casting) sulle
 * geometrie di un GeoJSON dei paesi. Nessuna dipendenza esterna.
 */

export type CountryGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

export interface CountryFeature {
  type: 'Feature';
  id?: string | number;
  properties: { name?: string } | null;
  geometry: CountryGeometry;
}

export interface CountryCollection {
  type: 'FeatureCollection';
  features: CountryFeature[];
}

export interface VisitedCountry {
  id: string;
  name: string;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

type BBox = [number, number, number, number]; // minLng, minLat, maxLng, maxLat

function ringBBox(ring: number[][], box: BBox): void {
  for (const pt of ring) {
    const lng = pt[0]!;
    const lat = pt[1]!;
    if (lng < box[0]) box[0] = lng;
    if (lat < box[1]) box[1] = lat;
    if (lng > box[2]) box[2] = lng;
    if (lat > box[3]) box[3] = lat;
  }
}

function featureBBox(f: CountryFeature): BBox {
  const box: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  const g = f.geometry;
  if (g.type === 'Polygon') g.coordinates.forEach((ring) => ringBBox(ring, box));
  else g.coordinates.forEach((poly) => poly.forEach((ring) => ringBBox(ring, box)));
  return box;
}

function inBBox(lng: number, lat: number, b: BBox): boolean {
  return lng >= b[0] && lng <= b[2] && lat >= b[1] && lat <= b[3];
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!;
    const yi = ring[i]![1]!;
    const xj = ring[j]![0]!;
    const yj = ring[j]![1]!;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInRings(lng: number, lat: number, rings: number[][][]): boolean {
  if (rings.length === 0 || !pointInRing(lng, lat, rings[0]!)) return false;
  for (let i = 1; i < rings.length; i += 1) {
    if (pointInRing(lng, lat, rings[i]!)) return false; // dentro un "buco"
  }
  return true;
}

export function pointInFeature(lng: number, lat: number, f: CountryFeature): boolean {
  const g = f.geometry;
  if (g.type === 'Polygon') return pointInRings(lng, lat, g.coordinates);
  return g.coordinates.some((poly) => pointInRings(lng, lat, poly));
}

export function featureId(f: { id?: string | number; properties?: { name?: string } | null }): string {
  return String(f.id ?? f.properties?.name ?? '');
}

/** Per ciascun punto, trova il paese che lo contiene. Ritorna l'elenco unico. */
export function computeVisited(
  points: LatLngPoint[],
  collection: CountryCollection,
): VisitedCountry[] {
  const bboxes = collection.features.map(featureBBox);
  const visited = new Map<string, string>();
  for (const p of points) {
    if (p.lat == null || p.lng == null) continue;
    for (let i = 0; i < collection.features.length; i += 1) {
      const box = bboxes[i]!;
      if (!inBBox(p.lng, p.lat, box)) continue;
      const f = collection.features[i]!;
      if (pointInFeature(p.lng, p.lat, f)) {
        const id = featureId(f);
        visited.set(id, f.properties?.name ?? id);
        break;
      }
    }
  }
  return [...visited.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'it'));
}
