'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { useSaveStatus } from '@/components/editor/save-status';
import {
  fetchTripWithDays,
  updateStop,
  updateDay,
  addStop as apiAddStop,
  addDay as apiAddDay,
  deleteStop as apiDeleteStop,
  deleteDay as apiDeleteDay,
} from '@/lib/api/itinerary';
import { updateTrip } from '@/lib/api/trips';
import { haversineKm, roundTo } from '@/lib/geo';
import { routeBetween } from '@/lib/routing';
import type {
  TripWithDays,
  DayWithStops,
  Stop,
  StopInsert,
  StopUpdate,
  DayUpdate,
  TripUpdate,
} from '@/types/database.types';

const SAVE_DELAY = 600;

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
}

/** Campi modificabili di una tappa (per ripristino dopo undo). */
function pickStopFields(stop: Stop): Partial<StopInsert> {
  return {
    luogo_di_interesse: stop.luogo_di_interesse,
    attivita: stop.attivita,
    ora: stop.ora,
    durata_minuti: stop.durata_minuti,
    costo: stop.costo,
    indirizzo: stop.indirizzo,
    lat: stop.lat,
    lng: stop.lng,
    distanza_dal_precedente_km: stop.distanza_dal_precedente_km,
    durata_tragitto_min: stop.durata_tragitto_min,
    categoria: stop.categoria,
    note: stop.note,
  };
}

export interface ItineraryStore {
  trip: TripWithDays;
  updateTripFields: (patch: TripUpdate) => void;
  updateDayFields: (dayId: string, patch: DayUpdate) => void;
  updateStopFields: (stopId: string, patch: StopUpdate) => void;
  addNewDay: () => void;
  removeDay: (dayId: string) => void;
  addNewStop: (dayId: string) => Promise<void>;
  removeStop: (stopId: string) => void;
  restoreStop: (snapshot: Stop) => void;
  /** Ricalcola distanza/tempo (OSRM, fallback Haversine) per i segmenti adiacenti alla tappa. */
  recomputeRoutingForStop: (stopId: string) => void;
  /** Aggiorna l'arrangiamento dei giorni in cache (feedback live del drag). */
  mutateDays: (producer: (days: DayWithStops[]) => DayWithStops[]) => void;
  /** Dopo un riordino: rinumera, ricalcola le distanze (Haversine) e persiste. */
  commitReorder: (affectedDayIds: string[]) => void;
  isTempId: (id: string) => boolean;
}

export function useItinerary(tripId: string, initial: TripWithDays): ItineraryStore {
  const supabase = React.useMemo(() => createClient(), []);
  const qc = useQueryClient();
  const { track } = useSaveStatus();
  const queryKey = React.useMemo(() => ['trip', tripId] as const, [tripId]);

  const { data: trip } = useQuery({
    queryKey,
    queryFn: async () => {
      const result = await fetchTripWithDays(supabase, tripId);
      if (!result) throw new Error('Viaggio non trovato');
      return result;
    },
    initialData: initial,
  });

  const timers = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pending = React.useRef<
    Map<
      string,
      { patch: Record<string, unknown>; persist: (p: Record<string, unknown>) => Promise<unknown> }
    >
  >(new Map());
  const routingTimers = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  React.useEffect(() => {
    const persistTimers = timers.current;
    const routeTimers = routingTimers.current;
    const pendingMap = pending.current;
    return () => {
      // Flush dei salvataggi ancora in sospeso prima dello smontaggio, così
      // l'ultima modifica non va persa su una navigazione rapida.
      pendingMap.forEach((entry) => {
        void entry.persist(entry.patch);
      });
      pendingMap.clear();
      persistTimers.forEach((t) => clearTimeout(t));
      routeTimers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const setTrip = React.useCallback(
    (updater: (t: TripWithDays) => TripWithDays) => {
      qc.setQueryData<TripWithDays>(queryKey, (prev) => (prev ? updater(prev) : prev));
    },
    [qc, queryKey],
  );

  const flushKey = React.useCallback(
    (saveKey: string) => {
      const entry = pending.current.get(saveKey);
      if (!entry) return;
      pending.current.delete(saveKey);
      const t = timers.current.get(saveKey);
      if (t) {
        clearTimeout(t);
        timers.current.delete(saveKey);
      }
      track(entry.persist(entry.patch));
    },
    [track],
  );

  const queuePersist = React.useCallback(
    (
      saveKey: string,
      patch: Record<string, unknown>,
      persist: (merged: Record<string, unknown>) => Promise<unknown>,
    ) => {
      const prev = pending.current.get(saveKey);
      pending.current.set(saveKey, {
        patch: { ...(prev?.patch ?? {}), ...patch },
        persist,
      });
      const prevTimer = timers.current.get(saveKey);
      if (prevTimer) clearTimeout(prevTimer);
      timers.current.set(saveKey, setTimeout(() => flushKey(saveKey), SAVE_DELAY));
    },
    [flushKey],
  );

  const isTempId = React.useCallback((id: string) => id.startsWith('temp-'), []);

  const updateTripFields = React.useCallback(
    (patch: TripUpdate) => {
      setTrip((t) => ({ ...t, ...patch }));
      queuePersist(`trip:${tripId}`, patch as Record<string, unknown>, (p) =>
        updateTrip(supabase, tripId, p as TripUpdate),
      );
    },
    [setTrip, queuePersist, supabase, tripId],
  );

  const updateDayFields = React.useCallback(
    (dayId: string, patch: DayUpdate) => {
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) => (d.id === dayId ? { ...d, ...patch } : d)),
      }));
      queuePersist(`day:${dayId}`, patch as Record<string, unknown>, (p) =>
        updateDay(supabase, dayId, p as DayUpdate),
      );
    },
    [setTrip, queuePersist, supabase],
  );

  const updateStopFields = React.useCallback(
    (stopId: string, patch: StopUpdate) => {
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) => ({
          ...d,
          stops: d.stops.map((s) => (s.id === stopId ? { ...s, ...patch } : s)),
        })),
      }));
      if (isTempId(stopId)) return; // la riga ottimistica non è ancora su DB
      queuePersist(`stop:${stopId}`, patch as Record<string, unknown>, (p) =>
        updateStop(supabase, stopId, p as StopUpdate),
      );
    },
    [setTrip, queuePersist, supabase, isTempId],
  );

  const addNewDay = React.useCallback(() => {
    const ordine = trip.days.length;
    track(
      (async () => {
        const day = await apiAddDay(supabase, tripId, ordine, null);
        setTrip((t) => ({ ...t, days: [...t.days, { ...day, stops: [] }] }));
      })(),
    );
  }, [trip.days.length, supabase, tripId, setTrip, track]);

  const removeDay = React.useCallback(
    (dayId: string) => {
      const snapshot = qc.getQueryData<TripWithDays>(queryKey);
      setTrip((t) => ({ ...t, days: t.days.filter((d) => d.id !== dayId) }));
      track(
        apiDeleteDay(supabase, dayId).catch((e) => {
          if (snapshot) qc.setQueryData(queryKey, snapshot);
          throw e;
        }),
      );
    },
    [qc, queryKey, setTrip, supabase, track],
  );

  const addNewStop = React.useCallback(
    async (dayId: string) => {
      const day = trip.days.find((d) => d.id === dayId);
      if (!day) return;
      const ordine = day.stops.length;
      const tempId = `temp-${newId()}`;
      const now = new Date().toISOString();
      const optimistic: Stop = {
        id: tempId,
        day_id: dayId,
        user_id: trip.user_id,
        ordine,
        luogo_di_interesse: null,
        attivita: null,
        ora: null,
        durata_minuti: null,
        costo: null,
        indirizzo: null,
        lat: null,
        lng: null,
        distanza_dal_precedente_km: null,
        durata_tragitto_min: null,
        categoria: 'other',
        note: null,
        created_at: now,
        updated_at: now,
      };
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) =>
          d.id === dayId ? { ...d, stops: [...d.stops, optimistic] } : d,
        ),
      }));
      track(
        (async () => {
          try {
            const real = await apiAddStop(supabase, dayId, ordine, {});
            setTrip((t) => ({
              ...t,
              days: t.days.map((d) =>
                d.id === dayId
                  ? { ...d, stops: d.stops.map((s) => (s.id === tempId ? real : s)) }
                  : d,
              ),
            }));
          } catch (e) {
            setTrip((t) => ({
              ...t,
              days: t.days.map((d) =>
                d.id === dayId ? { ...d, stops: d.stops.filter((s) => s.id !== tempId) } : d,
              ),
            }));
            throw e;
          }
        })(),
      );
    },
    [trip.days, trip.user_id, supabase, setTrip, track],
  );

  const removeStop = React.useCallback(
    (stopId: string) => {
      const snapshot = qc.getQueryData<TripWithDays>(queryKey);
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.id !== stopId) })),
      }));
      if (isTempId(stopId)) return;
      track(
        apiDeleteStop(supabase, stopId).catch((e) => {
          if (snapshot) qc.setQueryData(queryKey, snapshot);
          throw e;
        }),
      );
    },
    [qc, queryKey, setTrip, supabase, track, isTempId],
  );

  const restoreStop = React.useCallback(
    (snapshot: Stop) => {
      const dayId = snapshot.day_id;
      const tempId = `temp-${newId()}`;
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) =>
          d.id === dayId ? { ...d, stops: [...d.stops, { ...snapshot, id: tempId }] } : d,
        ),
      }));
      track(
        (async () => {
          const ordine = snapshot.ordine;
          const real = await apiAddStop(supabase, dayId, ordine, pickStopFields(snapshot));
          setTrip((t) => ({
            ...t,
            days: t.days.map((d) =>
              d.id === dayId
                ? { ...d, stops: d.stops.map((s) => (s.id === tempId ? real : s)) }
                : d,
            ),
          }));
        })(),
      );
    },
    [setTrip, supabase, track],
  );

  const recomputeRoutingForStop = React.useCallback(
    (stopId: string) => {
      const key = `route:${stopId}`;
      const prev = routingTimers.current.get(key);
      if (prev) clearTimeout(prev);
      routingTimers.current.set(
        key,
        setTimeout(() => {
          routingTimers.current.delete(key);
          track(
            (async () => {
              const current = qc.getQueryData<TripWithDays>(queryKey);
              if (!current) return;

              let day: DayWithStops | undefined;
              let idx = -1;
              for (const d of current.days) {
                const i = d.stops.findIndex((s) => s.id === stopId);
                if (i >= 0) {
                  day = d;
                  idx = i;
                  break;
                }
              }
              const stop = day?.stops[idx];
              if (!day || !stop) return;

              // segmento: precedente -> tappa
              if (idx > 0) {
                const before = day.stops[idx - 1];
                if (before && before.lat != null && before.lng != null && stop.lat != null && stop.lng != null) {
                  const r = await routeBetween(
                    { lat: before.lat, lng: before.lng },
                    { lat: stop.lat, lng: stop.lng },
                  );
                  updateStopFields(stop.id, {
                    distanza_dal_precedente_km: r.distanceKm,
                    durata_tragitto_min: r.durationMin,
                  });
                } else {
                  updateStopFields(stop.id, {
                    distanza_dal_precedente_km: null,
                    durata_tragitto_min: null,
                  });
                }
              }

              // segmento: tappa -> successiva
              const after = day.stops[idx + 1];
              if (after) {
                if (stop.lat != null && stop.lng != null && after.lat != null && after.lng != null) {
                  const r = await routeBetween(
                    { lat: stop.lat, lng: stop.lng },
                    { lat: after.lat, lng: after.lng },
                  );
                  updateStopFields(after.id, {
                    distanza_dal_precedente_km: r.distanceKm,
                    durata_tragitto_min: r.durationMin,
                  });
                } else {
                  updateStopFields(after.id, {
                    distanza_dal_precedente_km: null,
                    durata_tragitto_min: null,
                  });
                }
              }
            })(),
          );
        }, 500),
      );
    },
    [qc, queryKey, track, updateStopFields],
  );

  const mutateDays = React.useCallback(
    (producer: (days: DayWithStops[]) => DayWithStops[]) => {
      setTrip((t) => ({ ...t, days: producer(t.days) }));
    },
    [setTrip],
  );

  const commitReorder = React.useCallback(
    (affectedDayIds: string[]) => {
      const affected = new Set(affectedDayIds);

      // 1) rinumera l'ordine e ricalcola la distanza dal precedente (Haversine).
      setTrip((t) => ({
        ...t,
        days: t.days.map((day) => {
          if (!affected.has(day.id)) return day;
          return {
            ...day,
            stops: day.stops.map((s, i) => {
              let dist: number | null = null;
              if (i > 0) {
                const prev = day.stops[i - 1];
                if (prev && prev.lat != null && prev.lng != null && s.lat != null && s.lng != null) {
                  dist = roundTo(haversineKm(prev.lat, prev.lng, s.lat, s.lng), 2);
                }
              }
              return {
                ...s,
                ordine: i,
                distanza_dal_precedente_km: dist,
                // La durata del tragitto dipende dal segmento: si azzera al
                // riordino (verrà ricalcolata via OSRM al prossimo geocoding),
                // così non resta accoppiata a una distanza diversa.
                durata_tragitto_min: null,
              };
            }),
          };
        }),
      }));

      // 2) persiste posizione + distanza per le tappe già su DB.
      const updated = qc.getQueryData<TripWithDays>(queryKey);
      if (!updated) return;
      const ops: Promise<unknown>[] = [];
      for (const day of updated.days) {
        if (!affected.has(day.id)) continue;
        day.stops.forEach((s, i) => {
          if (isTempId(s.id)) return;
          ops.push(
            updateStop(supabase, s.id, {
              day_id: day.id,
              ordine: i,
              distanza_dal_precedente_km: s.distanza_dal_precedente_km,
              durata_tragitto_min: s.durata_tragitto_min,
            }),
          );
        });
      }
      if (ops.length > 0) track(Promise.all(ops));
    },
    [setTrip, qc, queryKey, supabase, track, isTempId],
  );

  return {
    trip,
    updateTripFields,
    updateDayFields,
    updateStopFields,
    addNewDay,
    removeDay,
    addNewStop,
    removeStop,
    restoreStop,
    recomputeRoutingForStop,
    mutateDays,
    commitReorder,
    isTempId,
  };
}
