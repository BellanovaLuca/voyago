'use client';

import * as React from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { DayWithStops, Stop, StopUpdate } from '@/types/database.types';
import type { GeoResult } from '@/lib/geocoding';
import type { ItineraryStore } from '@/hooks/use-itinerary';
import { DaySection, StopConnector } from './day-section';
import { StopCard } from './stop-card';

interface DndItineraryProps {
  store: ItineraryStore;
  geocodingEnabled: boolean;
  currency: string;
  onUpdateStop: (stopId: string, patch: StopUpdate) => void;
  onSelectAddress: (stopId: string, place: GeoResult) => void;
  onDeleteDay: (day: DayWithStops) => void;
  onDeleteStop: (stop: Stop) => void;
}

export function DndItinerary({
  store,
  geocodingEnabled,
  currency,
  onUpdateStop,
  onSelectAddress,
  onDeleteDay,
  onDeleteStop,
}: DndItineraryProps) {
  const { trip, updateDayFields, addNewStop, mutateDays, commitReorder } = store;
  const [activeStop, setActiveStop] = React.useState<Stop | null>(null);
  const sourceContainer = React.useRef<string | null>(null);
  // Arrangiamento all'inizio del drag: baseline per il commit (quali segmenti
  // sono cambiati) e per il ripristino se il drag viene annullato con Esc.
  const dragSnapshot = React.useRef<DayWithStops[] | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findContainer = React.useCallback(
    (id: string): string | null => {
      if (trip.days.some((d) => d.id === id)) return id;
      const day = trip.days.find((d) => d.stops.some((s) => s.id === id));
      return day ? day.id : null;
    },
    [trip.days],
  );

  function handleDragStart(e: DragStartEvent) {
    const id = String(e.active.id);
    sourceContainer.current = findContainer(id);
    dragSnapshot.current = trip.days;
    for (const day of trip.days) {
      const found = day.stops.find((s) => s.id === id);
      if (found) {
        setActiveStop(found);
        return;
      }
    }
  }

  function handleDragOver(e: DragOverEvent) {
    const { active, over } = e;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    const activeContainer = findContainer(activeId);
    const overContainer = findContainer(overId);
    if (!activeContainer || !overContainer || activeContainer === overContainer) return;

    mutateDays((days) => {
      const from = days.find((d) => d.id === activeContainer);
      const to = days.find((d) => d.id === overContainer);
      if (!from || !to) return days;
      const moving = from.stops.find((s) => s.id === activeId);
      if (!moving) return days;

      let newIndex: number;
      if (overId === overContainer) {
        newIndex = to.stops.length;
      } else {
        const overIndex = to.stops.findIndex((s) => s.id === overId);
        newIndex = overIndex >= 0 ? overIndex : to.stops.length;
      }

      return days.map((d) => {
        if (d.id === activeContainer) {
          return { ...d, stops: d.stops.filter((s) => s.id !== activeId) };
        }
        if (d.id === overContainer) {
          const next = [...d.stops];
          next.splice(newIndex, 0, { ...moving, day_id: overContainer });
          return { ...d, stops: next };
        }
        return d;
      });
    });
  }

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    const src = sourceContainer.current;
    const baseline = dragSnapshot.current ?? undefined;
    sourceContainer.current = null;
    dragSnapshot.current = null;
    setActiveStop(null);

    const activeId = String(active.id);

    if (!over) {
      // Il move cross-day può essere già avvenuto in onDragOver: committa sia
      // l'origine sia il container attuale, così entrambi i giorni si salvano.
      const affected = new Set<string>();
      if (src) affected.add(src);
      const cur = findContainer(activeId);
      if (cur) affected.add(cur);
      if (affected.size > 0) commitReorder([...affected], baseline);
      return;
    }

    const overId = String(over.id);
    const currentContainer = findContainer(activeId);
    const overContainer = findContainer(overId);
    if (!currentContainer) {
      if (src) commitReorder([src], baseline);
      return;
    }

    mutateDays((days) =>
      days.map((d) => {
        if (d.id !== currentContainer) return d;
        const oldIndex = d.stops.findIndex((s) => s.id === activeId);
        const newIndex =
          overContainer === currentContainer && overId !== currentContainer
            ? d.stops.findIndex((s) => s.id === overId)
            : d.stops.length - 1;
        if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return d;
        return { ...d, stops: arrayMove(d.stops, oldIndex, newIndex) };
      }),
    );

    const affected = new Set<string>();
    if (src) affected.add(src);
    affected.add(currentContainer);
    commitReorder([...affected], baseline);
  }

  function handleDragCancel() {
    const snapshot = dragSnapshot.current;
    sourceContainer.current = null;
    dragSnapshot.current = null;
    setActiveStop(null);
    if (!snapshot) return;
    // Esc annulla il drag: onDragOver può aver già spostato la tappa tra i
    // giorni in cache, quindi si ripristina l'arrangiamento pre-drag. Si
    // riusano gli oggetti tappa correnti per non perdere modifiche asincrone
    // arrivate nel frattempo (es. sostituzione temp -> reale).
    mutateDays((days) => {
      const liveById = new Map(days.flatMap((d) => d.stops.map((s) => [s.id, s] as const)));
      return days.map((day) => {
        const snapDay = snapshot.find((sd) => sd.id === day.id);
        if (!snapDay) return day;
        const stops = snapDay.stops
          .map((snap) => liveById.get(snap.id))
          .filter((s): s is Stop => Boolean(s))
          .map((s) => (s.day_id === day.id ? s : { ...s, day_id: day.id }));
        return { ...day, stops };
      });
    });
  }

  return (
    <DndContext
      id="voyago-itinerary"
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="space-y-9">
        {trip.days.map((day, dayIndex) => (
          <DaySection
            key={day.id}
            day={day}
            index={dayIndex}
            currency={currency}
            onUpdateDay={updateDayFields}
            onDeleteDay={onDeleteDay}
            onAddStop={addNewStop}
          >
            <DayStops
              day={day}
              tripId={trip.id}
              currency={currency}
              geocodingEnabled={geocodingEnabled}
              onUpdateStop={onUpdateStop}
              onSelectAddress={onSelectAddress}
              onDeleteStop={onDeleteStop}
            />
          </DaySection>
        ))}
      </div>

      <DragOverlay>
        {activeStop ? (
          <div className="rotate-1 cursor-grabbing shadow-float">
            <StopCard stop={activeStop} index={0} onUpdate={noop} onDelete={noop} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function noop() {}

function DayStops({
  day,
  tripId,
  currency,
  geocodingEnabled,
  onUpdateStop,
  onSelectAddress,
  onDeleteStop,
}: {
  day: DayWithStops;
  tripId: string;
  currency: string;
  geocodingEnabled: boolean;
  onUpdateStop: (id: string, patch: StopUpdate) => void;
  onSelectAddress: (stopId: string, place: GeoResult) => void;
  onDeleteStop: (stop: Stop) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: day.id });
  const ids = day.stops.map((s) => s.id);

  return (
    <div ref={setNodeRef} className="min-h-[12px] space-y-1.5 rounded-xl transition-colors">
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {day.stops.map((stop, i) => (
          <React.Fragment key={stop.id}>
            {i > 0 && <StopConnector stop={stop} />}
            <SortableStop
              stop={stop}
              index={i}
              tripId={tripId}
              currency={currency}
              geocodingEnabled={geocodingEnabled}
              onUpdate={onUpdateStop}
              onSelectAddress={onSelectAddress}
              onDelete={onDeleteStop}
            />
          </React.Fragment>
        ))}
      </SortableContext>
      {day.stops.length === 0 && <EmptyDropZone isOver={isOver} />}
    </div>
  );
}

function EmptyDropZone({ isOver }: { isOver: boolean }) {
  return (
    <p
      className={[
        'rounded-xl border border-dashed px-4 py-6 text-center text-sm transition-colors',
        isOver
          ? 'border-primary/60 bg-primary/5 text-primary'
          : 'border-border text-muted-foreground',
      ].join(' ')}
    >
      Nessuna tappa ancora. Aggiungine una o trascinala qui.
    </p>
  );
}

// Memoizzato: durante una modifica inline a una tappa, le altre non si
// ri-renderizzano (i props sono stabili), così la React.memo di StopCard
// resta efficace. Durante il drag, dnd-kit ri-renderizza comunque via context.
const SortableStop = React.memo(function SortableStop({
  stop,
  index,
  tripId,
  currency,
  geocodingEnabled,
  onUpdate,
  onSelectAddress,
  onDelete,
}: {
  stop: Stop;
  index: number;
  tripId: string;
  currency: string;
  geocodingEnabled: boolean;
  onUpdate: (id: string, patch: StopUpdate) => void;
  onSelectAddress: (stopId: string, place: GeoResult) => void;
  onDelete: (stop: Stop) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.id,
  });
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  const handle = (
    <button
      type="button"
      aria-label="Trascina per riordinare"
      className="cursor-grab touch-none text-muted-foreground/40 transition-colors hover:text-muted-foreground active:cursor-grabbing"
      {...attributes}
      {...listeners}
    >
      <GripVertical className="size-4" />
    </button>
  );

  return (
    <div ref={setNodeRef} style={style}>
      <StopCard
        stop={stop}
        index={index}
        tripId={tripId}
        currency={currency}
        geocodingEnabled={geocodingEnabled}
        onUpdate={onUpdate}
        onSelectAddress={onSelectAddress}
        onDelete={onDelete}
        dragHandle={handle}
      />
    </div>
  );
});
