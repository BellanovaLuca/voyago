import type { Checklist, ChecklistItem, ChecklistItemUpdate } from '@/types/database.types';
import type { TypedSupabaseClient } from '@/lib/supabase/types';

type DB = TypedSupabaseClient;

// --- Checklist (liste) ------------------------------------------------------

export async function fetchChecklists(supabase: DB, tripId: string): Promise<Checklist[]> {
  const { data, error } = await supabase
    .from('checklists')
    .select('*')
    .eq('trip_id', tripId)
    .order('ordine', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createChecklist(
  supabase: DB,
  tripId: string,
  nome: string,
  ordine: number,
): Promise<Checklist> {
  const { data, error } = await supabase
    .from('checklists')
    .insert({ trip_id: tripId, nome, ordine })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function renameChecklist(supabase: DB, id: string, nome: string): Promise<Checklist> {
  const { data, error } = await supabase
    .from('checklists')
    .update({ nome })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteChecklist(supabase: DB, id: string): Promise<void> {
  const { error } = await supabase.from('checklists').delete().eq('id', id);
  if (error) throw error;
}

// --- Voci -------------------------------------------------------------------

export async function fetchChecklistItems(supabase: DB, tripId: string): Promise<ChecklistItem[]> {
  const { data, error } = await supabase
    .from('checklist_items')
    .select('*')
    .eq('trip_id', tripId)
    .order('ordine', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addChecklistItem(
  supabase: DB,
  tripId: string,
  checklistId: string,
  testo: string,
  ordine: number,
): Promise<ChecklistItem> {
  const { data, error } = await supabase
    .from('checklist_items')
    .insert({ trip_id: tripId, checklist_id: checklistId, testo, ordine })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateChecklistItem(
  supabase: DB,
  id: string,
  patch: ChecklistItemUpdate,
): Promise<ChecklistItem> {
  const { data, error } = await supabase
    .from('checklist_items')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteChecklistItem(supabase: DB, id: string): Promise<void> {
  const { error } = await supabase.from('checklist_items').delete().eq('id', id);
  if (error) throw error;
}
