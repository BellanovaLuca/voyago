'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, MapPin, CalendarRange, Plus, Settings } from 'lucide-react';
import type { TripWithDays, Stop, StopUpdate, DayWithStops } from '@/types/database.types';
import type { GeoResult } from '@/lib/geocoding';
import { SaveStatusProvider } from './save-status';
import { useItinerary } from '@/hooks/use-itinerary';
import { ViewSwitcher, type EditorView } from './view-switcher';
import { DndItinerary } from './dnd-itinerary';
import { TimelineView } from './timeline-view';
import { MapView } from './map-view';
import { TripStatsView } from './trip-stats-view';
import { ChecklistView } from './checklist-view';
import { TripSettingsDialog } from './trip-settings-dialog';
import { BudgetBar } from './budget-bar';
import { GhostInput } from './fields';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { formatDateRange } from '@/lib/format';

export function TripEditor({
  initialTrip,
  defaultGeocoding,
}: {
  initialTrip: TripWithDays;
  defaultGeocoding: boolean;
}) {
  return (
    <SaveStatusProvider>
      <EditorInner initialTrip={initialTrip} defaultGeocoding={defaultGeocoding} />
    </SaveStatusProvider>
  );
}

function EditorInner({
  initialTrip,
  defaultGeocoding,
}: {
  initialTrip: TripWithDays;
  defaultGeocoding: boolean;
}) {
  const store = useItinerary(initialTrip.id, initialTrip);
  const { trip } = store;
  const { toast } = useToast();
  const [view, setView] = React.useState<EditorView>('list');
  const [dayToDelete, setDayToDelete] = React.useState<DayWithStops | null>(null);
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  const {
    updateTripFields,
    updateStopFields,
    recomputeRoutingForStop,
    addNewDay,
    removeDay,
    removeStop,
    restoreStop,
  } = store;

  const geocodingEnabled = trip.geocoding_enabled ?? defaultGeocoding;

  const handleUpdateStop = React.useCallback(
    (stopId: string, patch: StopUpdate) => {
      updateStopFields(stopId, patch);
      if ('lat' in patch || 'lng' in patch) recomputeRoutingForStop(stopId);
    },
    [updateStopFields, recomputeRoutingForStop],
  );

  // Ricerca dal campo "Indirizzo": riempie indirizzo + coordinate; il nome del
  // luogo lo imposta solo se è ancora vuoto (per non sovrascrivere quello scelto).
  // Legge il trip da un ref: con `trip` nelle dipendenze questa callback
  // cambierebbe a ogni keystroke, vanificando la React.memo di tutte le card.
  const tripRef = React.useRef(trip);
  tripRef.current = trip;
  const handleSelectAddress = React.useCallback(
    (stopId: string, place: GeoResult) => {
      const stop = tripRef.current.days.flatMap((d) => d.stops).find((s) => s.id === stopId);
      const patch: StopUpdate = {
        indirizzo: place.displayName,
        lat: place.lat,
        lng: place.lng,
      };
      if (!stop?.luogo_di_interesse) patch.luogo_di_interesse = place.name;
      updateStopFields(stopId, patch);
      recomputeRoutingForStop(stopId);
    },
    [updateStopFields, recomputeRoutingForStop],
  );

  const handleDeleteStop = React.useCallback(
    (stop: Stop) => {
      removeStop(stop.id);
      toast({
        title: 'Tappa eliminata',
        action: { label: 'Annulla', onClick: () => restoreStop(stop) },
      });
    },
    [removeStop, restoreStop, toast],
  );

  const handleRequestDeleteDay = React.useCallback(
    (day: DayWithStops) => {
      if (day.stops.length === 0) {
        removeDay(day.id);
        toast({ title: 'Giorno eliminato' });
      } else {
        setDayToDelete(day);
      }
    },
    [removeDay, toast],
  );

  const confirmDeleteDay = React.useCallback(() => {
    if (!dayToDelete) return;
    removeDay(dayToDelete.id);
    setDayToDelete(null);
    toast({ title: 'Giorno eliminato' });
  }, [dayToDelete, removeDay, toast]);

  return (
    <>
      <div className="container pt-6">
        <Link
          href="/dashboard"
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Tutti i viaggi
        </Link>
        <div className="flex items-center gap-2">
          <GhostInput
            value={trip.nome}
            onChange={(e) => updateTripFields({ nome: e.target.value })}
            placeholder="Nome del viaggio"
            className="-ml-2 min-w-0 flex-1 font-display text-xl font-semibold sm:text-2xl"
            aria-label="Nome del viaggio"
          />
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setSettingsOpen(true)}
            aria-label="Impostazioni viaggio"
            title="Impostazioni viaggio"
          >
            <Settings />
          </Button>
        </div>
        <div className="ml-0.5 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {trip.destinazione && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" />
              {trip.destinazione}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <CalendarRange className="size-4" />
            {formatDateRange(trip.data_inizio, trip.data_fine)}
          </span>
        </div>
      </div>

      <div className="sticky top-16 z-30 mt-4 border-y border-border/70 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/65">
        <div className="container flex items-center justify-between gap-3 py-2.5">
          <ViewSwitcher value={view} onChange={setView} views={['list', 'timeline', 'map']} />
          <ViewSwitcher value={view} onChange={setView} views={['checklist', 'stats']} />
        </div>
      </div>

      <div className="container py-6">
        {view === 'list' &&
          (trip.days.length === 0 ? (
            <EmptyDays onAdd={addNewDay} />
          ) : (
            <div>
              <DndItinerary
                store={store}
                geocodingEnabled={geocodingEnabled}
                currency={trip.valuta}
                onUpdateStop={handleUpdateStop}
                onSelectAddress={handleSelectAddress}
                onDeleteDay={handleRequestDeleteDay}
                onDeleteStop={handleDeleteStop}
              />
              <div className="mt-10 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={addNewDay}
                  aria-label="Aggiungi giorno"
                  className="group grid size-12 place-items-center rounded-full border-2 border-dashed border-border text-muted-foreground transition-all hover:scale-105 hover:border-primary hover:bg-primary hover:text-primary-foreground hover:shadow-float"
                >
                  <Plus className="size-5 transition-transform duration-200 group-hover:rotate-90" />
                </button>
                <span className="text-xs font-medium text-muted-foreground">Aggiungi giorno</span>
              </div>
            </div>
          ))}

        {view === 'timeline' && <TimelineView trip={trip} />}
        {view === 'map' && <MapView trip={trip} />}
        {view === 'stats' && <TripStatsView trip={trip} />}
        {view === 'checklist' && <ChecklistView tripId={trip.id} />}
      </div>

      <BudgetBar trip={trip} />

      <TripSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        trip={trip}
        geocodingEnabled={geocodingEnabled}
        onUpdate={updateTripFields}
      />

      <ConfirmDialog
        open={Boolean(dayToDelete)}
        onOpenChange={(o) => !o && setDayToDelete(null)}
        title="Eliminare questo giorno?"
        description={`Il giorno e le sue ${dayToDelete?.stops.length ?? 0} tappe verranno eliminati.`}
        confirmLabel="Elimina giorno"
        onConfirm={confirmDeleteDay}
      />
    </>
  );
}

function EmptyDays({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Plus className="size-7" />
      </div>
      <h2 className="font-display text-xl font-semibold">Inizia a costruire l’itinerario</h2>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        Aggiungi il primo giorno e poi le tappe: luoghi, orari, costi e note.
      </p>
      <Button onClick={onAdd} className="mt-5">
        <Plus />
        Aggiungi il primo giorno
      </Button>
    </div>
  );
}

