import React, { useEffect, useRef, useState } from 'react';
import {
  BedDouble,
  Bell,
  CreditCard,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NotificationPanel } from './NotificationPanel';
import { TenantRulesGate } from './TenantRulesViews';
import { AppTab, UserRole } from '../types/dorm';
import { AdminView } from '../views/AdminView';
import { BillingView } from '../views/BillingView';
import { CaretakerSettingsView } from '../views/CaretakerSettingsView';
import { UsersView } from '../views/UsersView';
import { TenantHistoryView } from '../views/TenantHistoryView';
import { OccupancyView } from '../views/OccupancyView';
import {
  HistoryTab,
  MyBillsTab,
  MyRoomTab,
} from '../views/TenantTabs';
import { TenantSettingsView } from '../views/TenantSettingsView';

const RULES_ACCEPTED_KEY = 'rentahanan_rules_accepted_users';

// One-time rules acceptance persists per user in localStorage until real auth
// supplies `rulesAcknowledged` from the backend (ADR-008).
function loadRulesAcceptedUsers(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RULES_ACCEPTED_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function rememberRulesAccepted(userId: string): string[] {
  const next = Array.from(new Set([...loadRulesAcceptedUsers(), userId]));
  try {
    window.localStorage.setItem(RULES_ACCEPTED_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable (private mode): gate falls back to per-session
  }
  return next;
}

function getTabIcon(tab: AppTab) {
  switch (tab) {
    case 'Occupancy':
    case 'My Room':
      return BedDouble;
    case 'Billing':
    case 'My Bills':
      return CreditCard;
    case 'Boarders':
      return Users;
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
    deleteNotification,
    deleteAllNotifications,
    viewMode,
    selectedTenantForHistory,
    setSelectedTenantForHistory,
    isDemoMode,
    acknowledgeHouseRules,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingAssignPicker, setPendingAssignPicker] = useState(false);
  const [rulesAcceptedUserIds, setRulesAcceptedUserIds] = useState<string[]>(loadRulesAcceptedUsers);
  const [isNarrowViewport, setIsNarrowViewport] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handleChange = (e: MediaQueryListEvent) => setIsNarrowViewport(e.matches);
    setIsNarrowViewport(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const useNotifSheet = viewMode === 'mobile' || isNarrowViewport;

  const handleTabClick = (tab: AppTab) => {
    if (tab === 'Boarders' && activeTab === 'Boarders') {
      setSelectedTenantForHistory(null);
    }
    setActiveTab(tab);
  };

  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleScrollTop = () => {
      mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('rentahanan:scroll-top', handleScrollTop);
    return () => window.removeEventListener('rentahanan:scroll-top', handleScrollTop);
  }, []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  // Desktop sidebar preference persists across reloads.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('rentahanan_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('rentahanan_sidebar_collapsed', sidebarCollapsed ? '1' : '0');
    } catch {
      // Storage unavailable (private mode): preference resets on reload
    }
  }, [sidebarCollapsed]);

  // Escape closes notifications in both popover and sheet modes; outside click closes desktop popover.
  const notifAreaRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!notifOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);

    if (useNotifSheet) {
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
      };
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (notifAreaRef.current && !notifAreaRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen, useNotifSheet]);

  if (!currentUser) return null;

  if (
    currentUser.role === UserRole.TENANT &&
    (isDemoMode
      ? !rulesAcceptedUserIds.includes(currentUser.id)
      : currentUser.rulesAcknowledged === false)
  ) {
    return (
      <TenantRulesGate
        tenantName={currentUser.first_name}
        onAccept={() => {
          if (isDemoMode) {
            setRulesAcceptedUserIds(rememberRulesAccepted(currentUser.id));
          } else {
            void acknowledgeHouseRules();
          }
        }}
      />
    );
  }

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
          <BillingView />
        );
      case 'Boarders':
        return selectedTenantForHistory ? <TenantHistoryView /> : <UsersView />;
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
      {/* Desktop Sidebar Navigation (container query: scales down smoothly on compact/125% laptop widths) */}
      <aside
        id="app-sidebar"
        aria-label="Primary Navigation"
        className={`hidden @4xl:flex @4xl:shrink-0 @4xl:flex-col @4xl:border-r @4xl:border-[#1C1917]/10 @4xl:bg-white transition-[width] duration-200 print:hidden ${
          sidebarCollapsed ? '@4xl:w-20' : '@4xl:w-56 @6xl:w-64'
        }`}
      >
        <div
          className={`flex items-center gap-2 pt-5 pb-4 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <span className="block whitespace-nowrap text-[22px] font-semibold leading-none tracking-[-0.02em]">
                <span className="text-[#C59B27]">Ren</span>
                <span className="text-[#1C1917]">Tahanan</span>
              </span>
              <p className="mt-1.5 truncate text-[13px] font-normal text-[#57534E]">
                {roleLabel} · {currentUser.first_name}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            aria-controls="app-sidebar"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#EFE9DA] hover:text-[#1C1917]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav aria-label="Sections" className={`flex-1 ${sidebarCollapsed ? 'px-2' : 'px-3'}`}>
          <ul className="space-y-1">
            {roleTabs.map((tab) => {
              const Icon = getTabIcon(tab);
              const isActive = activeTab === tab;
              return (
                <li key={tab}>
                  <button
                    type="button"
                    onClick={() => handleTabClick(tab)}
                    aria-current={isActive ? 'page' : undefined}
                    title={sidebarCollapsed ? tab : undefined}
                    className={`flex h-12 w-full items-center rounded-xl text-left text-[15px] transition-colors ${
                      sidebarCollapsed ? 'justify-center' : 'gap-3 px-3'
                    } ${
                      isActive
                        ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
                        : 'font-medium text-[#57534E] hover:bg-[#EFE9DA] hover:text-[#1C1917]'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    <span className={sidebarCollapsed ? 'sr-only' : 'whitespace-nowrap'}>{tab}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {isStaff && (
          <div className={`border-t border-[#1C1917]/10 py-3 ${sidebarCollapsed ? 'px-2' : 'px-3'}`}>
            {!sidebarCollapsed && (
              <p className="px-3 pb-2 text-[12px] font-medium text-[#57534E]">Quick actions</p>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveTab('Occupancy');
                setPendingAssignPicker(true);
              }}
              title={sidebarCollapsed ? 'Assign Bed' : undefined}
              className={`flex h-11 w-full items-center rounded-xl text-left text-[14px] font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DA] ${
                sidebarCollapsed ? 'justify-center' : 'gap-2.5 px-3'
              }`}
            >
              <UserCheck className="h-[18px] w-[18px] shrink-0 text-[#1D63DC]" aria-hidden="true" />
              <span className={sidebarCollapsed ? 'sr-only' : undefined}>Assign Bed</span>
            </button>

          </div>
        )}
      </aside>

      {/* App column: header, content, mobile bottom nav */}
      <div className="relative flex h-full min-w-0 flex-1 flex-col">
      {/* Global Top Header (consistent across all roles & tabs) */}
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#1C1917]/10 bg-[#F6F3EA] px-[clamp(1rem,3vw,1.5rem)] print:hidden">
        {/* Left side: Clean Two-Tone Wordmark (hidden on desktop while the expanded sidebar shows it) */}
        <span
          className={`font-display shrink-0 whitespace-nowrap text-[22px] font-semibold leading-none tracking-[-0.02em] ${
            sidebarCollapsed ? '' : '@4xl:hidden'
          }`}
        >
          <span className="text-[#C59B27]">Ren</span>
          <span className="text-[#1C1917]">Tahanan</span>
        </span>

        {/* Right side: Notification Bell anchored top-right */}
        <div ref={notifAreaRef} className="relative ml-auto flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => setNotifOpen((open) => !open)}
            aria-label={`Notifications (${unreadNotificationCount} unread)`}
            aria-expanded={notifOpen}
            aria-haspopup="dialog"
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1C1917] shadow-sm transition-transform active:scale-95"
          >
            <Bell className="h-4 w-4" />
            {unreadNotificationCount > 0 && (
              <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-semibold leading-none text-white">
                {unreadNotificationCount}
              </span>
            )}
          </button>

          {/* Desktop: anchored popover dropping from the bell */}
          {notifOpen && !useNotifSheet && (
            <div
              role="dialog"
              aria-label="Notifications"
              className="anim-slide-down absolute right-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-2rem))]"
            >
              <NotificationPanel
                notifications={visibleNotifications}
                variant="popover"
                onMarkRead={markNotificationRead}
                onDelete={deleteNotification}
                onDeleteAll={deleteAllNotifications}
                onClose={() => setNotifOpen(false)}
              />
            </div>
          )}
        </div>
      </header>

      {/* Mobile / narrow viewport: full-screen notification shade */}
      {notifOpen && useNotifSheet && (
        <div className="absolute inset-0 z-50 flex h-full w-full flex-col bg-[#F6F3EA] anim-fade-in">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
            className="flex h-full w-full flex-col"
          >
            <NotificationPanel
              notifications={visibleNotifications}
              variant="sheet"
              onMarkRead={markNotificationRead}
              onDelete={deleteNotification}
              onDeleteAll={deleteAllNotifications}
              onClose={() => setNotifOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Scrollable Content — fluid width & gutters across 100%/125%/150% scaling and ultrawide */}
      <main
        ref={mainRef}
        className="no-scrollbar min-h-0 flex-1 overflow-y-auto scroll-pb-40 px-[clamp(1rem,3vw,2.5rem)] pt-2 @4xl:mx-auto @4xl:w-full @4xl:max-w-[1200px] @4xl:scroll-pb-12 @4xl:px-[clamp(1.25rem,3.5vw,3.5rem)] @4xl:pt-5 print:overflow-visible print:p-0"
      >
        <div
          key={activeTab}
          className="anim-fade-up min-h-full pb-[calc(10rem+env(safe-area-inset-bottom))] @4xl:pb-12 print:pb-0"
        >
          {renderTabContent()}
        </div>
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
                  onClick={() => handleTabClick(tab)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[48px] flex-1 min-w-0 flex-col items-center justify-center transition-colors ${
                    isActive
                      ? 'rounded-full bg-[#EBDDB8] px-2.5 py-1.5 font-semibold text-[#1C1917]'
                      : 'px-2 py-1.5 font-medium text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="mt-1 whitespace-nowrap text-[11px] leading-none">
                    {tab}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setActiveTab('Occupancy');
                setPendingAssignPicker(true);
              }}
              aria-label="Assign Bed"
              title="Assign Bed"
              className="mx-1 flex min-h-[48px] shrink-0 flex-col items-center justify-center px-1 text-[#1C1917] transition-transform active:scale-95"
            >
              <span className="-mt-6 flex h-11 w-11 items-center justify-center rounded-full bg-[#1C1917] text-white shadow-md ring-4 ring-[#F6F3EA]">
                <Plus className="h-5 w-5" />
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-semibold leading-none text-[#1C1917]">
                Assign
              </span>
            </button>

            {roleTabs.slice(2).map((tab) => {
              const Icon = getTabIcon(tab);
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleTabClick(tab)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[48px] flex-1 min-w-0 flex-col items-center justify-center transition-colors ${
                    isActive
                      ? 'rounded-full bg-[#EBDDB8] px-2.5 py-1.5 font-semibold text-[#1C1917]'
                      : 'px-2 py-1.5 font-medium text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="mt-1 whitespace-nowrap text-[11px] leading-none">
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
      </div>
    </div>
  );
};
