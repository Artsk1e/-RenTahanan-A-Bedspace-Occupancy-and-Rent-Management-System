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
  panelClass = "no-scrollbar max-h-[90dvh] w-full max-w-[390px] overflow-y-auto rounded-t-3xl bg-[#FFFFFF] p-5 shadow-2xl sm:rounded-2xl anim-scale-in",
}) => {
  useEffect(() => {
    if (!isOpen) return;
    
    // Lock scroll on body when modal is open
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = 'hidden';
    
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    
    return () => {
      document.body.style.overflow = originalStyle;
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
