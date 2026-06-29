import {
  Landmark,
  UtensilsCrossed,
  BedDouble,
  Bus,
  Ticket,
  ShoppingBag,
  Mountain,
  Wine,
  Palette,
  Waves,
  MapPin,
  type LucideIcon,
} from 'lucide-react';
import type { StopCategory } from '@/types/database.types';

export interface CategoryMeta {
  key: StopCategory;
  label: string;
  /** Colore esadecimale per i marker della mappa e gli accenti. */
  color: string;
  Icon: LucideIcon;
}

export const CATEGORY_META: Record<StopCategory, CategoryMeta> = {
  sightseeing: { key: 'sightseeing', label: 'Visite', color: '#2563EB', Icon: Landmark },
  food: { key: 'food', label: 'Cibo', color: '#EA580C', Icon: UtensilsCrossed },
  lodging: { key: 'lodging', label: 'Alloggio', color: '#7C3AED', Icon: BedDouble },
  transport: { key: 'transport', label: 'Trasporti', color: '#0891B2', Icon: Bus },
  activity: { key: 'activity', label: 'Attività', color: '#DB2777', Icon: Ticket },
  shopping: { key: 'shopping', label: 'Shopping', color: '#CA8A04', Icon: ShoppingBag },
  nature: { key: 'nature', label: 'Natura', color: '#16A34A', Icon: Mountain },
  nightlife: { key: 'nightlife', label: 'Vita notturna', color: '#9333EA', Icon: Wine },
  culture: { key: 'culture', label: 'Cultura', color: '#C2410C', Icon: Palette },
  relax: { key: 'relax', label: 'Relax', color: '#0D9488', Icon: Waves },
  other: { key: 'other', label: 'Altro', color: '#64748B', Icon: MapPin },
};

/** Ordine di presentazione nei menu/selettori. */
export const CATEGORY_ORDER: StopCategory[] = [
  'sightseeing',
  'food',
  'activity',
  'culture',
  'nature',
  'lodging',
  'transport',
  'shopping',
  'nightlife',
  'relax',
  'other',
];

export const CATEGORY_LIST: CategoryMeta[] = CATEGORY_ORDER.map((k) => CATEGORY_META[k]);

export function categoryMeta(key: string | null | undefined): CategoryMeta {
  if (key && key in CATEGORY_META) return CATEGORY_META[key as StopCategory];
  return CATEGORY_META.other;
}
