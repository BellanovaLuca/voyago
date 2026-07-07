'use client';

import * as React from 'react';
import {
  MoreVertical,
  Trash2,
  ChevronDown,
  MapPin,
  GripVertical,
  Route,
} from 'lucide-react';
import type { Stop, StopUpdate, StopCategory } from '@/types/database.types';
import type { GeoResult } from '@/lib/geocoding';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { CategoryPicker } from './category-picker';
import { PlaceAutocomplete } from './place-autocomplete';
import { AttachmentsSection } from './attachments-section';
import { DurationInput } from './duration-input';
import { TimeInput } from './time-input';
import { GhostInput, toClampedNumberOrNull, toTextOrNull } from './fields';
import { categoryMeta } from '@/lib/categories';
import { currencySymbol } from '@/lib/currencies';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';

interface StopCardProps {
  stop: Stop;
  index: number;
  onUpdate: (stopId: string, patch: StopUpdate) => void;
  onDelete: (stop: Stop) => void;
  geocodingEnabled?: boolean;
  onSelectAddress?: (stopId: string, place: GeoResult) => void;
  tripId?: string;
  currency?: string;
  /** Handle per il drag & drop (iniettato in Fase 6). */
  dragHandle?: React.ReactNode;
}

function StopCardBase({
  stop,
  index,
  onUpdate,
  onDelete,
  geocodingEnabled,
  onSelectAddress,
  tripId,
  currency = 'EUR',
  dragHandle,
}: StopCardProps) {
  const [showMore, setShowMore] = React.useState(false);
  const meta = categoryMeta(stop.categoria);
  const canGeocodeAddress = Boolean(geocodingEnabled && onSelectAddress);

  return (
    <div className="group/stop relative rounded-xl border border-border/70 bg-card shadow-sm transition-shadow hover:shadow-card">
      <div className="flex items-start gap-2 p-3">
        <div className="flex flex-col items-center gap-1 pt-1">
          {dragHandle ?? (
            <span className="text-muted-foreground/30">
              <GripVertical className="size-4" />
            </span>
          )}
          <span
            className="grid size-6 place-items-center rounded-full text-xs font-semibold tabular"
            style={{ color: meta.color, backgroundColor: `${meta.color}22` }}
          >
            {index + 1}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <GhostInput
              value={stop.attivita ?? ''}
              onChange={(e) => onUpdate(stop.id, { attivita: toTextOrNull(e.target.value) })}
              placeholder="Cosa fai in questa tappa?"
              className="flex-1 font-display text-base font-semibold"
              aria-label="Attività"
            />
            <TimeInput
              value={formatTime(stop.ora)}
              onChange={(v) => onUpdate(stop.id, { ora: toTextOrNull(v) })}
            />
          </div>

          <GhostInput
            value={stop.note ?? ''}
            onChange={(e) => onUpdate(stop.id, { note: toTextOrNull(e.target.value) })}
            placeholder="Note…"
            className="text-sm text-muted-foreground"
            aria-label="Note"
          />

          <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-2">
            <CategoryPicker
              value={stop.categoria}
              onChange={(c: StopCategory) => onUpdate(stop.id, { categoria: c })}
            />
            <div className="inline-flex items-center gap-1 rounded-md border border-transparent px-1.5 text-sm text-muted-foreground focus-within:border-ring focus-within:bg-card hover:border-border">
              <span className="text-xs">{currencySymbol(currency)}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={stop.costo ?? ''}
                onChange={(e) =>
                  onUpdate(stop.id, { costo: toClampedNumberOrNull(e.target.value, 0, 9_999_999_999.99) })
                }
                placeholder="0"
                className="w-16 bg-transparent tabular focus:outline-none"
                aria-label="Costo"
              />
            </div>
            <DurationInput
              value={stop.durata_minuti}
              onChange={(v) => onUpdate(stop.id, { durata_minuti: v })}
            />

            <button
              type="button"
              onClick={() => setShowMore((s) => !s)}
              className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronDown className={cn('size-3.5 transition-transform', showMore && 'rotate-180')} />
              Dettagli
            </button>
          </div>

          {showMore && (
            <div className="mt-2 space-y-2 border-t border-border/60 pt-2 animate-slide-down">
              <div className="flex items-start gap-2">
                <MapPin className="mt-1.5 size-4 shrink-0 text-muted-foreground" />
                {canGeocodeAddress ? (
                  <PlaceAutocomplete
                    value={stop.indirizzo ?? ''}
                    onChange={(v) => onUpdate(stop.id, { indirizzo: toTextOrNull(v) })}
                    onSelect={(place) => onSelectAddress?.(stop.id, place)}
                    placeholder="Cerca un indirizzo…"
                    className="text-sm"
                    ariaLabel="Indirizzo"
                  />
                ) : (
                  <GhostInput
                    value={stop.indirizzo ?? ''}
                    onChange={(e) => onUpdate(stop.id, { indirizzo: toTextOrNull(e.target.value) })}
                    placeholder="Indirizzo"
                    className="text-sm"
                    aria-label="Indirizzo"
                  />
                )}
              </div>
              <div className="flex items-center gap-2 pl-6 text-sm">
                <span className="text-xs text-muted-foreground">Coord.</span>
                <input
                  type="number"
                  step="any"
                  value={stop.lat ?? ''}
                  onChange={(e) => onUpdate(stop.id, { lat: toClampedNumberOrNull(e.target.value, -90, 90) })}
                  placeholder="lat"
                  className="w-24 rounded-md border border-transparent bg-transparent px-2 py-1 tabular hover:border-border focus:border-ring focus:bg-card focus:outline-none"
                  aria-label="Latitudine"
                />
                <input
                  type="number"
                  step="any"
                  value={stop.lng ?? ''}
                  onChange={(e) => onUpdate(stop.id, { lng: toClampedNumberOrNull(e.target.value, -180, 180) })}
                  placeholder="lng"
                  className="w-24 rounded-md border border-transparent bg-transparent px-2 py-1 tabular hover:border-border focus:border-ring focus:bg-card focus:outline-none"
                  aria-label="Longitudine"
                />
              </div>
              {index > 0 && (
                <div className="flex flex-wrap items-center gap-2 pl-6 text-sm">
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Route className="size-3.5" />
                    Dal precedente
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={stop.distanza_dal_precedente_km ?? ''}
                      onChange={(e) =>
                        onUpdate(stop.id, {
                          distanza_dal_precedente_km: toClampedNumberOrNull(e.target.value, 0, 99_999_999.99),
                        })
                      }
                      placeholder="—"
                      className="w-20 rounded-md border border-transparent bg-transparent px-2 py-1 tabular hover:border-border focus:border-ring focus:bg-card focus:outline-none"
                      aria-label="Distanza dal punto precedente in km"
                    />
                    <span className="text-xs text-muted-foreground">km</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <input
                      type="number"
                      step="5"
                      min={0}
                      value={stop.durata_tragitto_min ?? ''}
                      onChange={(e) =>
                        onUpdate(stop.id, {
                          durata_tragitto_min: toClampedNumberOrNull(e.target.value, 0, 1_000_000),
                        })
                      }
                      placeholder="—"
                      className="w-16 rounded-md border border-transparent bg-transparent px-2 py-1 tabular hover:border-border focus:border-ring focus:bg-card focus:outline-none"
                      aria-label="Tempo di percorrenza in minuti"
                    />
                    <span className="text-xs text-muted-foreground">min</span>
                  </span>
                </div>
              )}
              {tripId && !stop.id.startsWith('temp-') && (
                <AttachmentsSection stopId={stop.id} tripId={tripId} userId={stop.user_id} />
              )}
            </div>
          )}
        </div>

        <Dropdown
          trigger={
            <button
              type="button"
              aria-label="Azioni tappa"
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
            >
              <MoreVertical className="size-4" />
            </button>
          }
        >
          <DropdownItem variant="destructive" icon={<Trash2 />} onSelect={() => onDelete(stop)}>
            Elimina tappa
          </DropdownItem>
        </Dropdown>
      </div>
    </div>
  );
}

export const StopCard = React.memo(StopCardBase);
