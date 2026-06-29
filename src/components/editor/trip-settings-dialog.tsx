'use client';

import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/date-picker';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { CURRENCIES } from '@/lib/currencies';
import type { TripWithDays, TripUpdate } from '@/types/database.types';

export function TripSettingsDialog({
  open,
  onOpenChange,
  trip,
  geocodingEnabled,
  onUpdate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trip: TripWithDays;
  geocodingEnabled: boolean;
  onUpdate: (patch: TripUpdate) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Impostazioni viaggio"
      description="Dettagli e valuta dell'itinerario. Le modifiche si salvano da sole."
      className="max-w-md"
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="set-nome">Nome</Label>
          <Input
            id="set-nome"
            value={trip.nome}
            onChange={(e) => onUpdate({ nome: e.target.value })}
            maxLength={200}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="set-dest">Destinazione</Label>
          <Input
            id="set-dest"
            value={trip.destinazione ?? ''}
            onChange={(e) => onUpdate({ destinazione: e.target.value || null })}
            placeholder="Es. Tokyo, Kyoto, Osaka"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Partenza</Label>
            <DatePicker
              value={trip.data_inizio ?? ''}
              onChange={(v) => onUpdate({ data_inizio: v || null })}
              placeholder="Data"
              ariaLabel="Data di partenza"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Ritorno</Label>
            <DatePicker
              value={trip.data_fine ?? ''}
              onChange={(v) => onUpdate({ data_fine: v || null })}
              min={trip.data_inizio ?? undefined}
              placeholder="Data"
              ariaLabel="Data di ritorno"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="set-valuta">Valuta</Label>
          <Select
            id="set-valuta"
            value={trip.valuta}
            onChange={(e) => onUpdate({ valuta: e.target.value })}
            aria-label="Valuta del viaggio"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code} — {c.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/50 p-3">
          <div>
            <p className="text-sm font-medium">Geocoding automatico</p>
            <p className="text-xs text-muted-foreground">
              Cercando un luogo compila indirizzo, coordinate, distanze e tempi.
            </p>
          </div>
          <Switch
            checked={geocodingEnabled}
            onCheckedChange={(v) => onUpdate({ geocoding_enabled: v })}
            aria-label="Geocoding automatico"
          />
        </div>
      </div>
    </Dialog>
  );
}
