'use client';

import * as React from 'react';
import { ChevronDown, AlertCircle } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { DatePicker } from '@/components/ui/date-picker';
import { Select } from '@/components/ui/select';
import { CURRENCIES } from '@/lib/currencies';
import type { CreateTripInput } from '@/lib/api/trips';
import { cn } from '@/lib/utils';

interface CreateTripDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (input: CreateTripInput) => void;
  loading?: boolean;
}

export function CreateTripDialog({ open, onOpenChange, onCreate, loading }: CreateTripDialogProps) {
  const [nome, setNome] = React.useState('');
  const [destinazione, setDestinazione] = React.useState('');
  const [start, setStart] = React.useState('');
  const [end, setEnd] = React.useState('');
  const [note, setNote] = React.useState('');
  const [valuta, setValuta] = React.useState('EUR');
  const [showMore, setShowMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setNome('');
      setDestinazione('');
      setStart('');
      setEnd('');
      setNote('');
      setValuta('EUR');
      setShowMore(false);
      setError(null);
    }
  }, [open]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) {
      setError('Dai un nome al viaggio.');
      return;
    }
    if (start && end && end < start) {
      setError('La data di fine deve essere uguale o successiva a quella di inizio.');
      return;
    }
    setError(null);
    onCreate({
      nome,
      destinazione,
      data_inizio: start || null,
      data_fine: end || null,
      note: note || null,
      valuta,
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Nuovo viaggio"
      description="Dai un nome al viaggio: i giorni verranno creati in automatico dalle date."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>
            Annulla
          </Button>
          <Button type="submit" form="create-trip-form" disabled={loading}>
            {loading && <Spinner />}
            Crea viaggio
          </Button>
        </>
      }
    >
      <form id="create-trip-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="trip-nome">Nome del viaggio</Label>
          <Input
            id="trip-nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Es. Estate in Giappone"
            maxLength={200}
            required
            data-autofocus
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="trip-dest">Destinazione</Label>
          <Input
            id="trip-dest"
            value={destinazione}
            onChange={(e) => setDestinazione(e.target.value)}
            placeholder="Es. Tokyo, Kyoto, Osaka"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Partenza</Label>
            <DatePicker
              value={start}
              onChange={setStart}
              placeholder="Data partenza"
              ariaLabel="Data di partenza"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Ritorno</Label>
            <DatePicker
              value={end}
              onChange={setEnd}
              min={start || undefined}
              placeholder="Data ritorno"
              ariaLabel="Data di ritorno"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="trip-valuta">Valuta</Label>
          <Select
            id="trip-valuta"
            value={valuta}
            onChange={(e) => setValuta(e.target.value)}
            aria-label="Valuta"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code} — {c.label}
              </option>
            ))}
          </Select>
        </div>

        <button
          type="button"
          onClick={() => setShowMore((s) => !s)}
          className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronDown className={cn('size-4 transition-transform', showMore && 'rotate-180')} />
          {showMore ? 'Nascondi dettagli' : 'Mostra altri dettagli'}
        </button>

        {showMore && (
          <div className="space-y-1.5 animate-slide-down">
            <Label htmlFor="trip-note">Note</Label>
            <Textarea
              id="trip-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Idee, promemoria, link utili…"
              rows={3}
            />
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Dialog>
  );
}
