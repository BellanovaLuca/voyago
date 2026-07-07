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
  /**
   * Dopo un riordino: rinumera, riallinea le distanze e persiste le tappe
   * cambiate. `baselineDays` è l'arrangiamento precedente alla modifica (es.
   * lo snapshot preso all'inizio del drag): serve a capire quali segmenti
   * sono cambiati davvero, così quelli intatti conservano i dati OSRM.
   */
  commitReorder: (affectedDayIds: string[], baselineDays?: DayWithStops[]) => void;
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

  /** Invia subito tutti i salvataggi in attesa di debounce. */
  const flushAllPending = React.useCallback(() => {
    pending.current.forEach((entry, saveKey) => {
      const t = timers.current.get(saveKey);
      if (t) {
        clearTimeout(t);
        timers.current.delete(saveKey);
      }
      void entry.persist(entry.patch);
    });
    pending.current.clear();
  }, []);

  /** Scarta un salvataggio in attesa (es. l'entità è stata eliminata). */
  const cancelPending = React.useCallback((saveKey: string) => {
    pending.current.delete(saveKey);
    const t = timers.current.get(saveKey);
    if (t) {
      clearTimeout(t);
      timers.current.delete(saveKey);
    }
  }, []);

  React.useEffect(() => {
    const routeTimers = routingTimers.current;
    return () => {
      // Flush dei salvataggi ancora in sospeso prima dello smontaggio, così
      // l'ultima modifica non va persa su una navigazione rapida.
      flushAllPending();
      routeTimers.forEach((t) => clearTimeout(t));
    };
  }, [flushAllPending]);

  // Il cleanup React non gira su chiusura tab/refresh: flush anche quando la
  // pagina viene nascosta o scaricata, per non perdere la finestra di debounce.
  React.useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushAllPending();
    };
    window.addEventListener('pagehide', flushAllPending);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushAllPending);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [flushAllPending]);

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

  /**
   * Rinumera le tappe dei giorni indicati e riallinea le distanze rispetto a
   * `baselineDays` (l'arrangiamento prima della modifica): i segmenti il cui
   * predecessore non è cambiato conservano distanza/durata esistenti (spesso
   * OSRM), gli altri ripiegano su Haversine con durata azzerata (ricalcolata
   * al prossimo geocoding). Persiste solo le righe effettivamente cambiate.
   */
  const renumberAndPersist = React.useCallback(
    (affectedDayIds: string[], baselineDays?: DayWithStops[]) => {
      const affected = new Set(affectedDayIds);
      const baseline = baselineDays ?? qc.getQueryData<TripWithDays>(queryKey)?.days ?? [];

      const prevNeighbor = new Map<string, string | null>();
      const prevPosition = new Map<string, { day_id: string; ordine: number }>();
      for (const day of baseline) {
        day.stops.forEach((s, i) => {
          prevNeighbor.set(s.id, day.stops[i - 1]?.id ?? null);
          prevPosition.set(s.id, { day_id: day.id, ordine: s.ordine });
        });
      }

      setTrip((t) => ({
        ...t,
        days: t.days.map((day) => {
          if (!affected.has(day.id)) return day;
          return {
            ...day,
            stops: day.stops.map((s, i) => {
              const neighbor = day.stops[i - 1]?.id ?? null;
              const segmentIntact =
                prevNeighbor.has(s.id) && neighbor === prevNeighbor.get(s.id);
              if (segmentIntact && s.day_id === day.id) {
                return s.ordine === i ? s : { ...s, ordine: i };
              }
              const prev = i > 0 ? day.stops[i - 1] : undefined;
              let dist: number | null = null;
              if (prev && prev.lat != null && prev.lng != null && s.lat != null && s.lng != null) {
                dist = roundTo(haversineKm(prev.lat, prev.lng, s.lat, s.lng), 2);
              }
              return {
                ...s,
                ordine: i,
                day_id: day.id,
                distanza_dal_precedente_km: dist,
                // La durata dipende dal segmento: si azzera quando cambia il
                // predecessore (tornerà via OSRM al prossimo geocoding).
                durata_tragitto_min: null,
              };
            }),
          };
        }),
      }));

      const updated = qc.getQueryData<TripWithDays>(queryKey);
      if (!updated) return;
      const ops: Promise<unknown>[] = [];
      for (const day of updated.days) {
        if (!affected.has(day.id)) continue;
        day.stops.forEach((s, i) => {
          if (isTempId(s.id)) return;
          const before = prevPosition.get(s.id);
          const moved = !before || before.day_id !== day.id || before.ordine !== s.ordine;
          const neighborChanged =
            !prevNeighbor.has(s.id) ||
            (day.stops[i - 1]?.id ?? null) !== prevNeighbor.get(s.id);
          if (!moved && !neighborChanged) return;
          ops.push(
            updateStop(supabase, s.id, {
              day_id: day.id,
              ordine: s.ordine,
              distanza_dal_precedente_km: s.distanza_dal_precedente_km,
              durata_tragitto_min: s.durata_tragitto_min,
            }),
          );
        });
      }
      if (ops.length > 0) track(Promise.all(ops));
    },
    [qc, queryKey, setTrip, supabase, track, isTempId],
  );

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
    // max+1 (non length): resta corretto anche con buchi di ordine transitori.
    const current = qc.getQueryData<TripWithDays>(queryKey);
    const ordine = (current ?? trip).days.reduce((max, d) => Math.max(max, d.ordine), -1) + 1;
    track(
      (async () => {
        const day = await apiAddDay(supabase, tripId, ordine, null);
        setTrip((t) => ({ ...t, days: [...t.days, { ...day, stops: [] }] }));
      })(),
    );
  }, [qc, queryKey, trip, supabase, tripId, setTrip, track]);

  const removeDay = React.useCallback(
    (dayId: string) => {
      const snapshot = qc.getQueryData<TripWithDays>(queryKey);
      const removed = snapshot?.days.find((d) => d.id === dayId);

      // Scarta i salvataggi in attesa del giorno e delle sue tappe: la delete
      // in cascata li renderebbe update su righe inesistenti.
      cancelPending(`day:${dayId}`);
      removed?.stops.forEach((s) => cancelPending(`stop:${s.id}`));

      setTrip((t) => ({
        ...t,
        days: t.days
          .filter((d) => d.id !== dayId)
          .map((d, i) => (d.ordine === i ? d : { ...d, ordine: i })),
      }));

      // Rinumera i giorni rimasti solo dopo che la delete è andata a buon fine.
      const renumbered =
        qc
          .getQueryData<TripWithDays>(queryKey)
          ?.days.filter((d) => {
            const before = snapshot?.days.find((x) => x.id === d.id);
            return before !== undefined && before.ordine !== d.ordine;
          }) ?? [];

      track(
        apiDeleteDay(supabase, dayId)
          .then(() =>
            Promise.all(renumbered.map((d) => updateDay(supabase, d.id, { ordine: d.ordine }))),
          )
          .catch((e) => {
            if (snapshot) qc.setQueryData(queryKey, snapshot);
            void qc.invalidateQueries({ queryKey });
            throw e;
          }),
      );
    },
    [qc, queryKey, setTrip, supabase, track, cancelPending],
  );

  /**
   * Rimuove una riga ottimistica da qualunque giorno (potrebbe essere stata
   * trascinata) e riallinea ordine/distanze del giorno che la ospitava.
   */
  const dropTempStop = React.useCallback(
    (tempId: string) => {
      const before = qc.getQueryData<TripWithDays>(queryKey);
      const day = before?.days.find((d) => d.stops.some((s) => s.id === tempId));
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.id !== tempId) })),
      }));
      if (day) renumberAndPersist([day.id], before?.days);
    },
    [qc, queryKey, setTrip, renumberAndPersist],
  );

  /**
   * Sostituisce la riga ottimistica con quella reale appena inserita, senza
   * perdere ciò che è successo mentre l'insert era in volo:
   * - edit sui campi (diff vs `baseline`) → mantenuti in cache e persistiti;
   * - tappa trascinata in un altro giorno/posizione → posizione persistita;
   * - tappa eliminata → la riga reale viene cancellata dal DB.
   */
  const resolveTempStop = React.useCallback(
    (tempId: string, real: Stop, baseline: Stop) => {
      const current = qc.getQueryData<TripWithDays>(queryKey);
      let foundDay: DayWithStops | undefined;
      let found: Stop | undefined;
      if (current) {
        for (const d of current.days) {
          const hit = d.stops.find((s) => s.id === tempId);
          if (hit) {
            foundDay = d;
            found = hit;
            break;
          }
        }
      }
      if (!found || !foundDay) {
        track(apiDeleteStop(supabase, real.id));
        return;
      }

      const edits: Record<string, unknown> = {};
      const currentFields = pickStopFields(found) as Record<string, unknown>;
      const baseFields = pickStopFields(baseline) as Record<string, unknown>;
      for (const key of Object.keys(currentFields)) {
        if (currentFields[key] !== baseFields[key]) edits[key] = currentFields[key];
      }

      const dayId = foundDay.id;
      const merged: Stop = {
        ...real,
        ...(edits as Partial<Stop>),
        day_id: dayId,
        ordine: found.ordine,
      };
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) =>
          d.id === dayId
            ? { ...d, stops: d.stops.map((s) => (s.id === tempId ? merged : s)) }
            : d,
        ),
      }));

      if (Object.keys(edits).length > 0) {
        queuePersist(`stop:${real.id}`, edits, (p) =>
          updateStop(supabase, real.id, p as StopUpdate),
        );
      }
      if (dayId !== real.day_id || found.ordine !== real.ordine) {
        track(updateStop(supabase, real.id, { day_id: dayId, ordine: found.ordine }));
      }
    },
    [qc, queryKey, setTrip, queuePersist, supabase, track],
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
            resolveTempStop(tempId, real, optimistic);
          } catch (e) {
            dropTempStop(tempId);
            throw e;
          }
        })(),
      );
    },
    [trip.days, trip.user_id, supabase, setTrip, track, resolveTempStop, dropTempStop],
  );

  const removeStop = React.useCallback(
    (stopId: string) => {
      const snapshot = qc.getQueryData<TripWithDays>(queryKey);
      const dayOfStop = snapshot?.days.find((d) => d.stops.some((s) => s.id === stopId));

      // Un salvataggio in attesa su una tappa eliminata fallirebbe soltanto.
      cancelPending(`stop:${stopId}`);

      setTrip((t) => ({
        ...t,
        days: t.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.id !== stopId) })),
      }));
      // Rinumera e riallinea la distanza del successore (il suo predecessore
      // è cambiato) usando l'arrangiamento pre-delete come baseline.
      if (dayOfStop) renumberAndPersist([dayOfStop.id], snapshot?.days);

      if (isTempId(stopId)) return;
      track(
        apiDeleteStop(supabase, stopId).catch((e) => {
          if (snapshot) qc.setQueryData(queryKey, snapshot);
          void qc.invalidateQueries({ queryKey });
          throw e;
        }),
      );
    },
    [qc, queryKey, setTrip, supabase, track, isTempId, cancelPending, renumberAndPersist],
  );

  const restoreStop = React.useCallback(
    (snapshot: Stop) => {
      const dayId = snapshot.day_id;
      const tempId = `temp-${newId()}`;
      const baselineDays = qc.getQueryData<TripWithDays>(queryKey)?.days;
      const optimistic: Stop = { ...snapshot, id: tempId };

      // Reinserisce alla posizione originale, non in fondo al giorno.
      setTrip((t) => ({
        ...t,
        days: t.days.map((d) => {
          if (d.id !== dayId) return d;
          const index = Math.min(Math.max(snapshot.ordine, 0), d.stops.length);
          const stops = [...d.stops];
          stops.splice(index, 0, optimistic);
          return { ...d, stops };
        }),
      }));
      // Rinumera e riallinea le distanze dei vicini attorno alla tappa ripristinata.
      renumberAndPersist([dayId], baselineDays);

      const ordine =
        qc
          .getQueryData<TripWithDays>(queryKey)
          ?.days.find((d) => d.id === dayId)
          ?.stops.find((s) => s.id === tempId)?.ordine ?? snapshot.ordine;

      track(
        (async () => {
          try {
            const real = await apiAddStop(supabase, dayId, ordine, pickStopFields(snapshot));
            resolveTempStop(tempId, real, optimistic);
          } catch (e) {
            dropTempStop(tempId);
            throw e;
          }
        })(),
      );
    },
    [qc, queryKey, setTrip, supabase, track, renumberAndPersist, resolveTempStop, dropTempStop],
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
    (affectedDayIds: string[], baselineDays?: DayWithStops[]) => {
      renumberAndPersist(affectedDayIds, baselineDays);
    },
    [renumberAndPersist],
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
