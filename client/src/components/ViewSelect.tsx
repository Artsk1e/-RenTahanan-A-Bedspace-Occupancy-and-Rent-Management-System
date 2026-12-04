/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, CreditCard, LayoutGrid, Table } from 'lucide-react';

export type ViewModeOption = 'grid' | 'table' | 'cards';

const OPTIONS: Array<{ value: ViewModeOption; label: string; hint: string; Icon: typeof LayoutGrid }> = [
  { value: 'grid', label: 'Grid', hint: 'Dense ledger rows', Icon: LayoutGrid },
  { value: 'table', label: 'Table', hint: 'Full columns', Icon: Table },
  { value: 'cards', label: 'Cards', hint: 'Color-coded tiles', Icon: CreditCard },
];

interface ViewSelectProps {
  view: ViewModeOption;
  onChange: (view: ViewModeOption) => void;
}

/** Dropdown for choosing the view layout. Icons in both the trigger and the menu. */
export const ViewSelect: React.FC<ViewSelectProps> = ({ view, onChange }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const current = OPTIONS.find((o) => o.value === view) ?? OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="View layout"
        className="flex h-11 min-h-[44px] items-center gap-2 rounded-xl border border-[#1C1917]/10 bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#1C1917] shadow-xs"
      >
        <current.Icon className="h-4 w-4 text-[#57534E]" />
        {current.label}
        <ChevronDown
          className={`h-4 w-4 text-[#57534E] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="View layout options"
          className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border border-[#1C1917]/10 bg-[#FFFFFF] p-1 shadow-lg"
        >
          {OPTIONS.map(({ value, label, hint, Icon }) => {
            const active = value === view;
            return (
              <button
                key={value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(value);
                  setOpen(false);
                }}
                className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[13px] ${
                  active
                    ? 'bg-[#F6F3EA] font-semibold text-[#1C1917]'
                    : 'text-[#1C1917] hover:bg-[#F6F3EA]/60'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#1C1917]' : 'text-[#57534E]'}`} />
                <span className="min-w-0 flex-1">
                  {label}
                  <span className="block text-[11px] font-normal text-[#57534E]">{hint}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-[#1C1917]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
