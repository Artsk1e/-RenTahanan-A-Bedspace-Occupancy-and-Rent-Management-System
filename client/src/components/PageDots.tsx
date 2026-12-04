/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface PageDotsProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

/** Dot indicator for swipe paging — the filled dot is the current page. Tap a dot to jump. */
export const PageDots: React.FC<PageDotsProps> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-1.5" role="group" aria-label="Page position">
      {Array.from({ length: totalPages }).map((_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onPageChange(i + 1)}
          aria-label={`Go to page ${i + 1} of ${totalPages}`}
          aria-current={i + 1 === page}
          className={`h-1.5 rounded-full transition-all ${
            i + 1 === page ? 'w-5 bg-[#1C1917]' : 'w-1.5 bg-[#1C1917]/20 hover:bg-[#1C1917]/40'
          }`}
        />
      ))}
    </div>
  );
};
