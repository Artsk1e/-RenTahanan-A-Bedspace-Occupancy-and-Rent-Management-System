/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Bell, CheckCheck, ChevronDown, ChevronUp, X } from 'lucide-react';
import { AppNotification } from '../types/dorm';

interface NotificationPanelProps {
  notifications: AppNotification[];
  unreadCount: number;
  variant: 'popover' | 'sheet';
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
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

/**
 * Notification content shared by the desktop anchored popover and the
 * mobile in-container top sheet. Cards expand in-place (Messenger-style)
 * to reveal the full message without opening a separate modal.
 */
export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  notifications,
  unreadCount,
  variant,
  onMarkRead,
  onMarkAllRead,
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

  return (
    <div className="flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-[#1C1917]/10 bg-[#F6F3EA] shadow-2xl">
      {/* Panel header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1C1917]/10 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] shadow-xs">
            <Bell className="h-4 w-4 text-[#1C1917]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-tight text-[#1C1917]">
              Notifications
            </h2>
            <p className="tabular-nums text-[12px] font-normal text-[#57534E]">
              {unreadCount} unread
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              aria-label="Mark all notifications as read"
              className="flex h-10 min-h-[40px] items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#1C1917] shadow-xs transition-colors hover:bg-[#EFE9DA]"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          )}
          {variant === 'sheet' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex h-10 min-h-[40px] w-10 min-w-[40px] items-center justify-center rounded-full bg-[#FFFFFF] text-[#1C1917] shadow-xs transition-colors hover:bg-[#EFE9DA]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Notification list */}
      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto p-3">
        {notifications.length === 0 ? (
          <div className="rounded-2xl border border-[#1C1917]/8 bg-[#FFFFFF] p-4 text-left text-[14px] text-[#57534E] shadow-xs">
            You have no notifications right now.
          </div>
        ) : (
          notifications.map((notif) => {
            const isExpanded = Boolean(expandedIds[notif.id]);
            return (
              <div
                key={notif.id}
                onClick={() => toggleExpand(notif)}
                className={`w-full cursor-pointer rounded-2xl border p-3.5 text-left transition-colors ${
                  isExpanded
                    ? 'border-[#C59B27]/40 bg-[#FFFFFF] shadow-sm'
                    : notif.is_read
                    ? 'border-[#1C1917]/8 bg-[#FFFFFF]/75 hover:bg-[#FFFFFF]'
                    : 'border-[#EBDDB8] bg-[#FFFFFF] shadow-xs hover:border-[#C59B27]/40'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {/* Unread status dot */}
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      notif.is_read ? 'bg-[#D6D3D1]' : 'bg-[#DC2626]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[14px] font-semibold leading-snug text-[#1C1917]">
                            {notif.title}
                          </p>
                          {!notif.is_read && (
                            <span className="shrink-0 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10.5px] font-semibold leading-none text-[#DC2626]">
                              New
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={
                          isExpanded
                            ? `Collapse notification: ${notif.title}`
                            : `Expand notification: ${notif.title}`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(notif);
                        }}
                        className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#57534E] transition-colors hover:bg-[#EFE9DA] hover:text-[#1C1917] focus-visible:outline-2 focus-visible:outline-[#C59B27]"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {isExpanded ? (
                      <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#1C1917]/90">
                        {notif.message}
                      </p>
                    ) : (
                      <p className="mt-1 line-clamp-1 text-[13px] leading-snug text-[#57534E]">
                        {notif.message}
                      </p>
                    )}

                    <p className="tabular-nums mt-1.5 text-[11.5px] font-normal text-[#57534E]/80">
                      {formatNotifTimestamp(notif.created_at)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
