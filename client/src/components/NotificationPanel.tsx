/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  ChevronUp,
  Info,
  Receipt,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { AppNotification } from '../types/dorm';

interface NotificationPanelProps {
  notifications: AppNotification[];
  variant: 'popover' | 'sheet';
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
  onClose: () => void;
}

interface CategoryVisuals {
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  label: string;
  accentBorder: string;
  iconBg: string;
  tagClass: string;
}

function getCategoryVisuals(category: AppNotification['category']): CategoryVisuals {
  switch (category) {
    case 'OVERDUE':
      return {
        Icon: AlertTriangle,
        label: 'Overdue',
        accentBorder: 'border-l-[#DC2626]',
        iconBg: 'bg-[#FEE2E2] text-[#B91C1C]',
        tagClass: 'bg-[#FEE2E2] text-[#B91C1C]',
      };
    case 'PAYMENT':
      return {
        Icon: Receipt,
        label: 'Payment',
        accentBorder: 'border-l-[#15803D]',
        iconBg: 'bg-[#DCFCE7] text-[#15803D]',
        tagClass: 'bg-[#DCFCE7] text-[#15803D]',
      };
    case 'SIGNUP':
      return {
        Icon: UserPlus,
        label: 'Signup',
        accentBorder: 'border-l-[#1D63DC]',
        iconBg: 'bg-[#DBEAFE] text-[#1D4ED8]',
        tagClass: 'bg-[#DBEAFE] text-[#1D4ED8]',
      };
    case 'SYSTEM':
    default:
      return {
        Icon: Info,
        label: 'System',
        accentBorder: 'border-l-[#9A7428]',
        iconBg: 'bg-[#EFE9DA] text-[#855F18]',
        tagClass: 'bg-[#EFE9DA] text-[#855F18]',
      };
  }
}

const NON_NAME_LEADERS = new Set([
  'Recorded',
  'Issued',
  'Payment',
  'Welcome',
  'New',
  'Advance',
  'Monthly',
  'Official',
  'Beds',
  'Bed',
  'Room',
  'Rooms',
  'Overdue',
  'Cash',
  'Rent',
  'Receipt',
  'Account',
  'Boarder',
  'Tenant',
  'Check',
  'Notice',
]);

// Named-group single-pass tokenizer (priority order, no nested quantifiers).
const MESSAGE_TOKEN_REGEX =
  /(?<peso>₱[\d,]+(?:\.\d{2})?)|(?<or>\bOR(?:-\d{4}-\d+|\s*#?[A-Z0-9][A-Z0-9-]*)\b)|(?<danger>\b(?:OVERDUE|overdue|FLAGGED_DEBT|UNPAID|eviction(?:-eligible)?|late)\b)|(?<positive>\b(?:PAID|cleared|verified)\b)|(?<unit>\b(?:Beds?|Rooms?)\s+[A-Z0-9-]+(?:,\s*[A-Z0-9-]+)*|\b\d{1,3}-[A-Z]\b)|(?<date>\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,4}(?:,\s*\d{4})?|\b\d{4}-\d{2}-\d{2}\b)|(?<name>\b[A-Z][a-z]+(?:\s+[A-Z][a-z']+){1,2}\b)/g;

function renderHighlightedMessage(
  message: string,
  category: AppNotification['category']
): React.ReactNode {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;

  MESSAGE_TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null = MESSAGE_TOKEN_REGEX.exec(message);

  while (match !== null) {
    const start = match.index;
    const token = match[0];

    if (start > lastIndex) {
      nodes.push(message.slice(lastIndex, start));
    }

    const groups = match.groups ?? {};
    const key = `${start}-${token}`;

    if (groups.peso) {
      const amountColor =
        category === 'OVERDUE'
          ? 'text-[#B91C1C]'
          : category === 'PAYMENT'
          ? 'text-[#15803D]'
          : 'text-[#1C1917]';
      nodes.push(
        <span key={key} className={`tabular-nums font-bold ${amountColor}`}>
          {token}
        </span>
      );
    } else if (groups.or) {
      nodes.push(
        <span
          key={key}
          className="tabular-nums rounded bg-[#EFE9DA] px-1.5 py-0.5 text-[12px] font-bold text-[#1C1917]"
        >
          {token}
        </span>
      );
    } else if (groups.danger) {
      nodes.push(
        <span
          key={key}
          className="rounded bg-[#FEE2E2] px-1 py-0.5 font-bold text-[#B91C1C]"
        >
          {token}
        </span>
      );
    } else if (groups.positive) {
      nodes.push(
        <span
          key={key}
          className="rounded bg-[#DCFCE7] px-1 py-0.5 font-bold text-[#15803D]"
        >
          {token}
        </span>
      );
    } else if (groups.unit) {
      nodes.push(
        <span key={key} className="tabular-nums font-bold text-[#1C1917]">
          {token}
        </span>
      );
    } else if (groups.date) {
      nodes.push(
        <span key={key} className="tabular-nums font-semibold text-[#1C1917]">
          {token}
        </span>
      );
    } else if (groups.name) {
      const firstWord = token.split(/\s+/)[0] ?? '';
      if (NON_NAME_LEADERS.has(firstWord)) {
        nodes.push(token);
      } else {
        nodes.push(
          <span key={key} className="font-bold text-[#1C1917]">
            {token}
          </span>
        );
      }
    } else {
      nodes.push(token);
    }

    lastIndex = start + token.length;
    match = MESSAGE_TOKEN_REGEX.exec(message);
  }

  if (lastIndex < message.length) {
    nodes.push(message.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : message;
}

function formatNotifTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

interface SwipeableNotificationCardProps {
  notif: AppNotification;
  variant: 'popover' | 'sheet';
  isExpanded: boolean;
  onToggle: (notif: AppNotification) => void;
  onDelete: (id: string) => void;
}

const SwipeableNotificationCard: React.FC<SwipeableNotificationCardProps> = ({
  notif,
  variant,
  isExpanded,
  onToggle,
  onDelete,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<{ x: number; y: number; pointerId: number; width: number } | null>(null);
  const lockedHorizontalRef = useRef(false);
  const didSwipeRef = useRef(false);
  const dismissTimerRef = useRef<number | null>(null);

  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dismissingDir, setDismissingDir] = useState<'left' | 'right' | null>(null);

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
    };
  }, []);

  const triggerDismiss = (dir: 'left' | 'right') => {
    if (dismissingDir) return;
    setIsDragging(false);
    setDismissingDir(dir);
    dismissTimerRef.current = window.setTimeout(() => {
      onDelete(notif.id);
    }, 180);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dismissingDir) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-delete-btn="true"]')) return;

    const width = cardRef.current?.offsetWidth ?? 320;
    startRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, width };
    lockedHorizontalRef.current = false;
    didSwipeRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    if (!start || e.pointerId !== start.pointerId || dismissingDir) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!lockedHorizontalRef.current) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        lockedHorizontalRef.current = true;
        didSwipeRef.current = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture is unavailable on this browser/pointer
        }
      } else if (Math.abs(dy) > 10) {
        startRef.current = null;
        return;
      } else {
        return;
      }
    }

    setOffsetX(dx);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    if (!start || e.pointerId !== start.pointerId) return;

    if (lockedHorizontalRef.current) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      const threshold = Math.min(96, start.width * 0.3);
      if (Math.abs(offsetX) >= threshold) {
        triggerDismiss(offsetX >= 0 ? 'right' : 'left');
      } else {
        setIsDragging(false);
        setOffsetX(0);
      }
    }

    startRef.current = null;
    lockedHorizontalRef.current = false;
  };

  const handleToggle = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (dismissingDir) return;
    onToggle(notif);
  };

  const visuals = getCategoryVisuals(notif.category);
  const CategoryIcon = visuals.Icon;
  const showUnderlay = offsetX !== 0 || dismissingDir !== null;
  const swipeRight = dismissingDir === 'right' || (dismissingDir === null && offsetX > 0);
  const absOffset = Math.abs(offsetX);
  const cardTransform = dismissingDir
    ? `translateX(${dismissingDir === 'right' ? '110%' : '-110%'})`
    : `translateX(${offsetX}px)`;
  const cardOpacity = dismissingDir ? 0 : Math.max(0.35, 1 - absOffset / 260);

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {showUnderlay && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 flex items-center rounded-2xl bg-[#FEE2E2] text-[#B91C1C] ${
            swipeRight ? 'justify-start pl-4' : 'justify-end pr-4'
          }`}
        >
          <Trash2 className="h-5 w-5" />
        </div>
      )}

      <div
        ref={cardRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{
          transform: cardTransform,
          opacity: cardOpacity,
        }}
        className={`relative flex touch-pan-y items-start gap-1 rounded-2xl border border-l-[3px] p-3 text-left ${
          isDragging ? 'transition-none' : 'transition-[transform,opacity,colors] duration-200'
        } ${
          isExpanded
            ? `border-[#C59B27]/50 ${visuals.accentBorder} bg-[#FFFFFF] shadow-sm`
            : notif.is_read
            ? 'border-[#1C1917]/8 border-l-[#D6D3D1] bg-[#FAF8F3] hover:bg-[#FFFFFF]'
            : `border-[#EBDDB8] ${visuals.accentBorder} bg-[#FFFFFF] shadow-xs hover:border-[#C59B27]/40`
        }`}
      >
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={handleToggle}
          className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
        >
          {/* Semantic category icon badge */}
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              notif.is_read ? 'bg-[#EFE9DA] text-[#57534E]' : visuals.iconBg
            }`}
          >
            <CategoryIcon className="h-4 w-4" aria-hidden={true} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                <span
                  className={`text-[14px] leading-snug ${
                    notif.is_read
                      ? 'font-semibold text-[#1C1917]/80'
                      : 'font-bold text-[#1C1917]'
                  }`}
                >
                  {notif.title}
                </span>
                {!notif.is_read && (
                  <span className="shrink-0 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10.5px] font-bold leading-none text-[#B91C1C]">
                    New
                  </span>
                )}
              </div>
              <span
                aria-hidden="true"
                className="-mr-1 -mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#57534E]"
              >
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </span>
            </div>

            <p
              className={`mt-1 text-[13px] leading-relaxed ${
                notif.is_read ? 'text-[#57534E]' : 'text-[#292524]'
              } ${
                isExpanded
                  ? 'whitespace-pre-wrap break-words'
                  : 'line-clamp-2'
              }`}
            >
              {renderHighlightedMessage(notif.message, notif.category)}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold leading-none ${
                  notif.is_read ? 'bg-[#EFE9DA] text-[#57534E]' : visuals.tagClass
                }`}
              >
                {visuals.label}
              </span>
              <span className="tabular-nums text-[11.5px] font-medium text-[#57534E]">
                {formatNotifTimestamp(notif.created_at)}
              </span>
            </div>
          </div>
        </button>

        {variant === 'popover' && (
          <button
            type="button"
            data-delete-btn="true"
            onClick={() => onDelete(notif.id)}
            aria-label={`Delete notification: ${notif.title}`}
            title="Delete notification"
            className="-mr-1 -mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#57534E] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] focus-visible:outline-2 focus-visible:outline-[#C59B27]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Notification content shared by the desktop anchored popover and the
 * mobile in-container top sheet. Highlights names, amounts, OR numbers,
 * bed codes, and statuses for fast scanning; cards expand in-place,
 * swipe left/right to delete, include a desktop delete button, and pin
 * an Android-style delete-all circle below.
 */
export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  notifications,
  variant,
  onMarkRead,
  onDelete,
  onDeleteAll,
  onClose,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (notif: AppNotification) => {
    const willExpand = !expandedIds[notif.id];
    if (willExpand && !notif.is_read) {
      onMarkRead(notif.id);
    }
    setExpandedIds((prev) => ({
      ...prev,
      [notif.id]: willExpand,
    }));
  };

  const containerClass =
    variant === 'sheet'
      ? 'flex h-full w-full flex-col overflow-hidden bg-[#F6F3EA]'
      : 'flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-[#1C1917]/10 bg-[#F6F3EA] shadow-2xl';

  return (
    <div className={containerClass}>
      {/* Panel header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1C1917]/10 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] shadow-xs">
            <Bell className="h-4 w-4 text-[#1C1917]" aria-hidden="true" />
          </span>
          <h2 className="truncate text-[15px] font-bold leading-tight text-[#1C1917]">
            Notifications
          </h2>
        </div>
        {variant === 'sheet' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="flex h-10 min-h-[40px] w-10 min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] text-[#1C1917] shadow-xs transition-colors hover:bg-[#EFE9DA] focus-visible:outline-2 focus-visible:outline-[#C59B27]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Notification list */}
      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto p-3">
        {notifications.length === 0 ? (
          <div className="rounded-2xl border border-[#1C1917]/8 bg-[#FFFFFF] p-4 text-left text-[14px] text-[#57534E] shadow-xs">
            You have no notifications right now.
          </div>
        ) : (
          notifications.map((notif) => (
            <SwipeableNotificationCard
              key={notif.id}
              notif={notif}
              variant={variant}
              isExpanded={Boolean(expandedIds[notif.id])}
              onToggle={toggleExpand}
              onDelete={onDelete}
            />
          ))
        )}
      </div>

      {/* Pinned Android-style delete-all circle button */}
      {notifications.length > 0 && (
        <div
          className={`flex shrink-0 flex-col items-center justify-center gap-1 border-t border-[#1C1917]/10 bg-[#F6F3EA] pt-2.5 ${
            variant === 'sheet'
              ? 'pb-[max(1rem,env(safe-area-inset-bottom))]'
              : 'pb-2.5'
          }`}
        >
          <button
            type="button"
            onClick={onDeleteAll}
            aria-label="Delete all notifications"
            title="Delete all notifications"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1C1917] text-white shadow-md transition-colors hover:bg-[#DC2626] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          {variant === 'sheet' && (
            <span className="text-[11px] font-medium text-[#57534E]">
              Swipe left or right to dismiss
            </span>
          )}
        </div>
      )}
    </div>
  );
};
