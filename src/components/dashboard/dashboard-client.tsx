'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Compass, FileSpreadsheet, ChevronDown } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  fetchTripCards,
  createTrip,
  updateTrip,
  uploadTripCover,
  duplicateTrip,
  deleteTrip,
  setTripArchived,
  type TripCard as TripCardModel,
  type CreateTripInput,
} from '@/lib/api/trips';
import { TripCard } from './trip-card';
import { CreateTripDialog } from './create-trip-dialog';
import { ImportTripDialog } from './import-trip-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { pluralize } from '@/lib/format';

const TRIPS_KEY = ['trips'] as const;

export function DashboardClient({ initialTrips }: { initialTrips: TripCardModel[] }) {
  const supabase = React.useMemo(() => createClient(), []);
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  const { data: trips = [] } = useQuery({
    queryKey: TRIPS_KEY,
    queryFn: () => fetchTripCards(supabase),
    initialData: initialTrips,
  });

  const [createOpen, setCreateOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<TripCardModel | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [renameTarget, setRenameTarget] = React.useState<TripCardModel | null>(null);
  const [renameValue, setRenameValue] = React.useState('');
  const coverInputRef = React.useRef<HTMLInputElement>(null);
  const coverTargetRef = React.useRef<TripCardModel | null>(null);

  const active = trips.filter((t) => !t.is_archived);
  const archived = trips.filter((t) => t.is_archived);

  const patchCache = React.useCallback(
    (updater: (prev: TripCardModel[]) => TripCardModel[]) => {
      queryClient.setQueryData<TripCardModel[]>(TRIPS_KEY, (prev) => updater(prev ?? []));
    },
    [queryClient],
  );

  async function handleCreate(input: CreateTripInput) {
    setCreating(true);
    try {
      const trip = await createTrip(supabase, input);
      // Marca la lista come stale: tornando in dashboard entro lo staleTime
      // il viaggio appena creato deve esserci (la cache ignora initialData).
      void queryClient.invalidateQueries({ queryKey: TRIPS_KEY });
      setCreateOpen(false);
      toast({ variant: 'success', title: 'Viaggio creato', description: trip.nome });
      router.push(`/trips/${trip.id}`);
    } catch {
      toast({ variant: 'error', title: 'Creazione non riuscita', description: 'Riprova tra poco.' });
    } finally {
      setCreating(false);
    }
  }

  async function handleDuplicate(trip: TripCardModel) {
    try {
      const newId = await duplicateTrip(supabase, trip.id);
      await queryClient.invalidateQueries({ queryKey: TRIPS_KEY });
      toast({
        variant: 'success',
        title: 'Viaggio duplicato',
        action: { label: 'Apri la copia', onClick: () => router.push(`/trips/${newId}`) },
      });
    } catch {
      toast({ variant: 'error', title: 'Duplicazione non riuscita' });
    }
  }

  async function handleArchive(trip: TripCardModel, archive: boolean) {
    patchCache((prev) => prev.map((t) => (t.id === trip.id ? { ...t, is_archived: archive } : t)));
    try {
      await setTripArchived(supabase, trip.id, archive);
      if (archive) {
        toast({
          title: 'Viaggio archiviato',
          action: { label: 'Annulla', onClick: () => handleArchive(trip, false) },
        });
      }
    } catch {
      patchCache((prev) =>
        prev.map((t) => (t.id === trip.id ? { ...t, is_archived: !archive } : t)),
      );
      toast({ variant: 'error', title: 'Operazione non riuscita' });
    }
  }

  function handleRename(trip: TripCardModel) {
    setRenameTarget(trip);
    setRenameValue(trip.nome);
  }

  async function confirmRename() {
    if (!renameTarget) return;
    const target = renameTarget;
    const nome = renameValue.trim();
    if (!nome) return;
    patchCache((prev) => prev.map((t) => (t.id === target.id ? { ...t, nome } : t)));
    setRenameTarget(null);
    try {
      await updateTrip(supabase, target.id, { nome });
    } catch {
      toast({ variant: 'error', title: 'Rinomina non riuscita' });
      queryClient.invalidateQueries({ queryKey: TRIPS_KEY });
    }
  }

  function handleChangeCover(trip: TripCardModel) {
    coverTargetRef.current = trip;
    coverInputRef.current?.click();
  }

  async function handleCoverFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const target = coverTargetRef.current;
    e.target.value = '';
    coverTargetRef.current = null;
    if (!file || !target) return;
    try {
      const url = await uploadTripCover(supabase, {
        file,
        userId: target.user_id,
        tripId: target.id,
      });
      patchCache((prev) =>
        prev.map((t) => (t.id === target.id ? { ...t, immagine_copertina: url } : t)),
      );
      toast({ variant: 'success', title: 'Copertina aggiornata' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Caricamento non riuscito',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      await deleteTrip(supabase, target.id);
      patchCache((prev) => prev.filter((t) => t.id !== target.id));
      setDeleteTarget(null);
      toast({ variant: 'success', title: 'Viaggio eliminato' });
    } catch {
      toast({ variant: 'error', title: 'Eliminazione non riuscita' });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="container py-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">I tuoi viaggi</h1>
          <p className="mt-1 text-muted-foreground">
            {active.length} {pluralize(active.length, 'viaggio attivo', 'viaggi attivi')}
            {archived.length > 0 && ` · ${archived.length} in archivio`}
          </p>
        </div>
        <Dropdown
          align="end"
          trigger={
            <Button>
              <Plus />
              Nuovo viaggio
              <ChevronDown className="size-4" />
            </Button>
          }
        >
          <DropdownItem icon={<Plus />} onSelect={() => setCreateOpen(true)}>
            Crea da zero
          </DropdownItem>
          <DropdownItem icon={<FileSpreadsheet />} onSelect={() => setImportOpen(true)}>
            Importa da Excel
          </DropdownItem>
        </Dropdown>
      </header>

      {trips.length === 0 ? (
        <EmptyState onCreate={() => setCreateOpen(true)} />
      ) : (
        <div className="space-y-10">
          {active.length > 0 && (
            <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {active.map((trip) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  onRename={handleRename}
                  onChangeCover={handleChangeCover}
                  onDuplicate={handleDuplicate}
                  onArchive={handleArchive}
                  onDelete={setDeleteTarget}
                />
              ))}
            </section>
          )}

          {archived.length > 0 && (
            <section>
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Archivio
              </h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {archived.map((trip) => (
                  <div key={trip.id} className="opacity-75 transition-opacity hover:opacity-100">
                    <TripCard
                      trip={trip}
                      onRename={handleRename}
                      onChangeCover={handleChangeCover}
                      onDuplicate={handleDuplicate}
                      onArchive={handleArchive}
                      onDelete={setDeleteTarget}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <CreateTripDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={handleCreate}
        loading={creating}
      />
      <ImportTripDialog open={importOpen} onOpenChange={setImportOpen} />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="hidden"
        onChange={handleCoverFile}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminare questo viaggio?"
        description={`"${deleteTarget?.nome ?? ''}" e tutti i suoi giorni, tappe e allegati verranno eliminati definitivamente. L'azione non è reversibile.`}
        confirmLabel="Elimina definitivamente"
        loading={deleting}
        onConfirm={confirmDelete}
      />

      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(o) => !o && setRenameTarget(null)}
        title="Rinomina viaggio"
        className="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRenameTarget(null)}>
              Annulla
            </Button>
            <Button onClick={confirmRename}>Salva</Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            confirmRename();
          }}
          className="space-y-1.5"
        >
          <Label htmlFor="rename-input">Nome del viaggio</Label>
          <Input
            id="rename-input"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            maxLength={200}
            data-autofocus
          />
        </form>
      </Dialog>
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="surface-paper flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-20 text-center">
      <div className="mb-5 grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Compass className="size-8" />
      </div>
      <h2 className="font-display text-2xl font-semibold">Nessun viaggio ancora</h2>
      <p className="mt-2 max-w-sm text-muted-foreground">
        Crea il tuo primo itinerario: aggiungi i giorni, le tappe e lascia che Voyago
        pensi a mappa, distanze e budget.
      </p>
      <Button onClick={onCreate} size="lg" className="mt-6">
        <Plus />
        Crea il primo viaggio
      </Button>
    </div>
  );
}
