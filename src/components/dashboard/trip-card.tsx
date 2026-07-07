'use client';

import Link from 'next/link';
import Image from 'next/image';
import {
  MoreVertical,
  MapPin,
  CalendarRange,
  CalendarDays,
  Pencil,
  Image as ImageIcon,
  Copy,
  Archive,
  ArchiveRestore,
  Trash2,
} from 'lucide-react';
import type { TripCard as TripCardModel } from '@/lib/api/trips';
import { Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui/dropdown';
import { Badge } from '@/components/ui/badge';
import { LogoMark } from '@/components/brand/logo';
import { formatDateRange, pluralize } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Gradiente di copertina deterministico, ricavato dall'id del viaggio. */
function coverGradient(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) % 360;
  const h2 = (h + 38) % 360;
  return `linear-gradient(135deg, hsl(${h} 52% 40%), hsl(${h2} 58% 30%))`;
}

interface TripCardProps {
  trip: TripCardModel;
  onRename: (trip: TripCardModel) => void;
  onChangeCover: (trip: TripCardModel) => void;
  onDuplicate: (trip: TripCardModel) => void;
  onArchive: (trip: TripCardModel, archived: boolean) => void;
  onDelete: (trip: TripCardModel) => void;
}

export function TripCard({
  trip,
  onRename,
  onChangeCover,
  onDuplicate,
  onArchive,
  onDelete,
}: TripCardProps) {
  return (
    <div className="group relative animate-fade-up">
      <Link
        href={`/trips/${trip.id}`}
        className="block overflow-hidden rounded-xl border border-border/80 bg-card shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <div className="relative h-36 w-full overflow-hidden">
          {trip.immagine_copertina ? (
            // next/image: le copertine possono pesare fino a 5 MB, in griglia
            // vanno servite ottimizzate e dimensionate per la card.
            <Image
              src={trip.immagine_copertina}
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="flex size-full items-center justify-center"
              style={{ background: coverGradient(trip.id) }}
            >
              <LogoMark className="size-10 opacity-60 [&>path:first-child]:!stroke-white/60 [&>path:nth-child(2)]:!fill-white/85 [&_circle]:!fill-white/20" />
            </div>
          )}
          {trip.is_archived && (
            <span className="absolute left-3 top-3">
              <Badge variant="muted">Archiviato</Badge>
            </span>
          )}
        </div>

        <div className="space-y-2 p-4">
          <h3 className="line-clamp-1 font-display text-lg font-semibold leading-tight">
            {trip.nome}
          </h3>
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" />
            <span className="line-clamp-1">
              {trip.destinazione || 'Destinazione da definire'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarRange className="size-3.5 shrink-0" />
              <span className="tabular">{formatDateRange(trip.data_inizio, trip.data_fine)}</span>
            </span>
            <Badge variant="secondary" className="shrink-0">
              <CalendarDays className="size-3" />
              {trip.dayCount} {pluralize(trip.dayCount, 'giorno', 'giorni')}
            </Badge>
          </div>
        </div>
      </Link>

      <div className="absolute right-2 top-2">
        <Dropdown
          trigger={
            <button
              type="button"
              aria-label="Azioni viaggio"
              className={cn(
                'grid size-8 place-items-center rounded-lg bg-background/80 text-foreground/80 shadow-sm backdrop-blur transition-colors hover:bg-background hover:text-foreground',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
              )}
            >
              <MoreVertical className="size-4" />
            </button>
          }
        >
          <DropdownItem icon={<Pencil />} onSelect={() => onRename(trip)}>
            Rinomina
          </DropdownItem>
          <DropdownItem icon={<ImageIcon />} onSelect={() => onChangeCover(trip)}>
            Cambia copertina
          </DropdownItem>
          <DropdownItem icon={<Copy />} onSelect={() => onDuplicate(trip)}>
            Duplica
          </DropdownItem>
          <DropdownItem
            icon={trip.is_archived ? <ArchiveRestore /> : <Archive />}
            onSelect={() => onArchive(trip, !trip.is_archived)}
          >
            {trip.is_archived ? 'Ripristina' : 'Archivia'}
          </DropdownItem>
          <DropdownSeparator />
          <DropdownItem variant="destructive" icon={<Trash2 />} onSelect={() => onDelete(trip)}>
            Elimina
          </DropdownItem>
        </Dropdown>
      </div>
    </div>
  );
}
