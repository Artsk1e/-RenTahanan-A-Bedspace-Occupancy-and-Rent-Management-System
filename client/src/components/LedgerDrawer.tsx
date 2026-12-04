/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X } from 'lucide-react';

interface LedgerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

/** Slide-in side-pane for editing/payments on desktop. */
export const LedgerDrawer: React.FC<LedgerDrawerProps> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/20 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-[480px] flex-col bg-[#F6F3EA] shadow-xl animate-in slide-in-from-right">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#1C1917]/10 px-6">
          <h2 className="font-display text-[18px] font-semibold text-[#1C1917]">{title}</h2>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#57534E] hover:bg-[#EBDDB8] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-6">
          {children}
        </div>
      </div>
    </div>
  );
};
