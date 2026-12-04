/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LayoutGrid, Table } from 'lucide-react';

interface ViewToggleProps {
  view: 'grid' | 'table';
  onToggle: (view: 'grid' | 'table') => void;
}

/** Toggle between Grid (Map) and Table (Ledger) views. */
export const ViewToggle: React.FC<ViewToggleProps> = ({ view, onToggle }) => {
  return (
    <div
      role="group"
      aria-label="View layout"
      className="flex items-center gap-1 rounded-xl bg-[#EFE9DA] p-1"
    >
      <button
        type="button"
        onClick={() => onToggle('grid')}
        aria-pressed={view === 'grid'}
        className={`flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors ${
          view === 'grid'
            ? 'bg-white text-[#1C1917] shadow-xs'
            : 'text-[#57534E] hover:text-[#1C1917]'
        }`}
      >
        <LayoutGrid className="h-4 w-4" />
        Grid
      </button>
      <button
        type="button"
        onClick={() => onToggle('table')}
        aria-pressed={view === 'table'}
        className={`flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors ${
          view === 'table'
            ? 'bg-white text-[#1C1917] shadow-xs'
            : 'text-[#57534E] hover:text-[#1C1917]'
        }`}
      >
        <Table className="h-4 w-4" />
        Table
      </button>
    </div>
  );
};
