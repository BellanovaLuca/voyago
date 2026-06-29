/** Client Open-Meteo (gratuito, no API key) per le previsioni giornaliere. */

import { fetchWithTimeout } from '@/lib/http';

export interface DailyWeather {
  code: number;
  tMax: number;
  tMin: number | null;
  precipProb: number | null;
}

export type WeatherIcon = 'sun' | 'cloud' | 'rain' | 'snow' | 'storm' | 'fog';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

// Nessuna cache a livello di modulo: la freschezza è gestita da React Query
// (staleTime/refetch), così un risultato vuoto transitorio non resta pinnato.
export async function fetchDailyWeather(
  lat: number,
  lng: number,
  date: string,
  signal?: AbortSignal,
): Promise<DailyWeather | null> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lng));
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  );
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('start_date', date);
  url.searchParams.set('end_date', date);

  const res = await fetchWithTimeout(url.toString(), { signal, timeoutMs: 8000 });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);

  const data = (await res.json()) as {
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: (number | null)[];
      temperature_2m_min?: (number | null)[];
      precipitation_probability_max?: (number | null)[];
    };
  };

  const d = data.daily;
  let result: DailyWeather | null = null;
  if (d?.time?.length && d.temperature_2m_max?.[0] != null) {
    result = {
      code: d.weather_code?.[0] ?? 0,
      tMax: d.temperature_2m_max[0]!,
      tMin: d.temperature_2m_min?.[0] ?? null,
      precipProb: d.precipitation_probability_max?.[0] ?? null,
    };
  }

  return result;
}

/** Mappa i codici meteo WMO a etichetta + icona. */
export function weatherInfo(code: number): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: 'Sereno', icon: 'sun' };
  if (code <= 3) return { label: 'Poco nuvoloso', icon: 'cloud' };
  if (code <= 48) return { label: 'Nebbia', icon: 'fog' };
  if (code <= 67) return { label: 'Pioggia', icon: 'rain' };
  if (code <= 77) return { label: 'Neve', icon: 'snow' };
  if (code <= 82) return { label: 'Rovesci', icon: 'rain' };
  if (code <= 86) return { label: 'Neve', icon: 'snow' };
  return { label: 'Temporale', icon: 'storm' };
}
