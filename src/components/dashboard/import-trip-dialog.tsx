'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Upload, ArrowLeft, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { parseSpreadsheet, type ParsedSheet } from '@/lib/import/spreadsheet';
import {
  importTrip,
  previewImport,
  guessMapping,
  type ImportFieldMapping,
} from '@/lib/import/import-trip';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { CURRENCIES } from '@/lib/currencies';
import { useToast } from '@/components/ui/toast';

const FIELDS: { key: keyof ImportFieldMapping; label: string; required?: boolean }[] = [
  { key: 'luogo_di_interesse', label: 'Luogo / Tappa', required: true },
  { key: 'attivita', label: 'Attività' },
  { key: 'ora', label: 'Ora' },
  { key: 'durata_minuti', label: 'Durata (min)' },
  { key: 'costo', label: 'Costo' },
  { key: 'indirizzo', label: 'Indirizzo' },
  { key: 'categoria', label: 'Categoria' },
  { key: 'note', label: 'Note' },
];

export function ImportTripDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const supabase = React.useMemo(() => createClient(), []);
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [step, setStep] = React.useState<'upload' | 'map'>('upload');
  const [parsing, setParsing] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sheet, setSheet] = React.useState<ParsedSheet | null>(null);
  const [nome, setNome] = React.useState('');
  const [valuta, setValuta] = React.useState('EUR');
  const [dayColumn, setDayColumn] = React.useState('');
  const [mapping, setMapping] = React.useState<ImportFieldMapping>({});
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setStep('upload');
    setParsing(false);
    setImporting(false);
    setError(null);
    setSheet(null);
    setNome('');
    setValuta('EUR');
    setDayColumn('');
    setMapping({});
  }, [open]);

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    setParsing(true);
    setError(null);
    try {
      const parsed = await parseSpreadsheet(file);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setError('Il file sembra vuoto o senza intestazioni nella prima riga.');
        return;
      }
      const guess = guessMapping(parsed.headers);
      setSheet(parsed);
      setMapping(guess.mapping);
      setDayColumn(guess.dayColumn);
      setNome(file.name.replace(/\.[^.]+$/, ''));
      setStep('map');
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : 'Impossibile leggere il file. Dev’essere un .xlsx, .xls o .csv valido.',
      );
    } finally {
      setParsing(false);
    }
  }

  const preview = React.useMemo(
    () => (sheet ? previewImport({ nome, valuta, dayColumn, mapping, rows: sheet.rows }) : null),
    [sheet, nome, valuta, dayColumn, mapping],
  );
  const canImport = sheet != null && Boolean(mapping.luogo_di_interesse);

  async function handleImport() {
    if (!sheet) return;
    setImporting(true);
    try {
      const tripId = await importTrip(supabase, { nome, valuta, dayColumn, mapping, rows: sheet.rows });
      await qc.invalidateQueries({ queryKey: ['trips'] });
      toast({
        variant: 'success',
        title: 'Viaggio importato',
        description: `${preview?.dayCount ?? 0} giorni · ${preview?.stopCount ?? 0} tappe`,
      });
      onOpenChange(false);
      router.push(`/trips/${tripId}`);
    } catch (e) {
      toast({
        variant: 'error',
        title: 'Import non riuscito',
        description: e instanceof Error ? e.message : 'Hai eseguito la migration 0005?',
      });
      setImporting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Importa da Excel"
      description={
        step === 'upload'
          ? 'Carica un file .xlsx, .xls o .csv (intestazioni nella prima riga).'
          : 'Abbina le colonne del file ai campi del viaggio.'
      }
      className="max-w-lg"
      footer={
        step === 'map' ? (
          <>
            <Button variant="ghost" onClick={() => setStep('upload')} disabled={importing}>
              <ArrowLeft className="size-4" />
              Indietro
            </Button>
            <Button onClick={handleImport} disabled={!canImport || importing}>
              {importing && <Spinner />}
              Importa{preview ? ` ${preview.stopCount} tappe` : ''}
            </Button>
          </>
        ) : undefined
      }
    >
      {step === 'upload' ? (
        <div>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Azzera il value: riselezionare lo stesso file (es. corretto in
              // Excel dopo un errore) deve riscatenare onChange.
              e.target.value = '';
              handleFile(file);
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={parsing}
            className="flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border py-12 transition-colors hover:border-primary/50 hover:bg-primary/5 disabled:opacity-60"
          >
            {parsing ? (
              <Spinner className="size-7" />
            ) : (
              <Upload className="size-7 text-muted-foreground" />
            )}
            <span className="text-sm font-medium">
              {parsing ? 'Lettura del file…' : 'Clicca per scegliere un file'}
            </span>
            <span className="max-w-xs text-center text-xs text-muted-foreground">
              .xlsx · .xls · .csv — la prima riga deve contenere le intestazioni delle colonne
            </span>
          </button>
          {error && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" /> {error}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="imp-nome">Nome viaggio</Label>
              <Input id="imp-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="imp-val">Valuta</Label>
              <Select id="imp-val" value={valuta} onChange={(e) => setValuta(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} {c.code}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="imp-day">Raggruppa i giorni per</Label>
            <Select id="imp-day" value={dayColumn} onChange={(e) => setDayColumn(e.target.value)}>
              <option value="">— Un solo giorno</option>
              {sheet!.headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Mappatura campi
            </p>
            <div className="grid gap-2">
              {FIELDS.map((f) => (
                <div key={f.key} className="grid grid-cols-[1fr_1.3fr] items-center gap-2">
                  <Label className="text-sm">
                    {f.label}
                    {f.required && <span className="text-destructive"> *</span>}
                  </Label>
                  <Select
                    value={mapping[f.key] ?? ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                    aria-label={f.label}
                  >
                    <option value="">— nessuna</option>
                    {sheet!.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>
          </div>

          {preview && (
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              Anteprima: <span className="font-medium tabular">{preview.dayCount}</span> giorni ·{' '}
              <span className="font-medium tabular">{preview.stopCount}</span> tappe
              {!mapping.luogo_di_interesse && (
                <span className="mt-1 block text-destructive">
                  Mappa il campo “Luogo / Tappa” per poter importare.
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
