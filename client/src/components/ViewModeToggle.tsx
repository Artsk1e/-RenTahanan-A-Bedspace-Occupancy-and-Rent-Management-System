/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useApp } from '../context/AppContext';

/** Phone / Desktop display switch, used inside the Settings screens. */
export const ViewModeToggle: React.FC = () => {
  const { viewMode, setViewMode } = useApp();

  const options = [
    { value: 'mobile' as const, label: 'Phone' },
    { value: 'desktop' as const, label: 'Desktop' },
  ];

  return (
    <div
      role="group"
      aria-label="Display mode"
      className="grid grid-cols-2 gap-1 rounded-xl bg-[#EFE9DA] p-1"
    >
      {options.map((option) => {
        const active = viewMode === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setViewMode(option.value)}
            aria-pressed={active}
            className={`h-11 rounded-lg px-3 text-[14px] transition-colors ${
              active
                ? 'bg-white font-semibold text-[#1C1917] shadow-xs'
                : 'font-medium text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
};
