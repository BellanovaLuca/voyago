'use client';

import { List, CalendarClock, Map as MapIcon, ListChecks, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type EditorView = 'list' | 'timeline' | 'map' | 'stats' | 'checklist';

const META: Record<EditorView, { label: string; Icon: typeof List }> = {
  list: { label: 'Lista', Icon: List },
  timeline: { label: 'Timeline', Icon: CalendarClock },
  map: { label: 'Mappa', Icon: MapIcon },
  stats: { label: 'Statistiche', Icon: BarChart3 },
  checklist: { label: 'Checklist', Icon: ListChecks },
};

const DEFAULT_ORDER: EditorView[] = ['list', 'timeline', 'map', 'stats', 'checklist'];

export function ViewSwitcher({
  value,
  onChange,
  views = DEFAULT_ORDER,
}: {
  value: EditorView;
  onChange: (view: EditorView) => void;
  views?: EditorView[];
}) {
  return (
    <div
      role="tablist"
      aria-label="Modalità di visualizzazione"
      className="inline-flex rounded-lg border border-border bg-card p-1 text-sm shadow-sm"
    >
      {views.map((key) => {
        const { label, Icon } = META[key];
        const active = value === key;
        return (
          <button
            key={key}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-4" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
