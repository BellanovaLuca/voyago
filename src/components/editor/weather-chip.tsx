'use client';

import { useQuery } from '@tanstack/react-query';
import { Sun, Cloud, CloudRain, CloudSnow, CloudLightning, CloudFog, Droplets } from 'lucide-react';
import { fetchDailyWeather, weatherInfo, type WeatherIcon } from '@/lib/weather';

const ICONS: Record<WeatherIcon, typeof Sun> = {
  sun: Sun,
  cloud: Cloud,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
  fog: CloudFog,
};

export function WeatherChip({ lat, lng, date }: { lat: number; lng: number; date: string }) {
  const { data } = useQuery({
    queryKey: ['weather', lat.toFixed(3), lng.toFixed(3), date],
    queryFn: ({ signal }) => fetchDailyWeather(lat, lng, date, signal),
    staleTime: 60 * 60 * 1000,
    retry: 0,
  });

  if (!data) return null;

  const info = weatherInfo(data.code);
  const Icon = ICONS[info.icon];

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-xs text-muted-foreground"
      title={info.label}
    >
      <Icon className="size-3.5 text-primary" />
      <span className="tabular">
        {Math.round(data.tMax)}°{data.tMin != null ? `/${Math.round(data.tMin)}°` : ''}
      </span>
      {data.precipProb != null && data.precipProb >= 30 && (
        <span className="inline-flex items-center gap-0.5 tabular">
          <Droplets className="size-3" />
          {data.precipProb}%
        </span>
      )}
    </span>
  );
}
