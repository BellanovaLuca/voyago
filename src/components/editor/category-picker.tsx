'use client';

import { Check } from 'lucide-react';
import { Dropdown, DropdownItem } from '@/components/ui/dropdown';
import { CATEGORY_LIST, categoryMeta } from '@/lib/categories';
import type { StopCategory } from '@/types/database.types';

export function CategoryPicker({
  value,
  onChange,
}: {
  value: StopCategory;
  onChange: (category: StopCategory) => void;
}) {
  const meta = categoryMeta(value);
  const Icon = meta.Icon;

  return (
    <Dropdown
      align="start"
      trigger={
        <button
          type="button"
          aria-label={`Categoria: ${meta.label}`}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-85"
          style={{ color: meta.color, backgroundColor: `${meta.color}1A` }}
        >
          <Icon className="size-3.5" />
          {meta.label}
        </button>
      }
    >
      <div className="max-h-72 overflow-y-auto">
        {CATEGORY_LIST.map((c) => {
          const CIcon = c.Icon;
          return (
            <DropdownItem
              key={c.key}
              onSelect={() => onChange(c.key)}
              icon={<CIcon style={{ color: c.color }} />}
            >
              <span className="flex-1">{c.label}</span>
              {c.key === value && <Check className="size-4 text-primary" />}
            </DropdownItem>
          );
        })}
      </div>
    </Dropdown>
  );
}
