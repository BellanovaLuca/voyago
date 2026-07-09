'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Check, ListChecks, MoreVertical } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  fetchChecklists,
  createChecklist,
  renameChecklist,
  deleteChecklist,
  fetchChecklistItems,
  addChecklistItem,
  updateChecklistItem,
  deleteChecklistItem,
} from '@/lib/api/checklist';
import type { Checklist, ChecklistItem } from '@/types/database.types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { GhostInput } from './fields';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { logger, errorContext } from '@/lib/logger';

function tempId(): string {
  return `temp-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
}

export function ChecklistView({ tripId }: { tripId: string }) {
  const supabase = React.useMemo(() => createClient(), []);
  const qc = useQueryClient();
  const { toast } = useToast();
  const listsKey = React.useMemo(() => ['checklists', tripId] as const, [tripId]);
  const itemsKey = React.useMemo(() => ['checklist-items', tripId] as const, [tripId]);

  const { data: lists = [], isLoading } = useQuery({
    queryKey: listsKey,
    queryFn: () => fetchChecklists(supabase, tripId),
  });
  const { data: items = [] } = useQuery({
    queryKey: itemsKey,
    queryFn: () => fetchChecklistItems(supabase, tripId),
  });

  const [toDelete, setToDelete] = React.useState<Checklist | null>(null);

  const setLists = React.useCallback(
    (updater: (prev: Checklist[]) => Checklist[]) =>
      qc.setQueryData<Checklist[]>(listsKey, (prev) => updater(prev ?? [])),
    [qc, listsKey],
  );
  const setItems = React.useCallback(
    (updater: (prev: ChecklistItem[]) => ChecklistItem[]) =>
      qc.setQueryData<ChecklistItem[]>(itemsKey, (prev) => updater(prev ?? [])),
    [qc, itemsKey],
  );

  async function handleCreateList() {
    const id = tempId();
    const optimistic: Checklist = {
      id,
      trip_id: tripId,
      user_id: '',
      nome: 'Nuova checklist',
      ordine: lists.length,
      created_at: new Date().toISOString(),
    };
    setLists((p) => [...p, optimistic]);
    try {
      const real = await createChecklist(supabase, tripId, 'Nuova checklist', lists.length);
      // Mentre la create era in volo l'utente può aver rinominato o eliminato
      // la lista ottimistica: il merge non deve buttare via quelle azioni.
      setLists((p) => {
        const current = p.find((l) => l.id === id);
        if (!current) {
          void deleteChecklist(supabase, real.id).catch((e) =>
            logger.warn('Cleanup checklist orfana non riuscito', errorContext(e)),
          );
          return p;
        }
        if (current.nome !== optimistic.nome) {
          void renameChecklist(supabase, real.id, current.nome.trim() || 'Senza nome').catch((e) =>
            logger.warn('Rinomina checklist in riconciliazione non riuscita', errorContext(e)),
          );
          return p.map((l) => (l.id === id ? { ...real, nome: current.nome } : l));
        }
        return p.map((l) => (l.id === id ? real : l));
      });
      // Eventuali voci agganciate all'id temporaneo seguono la lista reale.
      setItems((p) => p.map((i) => (i.checklist_id === id ? { ...i, checklist_id: real.id } : i)));
    } catch {
      setLists((p) => p.filter((l) => l.id !== id));
      toast({
        variant: 'error',
        title: 'Creazione checklist non riuscita',
        description: 'Hai eseguito la migration 0005 su Supabase?',
      });
    }
  }

  // Rinomina con debounce (una richiesta a fine digitazione, non per tasto)
  // e flush allo smontaggio per non perdere l'ultima modifica.
  const renameTimers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const renameFlush = React.useRef(new Map<string, () => void>());
  React.useEffect(() => {
    const timers = renameTimers.current;
    const flushes = renameFlush.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      flushes.forEach((run) => run());
      flushes.clear();
    };
  }, []);

  function handleRename(list: Checklist, nome: string) {
    setLists((p) => p.map((l) => (l.id === list.id ? { ...l, nome } : l)));
    if (list.id.startsWith('temp-')) return;
    const prevTimer = renameTimers.current.get(list.id);
    if (prevTimer) clearTimeout(prevTimer);
    const run = () => {
      renameFlush.current.delete(list.id);
      void renameChecklist(supabase, list.id, nome.trim() || 'Senza nome').catch(() => {
        toast({ variant: 'error', title: 'Rinomina non riuscita' });
        qc.invalidateQueries({ queryKey: listsKey });
      });
    };
    renameFlush.current.set(list.id, run);
    renameTimers.current.set(
      list.id,
      setTimeout(() => {
        renameTimers.current.delete(list.id);
        run();
      }, 500),
    );
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const target = toDelete;
    setLists((p) => p.filter((l) => l.id !== target.id));
    setItems((p) => p.filter((i) => i.checklist_id !== target.id));
    setToDelete(null);
    // Lista ancora temporanea: al resolve della create ci penserà il merge
    // (non trovandola in cache, cancellerà la riga reale).
    if (target.id.startsWith('temp-')) return;
    try {
      await deleteChecklist(supabase, target.id);
    } catch {
      toast({ variant: 'error', title: 'Eliminazione non riuscita' });
      qc.invalidateQueries({ queryKey: listsKey });
      qc.invalidateQueries({ queryKey: itemsKey });
    }
  }

  async function handleAddItem(list: Checklist, testo: string) {
    const text = testo.trim();
    if (!text) return;
    const ordine = items.filter((i) => i.checklist_id === list.id).length;
    const id = tempId();
    const optimistic: ChecklistItem = {
      id,
      trip_id: tripId,
      checklist_id: list.id,
      user_id: '',
      testo: text,
      completato: false,
      categoria: null,
      ordine,
      created_at: new Date().toISOString(),
    };
    setItems((p) => [...p, optimistic]);
    try {
      const real = await addChecklistItem(supabase, tripId, list.id, text, ordine);
      // Merge con ciò che è successo durante l'insert: toggle da mantenere e
      // persistere, oppure voce già eliminata da cancellare anche sul DB.
      setItems((p) => {
        const current = p.find((i) => i.id === id);
        if (!current) {
          void deleteChecklistItem(supabase, real.id).catch((e) =>
            logger.warn('Cleanup voce checklist orfana non riuscito', errorContext(e)),
          );
          return p;
        }
        if (current.completato !== optimistic.completato) {
          void updateChecklistItem(supabase, real.id, { completato: current.completato }).catch((e) =>
            logger.warn('Sync stato voce in riconciliazione non riuscito', errorContext(e)),
          );
          return p.map((i) => (i.id === id ? { ...real, completato: current.completato } : i));
        }
        return p.map((i) => (i.id === id ? real : i));
      });
    } catch {
      setItems((p) => p.filter((i) => i.id !== id));
      toast({ variant: 'error', title: 'Aggiunta non riuscita' });
    }
  }

  function handleToggleItem(item: ChecklistItem) {
    setItems((p) => p.map((i) => (i.id === item.id ? { ...i, completato: !i.completato } : i)));
    if (item.id.startsWith('temp-')) return;
    void updateChecklistItem(supabase, item.id, { completato: !item.completato }).catch(() => {
      setItems((p) => p.map((i) => (i.id === item.id ? { ...i, completato: item.completato } : i)));
    });
  }

  function handleDeleteItem(item: ChecklistItem) {
    setItems((p) => p.filter((i) => i.id !== item.id));
    if (item.id.startsWith('temp-')) return;
    void deleteChecklistItem(supabase, item.id).catch(() => {
      toast({ variant: 'error', title: 'Eliminazione non riuscita' });
      qc.invalidateQueries({ queryKey: itemsKey });
    });
  }

  const itemsByList = new Map<string, ChecklistItem[]>();
  for (const it of items) {
    if (!it.checklist_id) continue;
    const arr = itemsByList.get(it.checklist_id);
    if (arr) arr.push(it);
    else itemsByList.set(it.checklist_id, [it]);
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Checklist</h2>
          <p className="text-sm text-muted-foreground">
            Crea liste separate: bagaglio, documenti, cose da fare…
          </p>
        </div>
        <Button onClick={handleCreateList}>
          <Plus />
          Nuova checklist
        </Button>
      </div>

      {!isLoading && lists.length === 0 ? (
        <EmptyChecklists onCreate={handleCreateList} />
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <ChecklistCard
              key={list.id}
              list={list}
              items={itemsByList.get(list.id) ?? []}
              onRename={handleRename}
              onDelete={() => setToDelete(list)}
              onAddItem={handleAddItem}
              onToggleItem={handleToggleItem}
              onDeleteItem={handleDeleteItem}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Eliminare questa checklist?"
        description={`"${toDelete?.nome ?? ''}" e tutte le sue voci verranno eliminate.`}
        confirmLabel="Elimina"
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function ChecklistCard({
  list,
  items,
  onRename,
  onDelete,
  onAddItem,
  onToggleItem,
  onDeleteItem,
}: {
  list: Checklist;
  items: ChecklistItem[];
  onRename: (list: Checklist, nome: string) => void;
  onDelete: () => void;
  onAddItem: (list: Checklist, testo: string) => void;
  onToggleItem: (item: ChecklistItem) => void;
  onDeleteItem: (item: ChecklistItem) => void;
}) {
  const [text, setText] = React.useState('');
  const done = items.filter((i) => i.completato).length;
  const total = items.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    onAddItem(list, text);
    setText('');
  }

  return (
    <div className="flex flex-col rounded-xl border border-border/80 bg-card p-4 shadow-card">
      <div className="mb-2 flex items-start gap-1">
        <GhostInput
          value={list.nome}
          onChange={(e) => onRename(list, e.target.value)}
          placeholder="Nome checklist"
          className="flex-1 font-display text-base font-semibold"
          aria-label="Nome checklist"
        />
        <Dropdown
          trigger={
            <button
              type="button"
              aria-label="Azioni checklist"
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
            >
              <MoreVertical className="size-4" />
            </button>
          }
        >
          <DropdownItem variant="destructive" icon={<Trash2 />} onSelect={onDelete}>
            Elimina checklist
          </DropdownItem>
        </Dropdown>
      </div>

      {total > 0 && (
        <div className="mb-3">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className="tabular">
              {done}/{total}
            </span>
            <span className="tabular">{pct}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      <ul className="mb-2 space-y-0.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="group flex items-center gap-2 rounded-md px-1 py-1 transition-colors hover:bg-muted/50"
          >
            <button
              type="button"
              onClick={() => onToggleItem(item)}
              aria-label={item.completato ? 'Segna come da fare' : 'Segna come fatto'}
              className={cn(
                'grid size-5 shrink-0 place-items-center rounded border transition-colors',
                item.completato
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input hover:border-primary',
              )}
            >
              {item.completato && <Check className="size-3.5" />}
            </button>
            <span
              className={cn(
                'flex-1 text-sm',
                item.completato && 'text-muted-foreground line-through',
              )}
            >
              {item.testo}
            </span>
            <button
              type="button"
              onClick={() => onDeleteItem(item)}
              aria-label="Elimina voce"
              className="text-muted-foreground/40 transition-colors hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="mt-auto flex gap-1.5">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Aggiungi voce…"
          maxLength={500}
          className="h-9 flex-1"
        />
        <Button type="submit" size="icon" className="size-9 shrink-0" aria-label="Aggiungi voce">
          <Plus />
        </Button>
      </form>
    </div>
  );
}

function EmptyChecklists({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
        <ListChecks className="size-7" />
      </div>
      <h3 className="font-display text-xl font-semibold">Nessuna checklist</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        Crea liste separate per organizzarti: una per il bagaglio, una per i documenti, una per le
        cose da fare.
      </p>
      <Button onClick={onCreate} className="mt-5">
        <Plus />
        Crea la prima checklist
      </Button>
    </div>
  );
}
