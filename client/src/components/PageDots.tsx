/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface NumberedPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

/** Numbered pagination bar with previous/next buttons, pill track, and ellipsis truncation. */
export const PageDots: React.FC<NumberedPaginationProps> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  // Generate page numbers with ellipsis truncation
  const getPageNumbers = () => {
    const delta = 1;
    const range: (number | '...')[] = [];
    const left = page - delta;
    const right = page + delta;
    const l: number[] = [];

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= left && i <= right)) {
        l.push(i);
      }
    }

    let prev: number | undefined;
    for (let i of l) {
      if (prev) {
        if (i - prev === 2) {
          range.push(prev + 1);
        } else if (i - prev !== 1) {
          range.push('...');
        }
      }
      range.push(i);
      prev = i;
    }
    return range;
  };

  const pages = getPageNumbers();

  return (
    <div
      className="flex items-center justify-center gap-2 py-3"
      role="navigation"
      aria-label="Pagination Navigation"
    >
      {/* Previous Button */}
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1C1917] shadow-sm border border-[#1C1917]/10 transition-colors hover:bg-[#EFE9DA] disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {/* Pill-shaped track container */}
      <div className="flex items-center gap-1 rounded-full bg-[#EFE9DA]/70 px-2 py-1 shadow-inner border border-[#1C1917]/5">
        {pages.map((p, idx) => {
          if (p === '...') {
            return (
              <span
                key={`ellipsis-${idx}`}
                className="flex h-8 w-8 items-center justify-center text-[13px] font-medium text-[#57534E]"
              >
                …
              </span>
            );
          }

          const pageNum = p as number;
          const isActive = pageNum === page;

          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              aria-label={`Page ${pageNum}`}
              aria-current={isActive ? 'page' : undefined}
              className={`flex h-8 min-w-[32px] items-center justify-center rounded-full px-2.5 text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#1C1917] text-white shadow-sm font-semibold'
                  : 'text-[#1C1917] hover:bg-white/80'
              }`}
            >
              {pageNum}
            </button>
          );
        })}
      </div>

      {/* Next Button */}
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1C1917] shadow-sm border border-[#1C1917]/10 transition-colors hover:bg-[#EFE9DA] disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
};
