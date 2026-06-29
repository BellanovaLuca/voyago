'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, X, FileText, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  fetchAttachments,
  uploadAttachment,
  deleteAttachment,
  getSignedUrl,
  getSignedUrls,
} from '@/lib/api/attachments';
import type { Attachment } from '@/types/database.types';
import { useToast } from '@/components/ui/toast';

export function AttachmentsSection({
  stopId,
  tripId,
  userId,
}: {
  stopId: string;
  tripId: string;
  userId: string;
}) {
  const supabase = React.useMemo(() => createClient(), []);
  const qc = useQueryClient();
  const { toast } = useToast();
  const queryKey = React.useMemo(() => ['attachments', stopId] as const, [stopId]);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [thumbs, setThumbs] = React.useState<Record<string, string>>({});
  const [lightbox, setLightbox] = React.useState<number | null>(null);

  const { data: items = [] } = useQuery({
    queryKey,
    queryFn: () => fetchAttachments(supabase, stopId),
  });

  const photoPaths = React.useMemo(
    () => items.filter((a) => a.tipo === 'photo' && a.file_path).map((a) => a.file_path as string),
    [items],
  );
  // Chiave stabile: evita che un nuovo array a ogni render ri-lanci l'effetto.
  const photoPathsKey = photoPaths.join('|');

  React.useEffect(() => {
    if (photoPaths.length === 0) {
      // Non creare un nuovo oggetto se è già vuoto (niente re-render inutile).
      setThumbs((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }
    let cancelled = false;
    getSignedUrls(supabase, photoPaths).then((map) => {
      if (!cancelled) setThumbs(map);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoPathsKey, supabase]);

  const photos = items.filter((a) => a.tipo === 'photo' && a.file_path && thumbs[a.file_path]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const att = await uploadAttachment(supabase, { file, userId, tripId, stopId });
        qc.setQueryData<Attachment[]>(queryKey, (prev) => [...(prev ?? []), att]);
      }
    } catch (e) {
      toast({
        variant: 'error',
        title: 'Caricamento non riuscito',
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function openDoc(att: Attachment) {
    if (!att.file_path) return;
    const url = await getSignedUrl(supabase, att.file_path);
    if (url) window.open(url, '_blank', 'noopener');
    else toast({ variant: 'error', title: 'Impossibile aprire il file' });
  }

  function remove(att: Attachment) {
    qc.setQueryData<Attachment[]>(queryKey, (prev) => (prev ?? []).filter((x) => x.id !== att.id));
    void deleteAttachment(supabase, att).catch(() => {
      toast({ variant: 'error', title: 'Eliminazione non riuscita' });
      qc.invalidateQueries({ queryKey });
    });
  }

  return (
    <div className="pl-6">
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary disabled:opacity-50"
        >
          {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Paperclip className="size-3.5" />}
          Allega
        </button>

        {items.map((att) => {
          const url = att.file_path ? thumbs[att.file_path] : undefined;
          const isPhoto = att.tipo === 'photo' && Boolean(url);
          const idx = isPhoto ? photos.findIndex((p) => p.id === att.id) : -1;
          return (
            <span
              key={att.id}
              className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-card py-0.5 pl-0.5 pr-2 text-xs"
            >
              {isPhoto ? (
                <button
                  type="button"
                  onClick={() => setLightbox(idx)}
                  className="size-6 shrink-0 overflow-hidden rounded-full ring-1 ring-border"
                  aria-label="Apri anteprima"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="size-full object-cover" />
                </button>
              ) : (
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <FileText className="size-3.5" />
                </span>
              )}
              <button
                type="button"
                onClick={() => (isPhoto ? setLightbox(idx) : openDoc(att))}
                className="max-w-[8.5rem] truncate font-medium hover:underline"
                title={att.nome ?? 'file'}
              >
                {att.nome ?? 'file'}
              </button>
              <button
                type="button"
                onClick={() => remove(att)}
                aria-label="Rimuovi allegato"
                className="text-muted-foreground/50 transition-colors hover:text-destructive"
              >
                <X className="size-3.5" />
              </button>
            </span>
          );
        })}
      </div>

      {lightbox != null && photos[lightbox] && (
        <Lightbox
          photos={photos}
          thumbs={thumbs}
          index={lightbox}
          onIndex={setLightbox}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}

function Lightbox({
  photos,
  thumbs,
  index,
  onIndex,
  onClose,
}: {
  photos: Attachment[];
  thumbs: Record<string, string>;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onIndex((index - 1 + photos.length) % photos.length);
      if (e.key === 'ArrowRight') onIndex((index + 1) % photos.length);
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [index, photos.length, onIndex, onClose]);

  if (!mounted) return null;
  const att = photos[index];
  const url = att?.file_path ? thumbs[att.file_path] : undefined;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex animate-fade-in items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Chiudi"
        className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
      >
        <X className="size-5" />
      </button>

      {photos.length > 1 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onIndex((index - 1 + photos.length) % photos.length);
          }}
          aria-label="Precedente"
          className="absolute left-4 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
        >
          <ChevronLeft className="size-5" />
        </button>
      )}

      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={att?.nome ?? ''}
          className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain shadow-float"
          onClick={(e) => e.stopPropagation()}
        />
      )}

      {photos.length > 1 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onIndex((index + 1) % photos.length);
          }}
          aria-label="Successiva"
          className="absolute right-4 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
        >
          <ChevronRight className="size-5" />
        </button>
      )}
    </div>,
    document.body,
  );
}
