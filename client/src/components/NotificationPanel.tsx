/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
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
 * mobile bottom sheet. Category-colored dot marks unread items.
 */
export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  notifications,
  unreadCount,
  variant,
  onMarkRead,
  onMarkAllRead,
  onClose,
}) => {
  return (
    <div className="flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-[#1C1917]/10 bg-[#F6F3EA] shadow-2xl">
      {/* Panel header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1C1917]/10 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] shadow-xs">
            <Bell className="h-4 w-4 text-[#1C1917]" />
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
              className="flex h-11 min-h-[44px] items-center gap-1 rounded-full bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#1C1917] shadow-xs transition-colors hover:bg-[#EFE9DA]"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Clear</span>
            </button>
          )}
          {variant === 'sheet' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-full bg-[#FFFFFF] text-[#1C1917] shadow-xs"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Notification list */}
      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto p-3">
        {notifications.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] p-4 text-left text-[14px] text-[#57534E] shadow-xs">
            You have no notifications right now.
          </div>
        ) : (
          notifications.map((notif) => (
            <button
              key={notif.id}
              type="button"
              onClick={() => onMarkRead(notif.id)}
              aria-label={`${notif.title}. ${notif.is_read ? 'Read' : 'Unread'}. Mark as read.`}
              className={`w-full rounded-2xl p-3.5 text-left shadow-xs transition-colors ${
                notif.is_read ? 'bg-[#FFFFFF]/70' : 'bg-[#FFFFFF]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {/* Unread dot — not color-only; aria-label also states read state */}
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    notif.is_read ? 'bg-[#E7E5E4]' : 'bg-[#DC2626]'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[14px] font-semibold leading-snug text-[#1C1917]">
                      {notif.title}
                    </p>
                    {!notif.is_read && (
                      <span className="shrink-0 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10.5px] font-semibold text-[#DC2626]">
                        New
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-[#57534E]">
                    {notif.message}
                  </p>
                  <p className="tabular-nums mt-1.5 text-[11.5px] font-normal text-[#57534E]/80">
                    {formatNotifTimestamp(notif.created_at)}
                  </p>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
