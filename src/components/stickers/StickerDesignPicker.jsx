import React from 'react';
import { cn } from '@/lib/utils';
import { CheckCircle2 } from 'lucide-react';
import { DESIGN_CATEGORIES } from '@/lib/designs';

export default function StickerDesignPicker({ value, onChange }) {
  return (
    <div className="space-y-6">
      {DESIGN_CATEGORIES.map((category) => (
        <div key={category.label}>
          <p className="text-sm font-semibold text-foreground mb-3">
            {category.label}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {category.designs.map((design) => {
              const isSelected = value === design.id;
              return (
                <button
                  key={design.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChange(design.id)}
                  className={cn(
                    'relative rounded-xl border-2 overflow-hidden text-left transition-colors hover:border-primary/60',
                    isSelected ? 'border-primary ring-2 ring-primary/30' : 'border-border'
                  )}
                >
                  <img src={design.url} alt="" loading="lazy" width="720" height="216" className="w-full h-auto bg-muted" />
                  <div className="px-2 py-1.5 bg-card">
                    <p className="text-xs font-medium text-foreground leading-tight">{design.label}</p>
                  </div>
                  {isSelected && (
                    <div className="absolute top-1.5 right-1.5 bg-primary rounded-full">
                      <CheckCircle2 className="w-4 h-4 text-primary-foreground" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}