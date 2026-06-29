'use client';

import * as React from 'react';
import { FileText, FileSpreadsheet } from 'lucide-react';
import type { TripWithDays } from '@/types/database.types';
import { Dialog } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

export function ExportDialog({
  open,
  onOpenChange,
  trip,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trip: TripWithDays;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = React.useState<null | 'pdf' | 'xlsx'>(null);

  async function run(fmt: 'pdf' | 'xlsx') {
    setBusy(fmt);
    try {
      if (fmt === 'pdf') {
        const mod = await import('./trip-pdf');
        await mod.downloadTripPdf(trip);
      } else {
        const mod = await import('@/lib/export/trip-excel');
        await mod.downloadTripExcel(trip);
      }
      onOpenChange(false);
    } catch {
      toast({ variant: 'error', title: `Export ${fmt === 'pdf' ? 'PDF' : 'Excel'} non riuscito` });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Scarica itinerario"
      description="Scegli il formato del download."
      className="max-w-md"
    >
      <div className="grid grid-cols-2 gap-3">
        <ExportOption
          busy={busy === 'pdf'}
          disabled={busy !== null}
          onClick={() => run('pdf')}
          icon={<FileText className="size-7" />}
          label="PDF"
          hint="Stampabile, pulito"
        />
        <ExportOption
          busy={busy === 'xlsx'}
          disabled={busy !== null}
          onClick={() => run('xlsx')}
          icon={<FileSpreadsheet className="size-7" />}
          label="Excel"
          hint="Modificabile, ri-importabile"
        />
      </div>
    </Dialog>
  );
}

function ExportOption({
  busy,
  disabled,
  onClick,
  icon,
  label,
  hint,
}: {
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-2 rounded-xl border border-border p-5 text-center transition-colors hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50"
    >
      <span className="text-primary">{busy ? <Spinner className="size-7" /> : icon}</span>
      <span className="font-display text-base font-semibold">{label}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </button>
  );
}
