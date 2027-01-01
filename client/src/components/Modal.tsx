/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Custom class for the backdrop wrapper */
  backdropClass?: string;
  /** Custom class for the modal panel wrapper */
  panelClass?: string;
}

// Module-level counter so nested modals never leave body scroll stuck locked.
let openModalCount = 0;
let savedBodyOverflow: string | null = null;

/**
 * Global Modal component using React Portals.
 * Escapes any containing blocks (transforms, containers) to ensure:
 * 1. The scrim covers the ENTIRE viewport (full screen blur).
 * 2. Stacking is always above all app content (header, nav, tabs).
 */
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  backdropClass = "fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4 anim-fade-in",
  panelClass = "no-scrollbar max-h-[90dvh] w-full max-w-[min(420px,calc(100vw-2rem))] overflow-y-auto rounded-t-3xl bg-[#FFFFFF] p-5 shadow-2xl sm:rounded-2xl anim-scale-in",
}) => {
  useEffect(() => {
    if (!isOpen) return;

    if (openModalCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.body.dataset.modalOpen = 'true';
    }
    openModalCount += 1;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);

    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = savedBodyOverflow ?? '';
        savedBodyOverflow = null;
        delete document.body.dataset.modalOpen;
      }
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div className={backdropClass}>
      {/* Clickable backdrop area */}
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div role="dialog" aria-modal="true" className={`relative ${panelClass}`}>
        {children}
      </div>
    </div>,
    document.body
  );
};
