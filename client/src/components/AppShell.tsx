import React, { useState } from 'react';
import {
  BedDouble,
  Bell,
  CheckCheck,
  CreditCard,
  DoorOpen,
  History,
  Plus,
  Receipt,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppTab, UserRole } from '../types/dorm';
import { AdminView } from '../views/AdminView';
import { BillingView } from '../views/BillingView';
import { CaretakerSettingsView } from '../views/CaretakerSettingsView';
import { MoveOutView } from '../views/MoveOutView';
import { OccupancyView } from '../views/OccupancyView';
import {
  HistoryTab,
  MyBillsTab,
  MyRoomTab,
} from '../views/PlaceholderTabs';
import { TenantSettingsView } from '../views/TenantSettingsView';

function getTabIcon(tab: AppTab) {
  switch (tab) {
    case 'Occupancy':
    case 'My Room':
      return BedDouble;
    case 'Billing':
    case 'My Bills':
      return CreditCard;
    case 'Move-Out':
      return DoorOpen;
    case 'Settings':
      return Settings;
    case 'History':
    default:
      return History;
  }
}

export const AppShell: React.FC = () => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    roleTabs,
    visibleNotifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);
  const [centerMenuOpen, setCenterMenuOpen] = useState(false);
  const [pendingAssignPicker, setPendingAssignPicker] = useState(false);
  const [pendingWalkInPayment, setPendingWalkInPayment] = useState(false);

  if (!currentUser) return null;

  const isStaff =
    currentUser.role === UserRole.OWNER || currentUser.role === UserRole.CARETAKER;

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Occupancy':
        return (
          <OccupancyView
            pendingAssignPicker={pendingAssignPicker}
            onConsumeAssignPicker={() => setPendingAssignPicker(false)}
          />
        );
      case 'Billing':
        return (
          <BillingView
            pendingWalkInPayment={pendingWalkInPayment}
            onConsumeWalkInPayment={() => setPendingWalkInPayment(false)}
          />
        );
      case 'Move-Out':
        return <MoveOutView />;
      case 'Settings':
        return currentUser.role === UserRole.OWNER ? (
          <AdminView />
        ) : currentUser.role === UserRole.CARETAKER ? (
          <CaretakerSettingsView />
        ) : (
          <TenantSettingsView />
        );
      case 'My Room':
        return <MyRoomTab />;
      case 'My Bills':
        return <MyBillsTab />;
      case 'History':
        return <HistoryTab />;
      default:
        return isStaff ? (
          <OccupancyView
            pendingAssignPicker={pendingAssignPicker}
            onConsumeAssignPicker={() => setPendingAssignPicker(false)}
          />
        ) : (
          <MyRoomTab />
        );
    }
  };

  const roleLabel =
    currentUser.role === UserRole.OWNER
      ? 'Owner'
      : currentUser.role === UserRole.CARETAKER
      ? 'Caretaker'
      : 'Tenant';

  return (
    <div className="relative flex h-full w-full bg-[#F6F3EA] print:block print:h-auto print:bg-white">
      {/* Desktop Sidebar Navigation (container query: only when the frame is wide) */}
      <aside
        aria-label="Primary Navigation"
        className="hidden @4xl:flex @4xl:w-64 @4xl:shrink-0 @4xl:flex-col @4xl:border-r @4xl:border-[#1C1917]/10 @4xl:bg-white print:hidden"
      >
        <div className="px-5 pt-5 pb-4">
          <span className="font-display block whitespace-nowrap text-[22px] font-semibold leading-none tracking-[-0.02em]">
            <span className="text-[#C59B27]">Ren</span>
            <span className="text-[#1C1917]">Tahanan</span>
          </span>
          <p className="mt-1.5 text-[13px] font-normal text-[#57534E]">
            {roleLabel} · {currentUser.first_name}
          </p>
        </div>

        <nav aria-label="Sections" className="flex-1 px-3">
          <ul className="space-y-1">
            {roleTabs.map((tab) => {
              const Icon = getTabIcon(tab);
              const isActive = activeTab === tab;
              return (
                <li key={tab}>
                  <button
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] transition-colors ${
                      isActive
                        ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
                        : 'font-medium text-[#57534E] hover:bg-[#EFE9DA] hover:text-[#1C1917]'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{tab}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {isStaff && (
          <div className="border-t border-[#1C1917]/10 px-3 py-3">
            <p className="px-3 pb-2 text-[12px] font-medium text-[#57534E]">Quick actions</p>
            <button
              type="button"
              onClick={() => {
                setActiveTab('Occupancy');
                setPendingAssignPicker(true);
              }}
              className="flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DA]"
            >
              <UserCheck className="h-[18px] w-[18px] shrink-0 text-[#1D63DC]" aria-hidden="true" />
              Assign Bed
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('Billing');
                setPendingWalkInPayment(true);
              }}
              className="mt-1 flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DA]"
            >
              <Receipt className="h-[18px] w-[18px] shrink-0 text-[#15803D]" aria-hidden="true" />
              Walk-In Payment
            </button>
          </div>
        )}
      </aside>

      {/* App column: header, content, mobile bottom nav */}
      <div className="relative flex h-full min-w-0 flex-1 flex-col">
      {/* Global Top Header (consistent across all roles & tabs) */}
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#1C1917]/10 bg-[#F6F3EA] px-4 pt-2 print:hidden">
        {/* Left side: Clean Two-Tone Wordmark (identical for all 3 roles) */}
        <span className="font-display shrink-0 whitespace-nowrap text-[22px] font-semibold leading-none tracking-[-0.02em] @4xl:hidden">
          <span className="text-[#C59B27]">Ren</span>
          <span className="text-[#1C1917]">Tahanan</span>
        </span>

        {/* Right side: Notification Bell Button Only */}
        <div className="relative flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            aria-label={`Notifications (${unreadNotificationCount} unread)`}
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1C1917] shadow-sm transition-transform active:scale-95"
          >
            <Bell className="h-4 w-4" />
            {unreadNotificationCount > 0 && (
              <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-semibold leading-none text-white">
                {unreadNotificationCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="no-scrollbar flex-1 overflow-y-auto px-4 pt-2 pb-28 @4xl:mx-auto @4xl:w-full @4xl:max-w-5xl @4xl:px-8 @4xl:pt-6 @4xl:pb-12 print:overflow-visible print:p-0">
        {renderTabContent()}
      </main>

      {/* Floating #FFFFFF Bottom Pill Navigation (mobile only) */}
      <nav
        aria-label="Primary Navigation"
        className="pointer-events-none absolute inset-x-0 bottom-4 z-30 px-4 @4xl:hidden print:hidden"
      >
        {currentUser.role === UserRole.OWNER || currentUser.role === UserRole.CARETAKER ? (
          <div className="pointer-events-auto relative z-30 mx-auto flex h-16 items-center justify-between rounded-full border border-[#1C1917]/5 bg-white px-2 shadow-md">
            {roleTabs.slice(0, 2).map((tab) => {
              const Icon = getTabIcon(tab);
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-1 min-w-0 flex-col items-center justify-center transition-colors ${
                    isActive
                      ? 'rounded-full bg-[#EBDDB8] px-2.5 py-1.5 font-semibold text-[#1C1917]'
                      : 'px-2 py-1.5 font-medium text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="mt-1 whitespace-nowrap text-[10px] leading-none">
                    {tab}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCenterMenuOpen((prev) => !prev)}
              aria-expanded={centerMenuOpen}
              aria-label="Quick Actions"
              className="mx-1 -mt-5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1C1917] text-white shadow-md ring-4 ring-[#F6F3EA] transition-transform active:scale-95"
            >
              <Plus className="h-5 w-5" />
            </button>

            {roleTabs.slice(2).map((tab) => {
              const Icon = getTabIcon(tab);
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-1 min-w-0 flex-col items-center justify-center transition-colors ${
                    isActive
                      ? 'rounded-full bg-[#EBDDB8] px-2.5 py-1.5 font-semibold text-[#1C1917]'
                      : 'px-2 py-1.5 font-medium text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="mt-1 whitespace-nowrap text-[10px] leading-none">
                    {tab}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className="pointer-events-auto mx-auto grid items-center gap-1 rounded-full border border-[#1C1917]/5 bg-[#FFFFFF] p-1.5 shadow-md"
            style={{
              gridTemplateColumns: `repeat(${roleTabs.length}, minmax(0, 1fr))`,
            }}
          >
            {roleTabs.map((tab) => {
              const Icon = getTabIcon(tab);
              const isActive = activeTab === tab;
              const label =
                tab === 'My Room' ? 'Room' : tab === 'My Bills' ? 'Bills' : tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex h-12 min-h-[48px] flex-col items-center justify-center rounded-full px-1 py-1 transition-colors ${
                    isActive
                      ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
                      : 'font-medium text-[#57534E] hover:bg-[#EFE9DA]/60 hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="mt-1 whitespace-nowrap text-[11px] leading-none tracking-[-0.01em]">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* 2-Option Bottom Center + Action Menu */}
      {centerMenuOpen && isStaff && (
        <>
          <div
            className="absolute inset-0 z-40 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setCenterMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-x-4 bottom-24 z-50 rounded-2xl border border-[#1C1917]/5 bg-[#FFFFFF] p-2 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setCenterMenuOpen(false);
                setActiveTab('Occupancy');
                setPendingAssignPicker(true);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-colors hover:bg-[#F6F3EA] active:scale-[0.99]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-[#1D63DC]">
                <UserCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#1C1917]">
                  Assign Bed
                </p>
                <p className="text-[13px] font-normal text-[#57534E]">
                  Check in a boarder to a vacant bed
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setCenterMenuOpen(false);
                setActiveTab('Billing');
                setPendingWalkInPayment(true);
              }}
              className="mt-1 flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-colors hover:bg-[#F6F3EA] active:scale-[0.99]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                <Receipt className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#1C1917]">
                  Walk-In Payment
                </p>
                <p className="text-[13px] font-normal text-[#57534E]">
                  Record cash payment and OR number
                </p>
              </div>
            </button>
          </div>
        </>
      )}

      {/* Slide-Over Notification Drawer */}
      {notifOpen && (
        <div className="absolute inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
          <div className="flex h-full w-[88%] max-w-[340px] flex-col bg-[#F6F3EA] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1C1917]/10 bg-[#F6F3EA] px-4 py-3">
              <div>
                <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                  Notifications
                </h2>
                <p className="tabular-nums text-[12px] font-normal text-[#57534E]">
                  {unreadNotificationCount} unread
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadNotificationCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    aria-label="Mark all notifications as read"
                    className="flex h-12 min-h-[48px] items-center gap-1 rounded-full bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#1C1917] shadow-xs"
                  >
                    <CheckCheck className="h-4 w-4" />
                    <span>Clear</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-full bg-[#FFFFFF] text-[#1C1917] shadow-xs"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto p-4">
              {visibleNotifications.length === 0 ? (
                <div className="rounded-2xl bg-[#FFFFFF] p-4 text-left text-[14px] text-[#57534E] shadow-xs">
                  You have no notifications right now.
                </div>
              ) : (
                visibleNotifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => markNotificationRead(notif.id)}
                    className={`w-full rounded-2xl p-4 text-left shadow-xs transition-colors ${
                      notif.is_read ? 'bg-[#FFFFFF]/75' : 'bg-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                        {notif.title}
                      </p>
                      {!notif.is_read && (
                        <span className="shrink-0 text-[12px] font-semibold text-[#DC2626]">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[14px] leading-snug text-[#57534E]">
                      {notif.message}
                    </p>
                    <p className="tabular-nums mt-2 text-[12px] font-normal text-[#57534E]/80">
                      {notif.created_at.slice(0, 10)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
