/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface SidePagersProps {
  onPrev: () => void;
  onNext: () => void;
  canPrev: boolean;
  canNext: boolean;
}

/**
 * Desktop-only floating < > arrows at the sides of a paged section.
 * Must be placed inside a `relative` container; the buttons sit in the
 * reserved desktop gutter (@4xl:px-14 on <main>), vertically centered.
 * Mobile hides them — swiping and page dots remain the mobile controls.
 */
export const SidePagers: React.FC<SidePagersProps> = ({ onPrev, onNext, canPrev, canNext }) => {
  if (!canPrev && !canNext) return null;

  const buttonClass =
    'hidden @4xl:flex absolute top-1/2 z-10 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#1C1917] shadow-md transition-transform hover:bg-[#F6F3EA] active:scale-95 disabled:pointer-events-none disabled:opacity-30';

  return (
    <>
      <button
        type="button"
        onClick={onPrev}
        disabled={!canPrev}
        aria-label="Previous page"
        className={`${buttonClass} -left-12`}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={!canNext}
        aria-label="Next page"
        className={`${buttonClass} -right-12`}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </>
  );
};
