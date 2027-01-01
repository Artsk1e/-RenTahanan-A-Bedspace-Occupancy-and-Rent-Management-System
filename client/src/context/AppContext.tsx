import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BUNDLED_UTILITY_FEE,
  SEED_ACTIVITY_LOGS,
  SEED_BEDS,
  SEED_BILLING_STATEMENTS,
  SEED_CONTRACTS,
  SEED_NOTIFICATIONS,
  SEED_PAYMENTS,
  SEED_ROOMS,
  SEED_TENANTS,
  SEED_USERS,
} from '../data/seedData';
import {
  ActivityLog,
  AppNotification,
  AppRoute,
  AppTab,
  Bed,
  BedStatus,
  BillingStatement,
  BillingStatus,
  Contract,
  Payment,
  Room,
  RoomStatus,
  RoomType,
  Tenant,
  TenantStatus,
  User,
  UserRole,
} from '../types/dorm';

export const CURRENT_DEMO_DATE = '2026-11-26';

export type ViewMode = 'mobile' | 'desktop';

const VIEW_MODE_STORAGE_KEY = 'rentahanan_view_mode';

function loadViewMode(): ViewMode {
  try {
    return window.localStorage.getItem(VIEW_MODE_STORAGE_KEY) === 'mobile'
      ? 'mobile'
      : 'desktop';
  } catch {
    return 'desktop';
  }
}

export interface SignupPayload {
  first_name: string;
  last_name: string;
  username: string;
  contact_number: string;
  emergency_contact: string;
  password: string;
}

export interface SignupResult {
  ok: boolean;
  error?: string;
  flaggedTenant?: Tenant;
}

export interface AssignBedContractPayload {
  bed_id: string;
  mode?: 'PENDING';
  tenant_id: string;
  start_date: string;
  end_date: string | null;
  monthly_rate: number;
  advance_rent_paid: number;
  deposit_paid: number;
  signature_base64: string;
}

export interface AssignBedContractResult {
  ok: boolean;
  error?: string;
  flaggedTenant?: Tenant;
}

export interface CashPaymentPayload {
  billing_statement_id: string | null;
  tenant_id: string;
  bed_code: string;
  amount_paid: number;
  or_number: string;
  payment_date: string;
  remarks: string;
  signature_verified: boolean;
}

export interface CashPaymentResult {
  ok: boolean;
  error?: string;
  payment?: Payment;
  statement?: BillingStatement | null;
  tenant?: Tenant;
  remainingBalance?: number;
}

export interface MoveOutResult {
  ok: boolean;
  error?: string;
  refundAmount?: number;
  remainingDebt?: number;
  newStatus?: TenantStatus;
}

export interface AddStaffPayload {
  username: string;
  password: string;
  role: UserRole.OWNER | UserRole.CARETAKER;
  first_name?: string;
  last_name?: string;
  contact_number?: string;
}

export interface CreateRoomPayload {
  room_number: string;
  floor_level: 2 | 3;
  type: RoomType;
  monthly_rate: number;
}

export interface AdminActionResult {
  ok: boolean;
  error?: string;
}

export interface AdvanceRentPaymentPayload {
  tenant_id: string;
  months_count: number;
  or_number: string;
  payment_date?: string;
  signature_verified: boolean;
  remarks?: string;
}

export interface AdvanceRentPaymentResult {
  ok: boolean;
  error?: string;
  payment?: Payment;
  coveredMonths?: string[];
  coveredUntil?: string;
  nextUnpaidMonth?: string;
  nextDueDate?: string;
  remainingBalance?: number;
}

interface AppContextValue {
  route: AppRoute;
  navigate: (to: AppRoute, options?: { replace?: boolean }) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  currentUser: User | null;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  users: User[];
  rooms: Room[];
  beds: Bed[];
  tenants: Tenant[];
  contracts: Contract[];
  billingStatements: BillingStatement[];
  payments: Payment[];
  notifications: AppNotification[];
  visibleNotifications: AppNotification[];
  unreadNotificationCount: number;
  activityLogs: ActivityLog[];
  roleLabel: string;
  roleTabs: AppTab[];
  totalUnpaidBalances: number;
  selectedTenantForHistory: Tenant | null;
  setSelectedTenantForHistory: (tenant: Tenant | null) => void;
  login: (identifier: string, password: string) => { ok: boolean; error?: string };
  quickDemoLogin: (role: UserRole) => void;
  registerBoarder: (payload: SignupPayload) => SignupResult;
  checkFlaggedDebt: (firstName: string, lastName: string, contactNumber?: string) => Tenant | undefined;
  logout: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  deleteAllNotifications: () => void;
  updateRoomStatus: (roomId: string, status: RoomStatus) => void;
  toggleBedAvailability: (bedId: string) => void;
  assignBedWithContract: (payload: AssignBedContractPayload) => AssignBedContractResult;
  generateMonthlyBills: () => { createdCount: number; billingMonth: string };
  previewNextBillingCycle: () => {
    billingMonth: string;
    dueDate: string;
    pendingCount: number;
    skippedCount: number;
    totalAmount: number;
    complete: boolean;
  };
  checkOverdueBills: () => { markedCount: number; warnedCount: number };
  recordCashPayment: (payload: CashPaymentPayload) => CashPaymentResult;
  recordAdvanceRentPayment: (input: AdvanceRentPaymentPayload) => AdvanceRentPaymentResult;
  nextSuggestedOrNumber: string;
  getTenantUnpaidTotal: (tenantId: string) => number;
  processNormalMoveOut: (tenantId: string) => MoveOutResult;
  processForcedMoveOut: (tenantId: string, reason?: string) => MoveOutResult;
  settleFlaggedDebt: (tenantId: string) => void;
  addStaffAccount: (payload: AddStaffPayload) => { ok: boolean; error?: string };
  resetUserPassword: (userId: string, newPassword: string) => { ok: boolean; error?: string };
  changeOwnPassword: (currentPassword: string, newPassword: string) => { ok: boolean; error?: string };
  updateRoomRate: (roomId: string, monthlyRate: number) => void;
  updateRoomRatesByType: (
    rates: {
      quad: number;
      double: number;
      single: number;
      applyToActiveContracts?: boolean;
    },
    applyToActiveContracts?: boolean
  ) => AdminActionResult;
  deleteTenantAccount: (userId: string) => AdminActionResult;
  createRoom: (payload: CreateRoomPayload) => AdminActionResult;
  deleteRoom: (roomId: string) => AdminActionResult;
  createBedSlot: (roomId: string) => AdminActionResult & { bedCode?: string };
  deleteBedSlot: (bedId: string) => AdminActionResult;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function parseRouteFromPath(pathname: string): AppRoute {
  if (pathname === '/login') return '/login';
  if (pathname === '/signup') return '/signup';
  if (pathname === '/app') return '/app';
  return '/';
}

function getTabsForRole(role: UserRole): AppTab[] {
  switch (role) {
    case UserRole.OWNER:
      return ['Occupancy', 'Billing', 'Boarders', 'Settings'];
    case UserRole.CARETAKER:
      return ['Occupancy', 'Billing', 'Boarders', 'Settings'];
    case UserRole.TENANT:
    default:
      return ['My Room', 'My Bills', 'History', 'Settings'];
  }
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

function addMonthsToDate(isoDate: string, monthsToAdd: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + monthsToAdd, d));
  return date.toISOString().slice(0, 10);
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((to - from) / (1000 * 60 * 60 * 24));
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function parseBillingMonth(label: string): { year: number; monthIndex: number } | null {
  const parts = label.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const monthIndex = MONTH_NAMES.findIndex(
    (m) => m.toLowerCase() === parts[0].toLowerCase()
  );
  const year = Number(parts[1]);
  if (monthIndex < 0 || !Number.isInteger(year)) return null;
  return { year, monthIndex };
}

function buildBillingCycle(year: number, monthIndex: number): { label: string; dueDate: string } {
  const monthNumber = String(monthIndex + 1).padStart(2, '0');
  return {
    label: `${MONTH_NAMES[monthIndex]} ${year}`,
    dueDate: `${year}-${monthNumber}-15`,
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRouteFromPath(window.location.pathname) : '/'
  );
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('Occupancy');
  const [viewMode, setViewModeState] = useState<ViewMode>(loadViewMode);

  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const [users, setUsers] = useState<User[]>(SEED_USERS);
  const [rooms, setRooms] = useState<Room[]>(SEED_ROOMS);
  const [beds, setBeds] = useState<Bed[]>(SEED_BEDS);
  const [tenants, setTenants] = useState<Tenant[]>(SEED_TENANTS);
  const [contracts, setContracts] = useState<Contract[]>(SEED_CONTRACTS);
  const [billingStatements, setBillingStatements] = useState<BillingStatement[]>(SEED_BILLING_STATEMENTS);
  const [payments, setPayments] = useState<Payment[]>(SEED_PAYMENTS);
  const [notifications, setNotifications] = useState<AppNotification[]>(SEED_NOTIFICATIONS);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(SEED_ACTIVITY_LOGS);
  const [selectedTenantForHistory, setSelectedTenantForHistory] = useState<Tenant | null>(null);
  const [dormBillingCycle, setDormBillingCycle] = useState<{ year: number; monthIndex: number }>(() => {
    const [demoYear, demoMonth] = CURRENT_DEMO_DATE.split('-').map(Number);
    return { year: demoYear, monthIndex: demoMonth - 1 };
  });

  const navigate = useCallback((to: AppRoute, options?: { replace?: boolean }) => {
    setRoute(to);
    if (typeof window !== 'undefined' && window.location.pathname !== to) {
      if (options?.replace) {
        window.history.replaceState({}, '', to);
      } else {
        window.history.pushState({}, '', to);
      }
    }
  }, []);

  const requireRole = useCallback(
    (allowed: UserRole[]): boolean =>
      Boolean(currentUser && allowed.includes(currentUser.role)),
    [currentUser]
  );

  useEffect(() => {
    const handlePopState = () => {
      const next = parseRouteFromPath(window.location.pathname);
      setRoute(next);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (route === '/app' && !currentUser) {
      navigate('/login', { replace: true });
    } else if (currentUser && (route === '/' || route === '/login' || route === '/signup')) {
      navigate('/app', { replace: true });
    }
  }, [route, currentUser, navigate]);

  const appendLog = useCallback(
    (
      action: string,
      entity_type: string,
      old_value: string,
      new_value: string,
      details: string,
      overrideRole?: UserRole,
      overrideLabel?: string,
      meta?: Pick<ActivityLog, 'or_number' | 'amount' | 'tenant_id' | 'bed_code'>
    ) => {
      const role = overrideRole ?? currentUser?.role ?? UserRole.OWNER;
      const actor_label =
        overrideLabel ??
        (role === UserRole.OWNER
          ? 'Owner'
          : role === UserRole.CARETAKER
          ? 'Caretaker'
          : currentUser?.first_name ?? 'Boarder');

      setActivityLogs((prev) => [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          actor_role: role,
          actor_label,
          action,
          entity_type,
          old_value,
          new_value,
          details,
          created_at: `${CURRENT_DEMO_DATE}T${new Date().toISOString().slice(11)}`,
          ...meta,
        },
        ...prev,
      ]);
    },
    [currentUser]
  );

  const checkFlaggedDebt = useCallback(
    (firstName: string, lastName: string, contactNumber?: string): Tenant | undefined => {
      const f = firstName.trim().toLowerCase();
      const l = lastName.trim().toLowerCase();
      const phone = contactNumber ? normalizePhone(contactNumber) : '';
      return tenants.find((t) => {
        if (t.status !== TenantStatus.FLAGGED_DEBT) return false;
        const nameMatch =
          f.length > 0 &&
          l.length > 0 &&
          t.first_name.toLowerCase() === f &&
          t.last_name.toLowerCase() === l;
        const phoneMatch = phone.length >= 7 && normalizePhone(t.contact_number) === phone;
        return nameMatch || phoneMatch;
      });
    },
    [tenants]
  );

  const login = useCallback(
    (identifier: string, password: string): { ok: boolean; error?: string } => {
      const cleanId = identifier.trim().toLowerCase();
      if (!cleanId || !password) {
        return { ok: false, error: 'Please enter both your username/email and password.' };
      }

      const matched = users.find(
        (u) => u.username.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId
      );

      if (!matched || matched.password !== password) {
        return { ok: false, error: 'Invalid credentials. Try Quick Demo Access below.' };
      }

      const flagged = tenants.find(
        (t) => t.user_id === matched.id && t.status === TenantStatus.FLAGGED_DEBT
      );
      if (flagged) {
        return {
          ok: false,
          error: `Account blocked due to unsettled dorm balance (₱${flagged.unpaid_balance.toLocaleString()}).`,
        };
      }

      setCurrentUser(matched);
      setActiveTab(matched.role === UserRole.TENANT ? 'My Room' : 'Occupancy');
      navigate('/app');
      return { ok: true };
    },
    [users, tenants, navigate]
  );

  const quickDemoLogin = useCallback(
    (role: UserRole) => {
      const demoUser = users.find((u) => u.role === role);
      if (!demoUser) return;
      setCurrentUser(demoUser);
      setActiveTab(role === UserRole.TENANT ? 'My Room' : 'Occupancy');
      navigate('/app');
    },
    [users, navigate]
  );

  const registerBoarder = useCallback(
    (payload: SignupPayload): SignupResult => {
      const flagged = checkFlaggedDebt(
        payload.first_name,
        payload.last_name,
        payload.contact_number
      );

      if (flagged) {
        return {
          ok: false,
          flaggedTenant: flagged,
          error: `Registration blocked: ${flagged.first_name} ${flagged.last_name} has an unsettled balance of ₱${flagged.unpaid_balance.toLocaleString()}.`,
        };
      }

      const cleanUsername = payload.username.trim().toLowerCase();
      if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return {
          ok: false,
          error: 'That username is already taken. Please choose another.',
        };
      }

      const trimmedPassword = payload.password.trim();
      if (trimmedPassword.length < 6) {
        return {
          ok: false,
          error: 'Password must be at least 6 characters long.',
        };
      }

      const now = new Date().toISOString();
      const newUserId = `usr-tenant-${Date.now()}`;
      const newTenantId = `ten-${Date.now()}`;

      const newUser: User = {
        id: newUserId,
        username: payload.username.trim(),
        email: `${cleanUsername}@boarder.rentahanan.ph`,
        password: trimmedPassword,
        role: UserRole.TENANT,
        first_name: payload.first_name.trim(),
        last_name: payload.last_name.trim(),
        contact_number: payload.contact_number.trim(),
        created_at: now,
      };

      const newTenant: Tenant = {
        id: newTenantId,
        user_id: newUserId,
        first_name: payload.first_name.trim(),
        last_name: payload.last_name.trim(),
        contact_number: payload.contact_number.trim(),
        emergency_contact: payload.emergency_contact.trim(),
        bed_id: null,
        status: TenantStatus.ACTIVE,
        unpaid_balance: 0,
        overdue_warning_count: 0,
        eviction_eligible_date: null,
        registered_at: now,
      };

      const staffAlert: AppNotification = {
        id: `notif-${Date.now()}-staff`,
        target_roles: [UserRole.OWNER, UserRole.CARETAKER],
        title: 'New Boarder Registration',
        message: `${newTenant.first_name} ${newTenant.last_name} created a boarder account and awaits on-site bed assignment and contract signing.`,
        category: 'SIGNUP',
        is_read: false,
        created_at: now,
      };

      const tenantWelcome: AppNotification = {
        id: `notif-${Date.now()}-tenant`,
        target_roles: [UserRole.TENANT],
        target_user_id: newUserId,
        title: 'Welcome to Evelyn Lady’s Dormitory',
        message:
          'Your account is active. Please visit the dormitory desk for on-site bed assignment and contract signing.',
        category: 'SYSTEM',
        is_read: false,
        created_at: now,
      };

      setUsers((prev) => [...prev, newUser]);
      setTenants((prev) => [newTenant, ...prev]);
      setNotifications((prev) => [staffAlert, tenantWelcome, ...prev]);
      appendLog(
        'Boarder Self-Registered',
        'Tenant',
        'NEW',
        'ACTIVE (Unassigned)',
        `${newTenant.first_name} ${newTenant.last_name} registered online (pending on-site bed assignment).`,
        UserRole.TENANT,
        newTenant.first_name
      );

      // Demo bridge: signup carries the rules acknowledgment (spec: signup is the
      // contract form's front page) — mark accepted so AppShell's gate doesn't fire.
      // shortcut: key + shape duplicated from AppShell.tsx until real auth returns rulesAcknowledged
      try {
        const parsed: unknown = JSON.parse(
          window.localStorage.getItem('rentahanan_rules_accepted_users') ?? '[]'
        );
        const accepted = Array.isArray(parsed)
          ? parsed.filter((id): id is string => typeof id === 'string')
          : [];
        window.localStorage.setItem(
          'rentahanan_rules_accepted_users',
          JSON.stringify(Array.from(new Set([...accepted, newUserId])))
        );
      } catch {
        // Storage unavailable (private mode): gate falls back to per-session
      }

      setCurrentUser(newUser);
      setActiveTab('My Room');
      navigate('/app');

      return { ok: true };
    },
    [checkFlaggedDebt, users, navigate, appendLog]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setSelectedTenantForHistory(null);
    navigate('/login');
  }, [navigate]);

  const visibleNotifications = useMemo(() => {
    if (!currentUser) return [];
    return notifications.filter((n) => {
      if (!n.target_roles.includes(currentUser.role)) return false;
      if (currentUser.role === UserRole.TENANT && n.target_user_id) {
        return n.target_user_id === currentUser.id;
      }
      return true;
    });
  }, [notifications, currentUser]);

  const unreadNotificationCount = useMemo(
    () => visibleNotifications.filter((n) => !n.is_read).length,
    [visibleNotifications]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => {
        if (!n.target_roles.includes(currentUser.role)) return n;
        if (currentUser.role === UserRole.TENANT && n.target_user_id && n.target_user_id !== currentUser.id) {
          return n;
        }
        return { ...n, is_read: true };
      })
    );
  }, [currentUser]);

  const deleteNotification = useCallback(
    (id: string) => {
      if (!currentUser) return;
      setNotifications((prev) =>
        prev.flatMap((n) => {
          if (n.id !== id) return [n];
          const isVisible =
            n.target_roles.includes(currentUser.role) &&
            (currentUser.role !== UserRole.TENANT || !n.target_user_id || n.target_user_id === currentUser.id);
          if (!isVisible) return [n];
          if (n.target_roles.length > 1 && !n.target_user_id) {
            const remainingRoles = n.target_roles.filter((r) => r !== currentUser.role);
            return remainingRoles.length > 0 ? [{ ...n, target_roles: remainingRoles }] : [];
          }
          return [];
        })
      );
    },
    [currentUser]
  );

  const deleteAllNotifications = useCallback(() => {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.flatMap((n) => {
        const isVisible =
          n.target_roles.includes(currentUser.role) &&
          (currentUser.role !== UserRole.TENANT || !n.target_user_id || n.target_user_id === currentUser.id);
        if (!isVisible) return [n];
        if (n.target_roles.length > 1 && !n.target_user_id) {
          const remainingRoles = n.target_roles.filter((r) => r !== currentUser.role);
          return remainingRoles.length > 0 ? [{ ...n, target_roles: remainingRoles }] : [];
        }
        return [];
      })
    );
  }, [currentUser]);

  const updateRoomStatus = useCallback(
    (roomId: string, status: RoomStatus) => {
      if (!requireRole([UserRole.OWNER, UserRole.CARETAKER])) return;
      const targetRoom = rooms.find((r) => r.id === roomId);
      if (!targetRoom) return;
      const prevStatus = targetRoom.status;

      setRooms((prev) => prev.map((r) => (r.id === roomId ? { ...r, status } : r)));

      setBeds((prev) =>
        prev.map((b) => {
          if (b.room_id !== roomId) return b;
          if (status !== RoomStatus.ACTIVE && b.status === BedStatus.VACANT) {
            return { ...b, status: BedStatus.UNAVAILABLE };
          }
          if (status === RoomStatus.ACTIVE && b.status === BedStatus.UNAVAILABLE && !b.tenant_id) {
            return { ...b, status: BedStatus.VACANT };
          }
          return b;
        })
      );

      appendLog(
        'Updated Room Status',
        'Room',
        prevStatus,
        status,
        `Room ${targetRoom.room_number} status changed from ${prevStatus} to ${status}.`
      );
    },
    [requireRole, rooms, appendLog]
  );

  const toggleBedAvailability = useCallback(
    (bedId: string) => {
      if (!requireRole([UserRole.OWNER, UserRole.CARETAKER])) return;
      const bed = beds.find((b) => b.id === bedId);
      if (!bed || bed.tenant_id) return;
      const prevStatus = bed.status;
      const nextStatus =
        bed.status === BedStatus.UNAVAILABLE ? BedStatus.VACANT : BedStatus.UNAVAILABLE;

      setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, status: nextStatus } : b)));

      appendLog(
        'Updated Bed Availability',
        'Bed',
        prevStatus,
        nextStatus,
        `Bed ${bed.bed_code} changed from ${prevStatus} to ${nextStatus}.`
      );
    },
    [requireRole, beds, appendLog]
  );

  const assignBedWithContract = useCallback(
    (payload: AssignBedContractPayload): AssignBedContractResult => {
      if (!requireRole([UserRole.OWNER, UserRole.CARETAKER])) {
        return { ok: false, error: 'Only staff can assign beds and contracts.' };
      }
      const targetBed = beds.find((b) => b.id === payload.bed_id);
      if (!targetBed) {
        return { ok: false, error: 'Selected bed could not be found.' };
      }

      // FR-01.5 Anti-double-booking check on Bed
      const bedHasActiveContract = contracts.some(
        (c) => c.bed_id === targetBed.id && c.status === 'ACTIVE'
      );
      if (targetBed.status !== BedStatus.VACANT || bedHasActiveContract) {
        return {
          ok: false,
          error: `Double-booking blocked: Bed ${targetBed.bed_code} already has an ACTIVE contract.`,
        };
      }

      if (!payload.signature_base64) {
        return { ok: false, error: 'Tenant touch signature is required before saving.' };
      }

      const now = new Date().toISOString();
      const assignedTenant = tenants.find((t) => t.id === payload.tenant_id);
      if (!assignedTenant) {
        return { ok: false, error: 'Please select an unassigned ACTIVE boarder.' };
      }

      // FR-01.5 Anti-double-booking check on Tenant
      const tenantHasActiveContract = contracts.some(
        (c) => c.tenant_id === assignedTenant.id && c.status === 'ACTIVE'
      );
      if (assignedTenant.bed_id || tenantHasActiveContract) {
        return {
          ok: false,
          error: `Double-booking blocked: ${assignedTenant.first_name} ${assignedTenant.last_name} already holds an ACTIVE contract.`,
        };
      }

      setTenants((prev) =>
        prev.map((t) =>
          t.id === assignedTenant.id
            ? { ...t, bed_id: targetBed.id, status: TenantStatus.ACTIVE }
            : t
        )
      );

      setBeds((prev) =>
        prev.map((b) =>
          b.id === targetBed.id
            ? { ...b, status: BedStatus.OCCUPIED, tenant_id: assignedTenant.id }
            : b
        )
      );

      const newContract: Contract = {
        id: `ctr-${Date.now()}`,
        tenant_id: assignedTenant.id,
        bed_id: targetBed.id,
        created_by_user_id: currentUser?.id ?? 'usr-owner-1',
        monthly_rate: payload.monthly_rate,
        advance_rent_paid: payload.advance_rent_paid,
        deposit_paid: payload.deposit_paid,
        start_date: payload.start_date,
        end_date: payload.end_date,
        signature_base64: payload.signature_base64,
        status: 'ACTIVE',
      };
      setContracts((prev) => [newContract, ...prev]);

      if (assignedTenant.user_id) {
        const room = rooms.find((r) => r.id === targetBed.room_id);
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            target_roles: [UserRole.TENANT],
            target_user_id: assignedTenant!.user_id ?? undefined,
            title: `Bed ${targetBed.bed_code} Assigned`,
            message: `Your on-site contract for Room ${room?.room_number ?? ''} (Bed ${targetBed.bed_code}) is now active.`,
            category: 'SYSTEM',
            is_read: false,
            created_at: now,
          },
          ...prev,
        ]);
      }

      appendLog(
        'Assigned Bed & Contract',
        'Contract',
        'VACANT',
        `OCCUPIED (${targetBed.bed_code})`,
        `Assigned ${assignedTenant.first_name} ${assignedTenant.last_name} to Bed ${targetBed.bed_code} (₱${payload.monthly_rate.toLocaleString()}/mo).`,
        undefined,
        undefined,
        { tenant_id: assignedTenant.id, bed_code: targetBed.bed_code }
      );

      return { ok: true };
    },
    [requireRole, beds, contracts, tenants, rooms, currentUser, appendLog]
  );

  // Shared computation so preview and generation never disagree.
  // Anchored to dormBillingCycle so one tenant paying advance rent never skips
  // intermediate months for the rest of the dormitory.
  const computeNextBillingTarget = useCallback(() => {
    const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');

    let cursorYear = dormBillingCycle.year;
    let cursorMonthIndex = dormBillingCycle.monthIndex;
    let targetCycle = buildBillingCycle(cursorYear, cursorMonthIndex);

    if (activeContracts.length > 0) {
      for (let step = 0; step < 24; step += 1) {
        const hasUnbilled = activeContracts.some(
          (c) =>
            !billingStatements.some(
              (b) => b.contract_id === c.id && b.billing_month === targetCycle.label
            )
        );
        if (hasUnbilled) break;
        cursorMonthIndex += 1;
        if (cursorMonthIndex >= 12) {
          cursorMonthIndex = 0;
          cursorYear += 1;
        }
        targetCycle = buildBillingCycle(cursorYear, cursorMonthIndex);
      }
    }

    const pending = activeContracts.filter(
      (c) =>
        !billingStatements.some(
          (b) => b.contract_id === c.id && b.billing_month === targetCycle.label
        )
    );

    return { targetCycle, targetYear: cursorYear, targetMonthIndex: cursorMonthIndex, pending };
  }, [contracts, billingStatements, dormBillingCycle]);

  // Failsafe preview: what "Start New Month" would do, without doing it.
  const previewNextBillingCycle = useCallback(() => {
    const { targetCycle, pending } = computeNextBillingTarget();
    const activeCount = contracts.filter((c) => c.status === 'ACTIVE').length;
    const skippedCount = Math.max(0, activeCount - pending.length);
    return {
      billingMonth: targetCycle.label,
      dueDate: targetCycle.dueDate,
      pendingCount: pending.length,
      skippedCount,
      totalAmount: pending.reduce(
        (sum, c) => sum + c.monthly_rate + BUNDLED_UTILITY_FEE,
        0
      ),
      complete: pending.length === 0,
    };
  }, [computeNextBillingTarget, contracts]);

  const generateMonthlyBills = useCallback(() => {
    const { targetCycle, targetYear, targetMonthIndex } = computeNextBillingTarget();
    if (!requireRole([UserRole.OWNER, UserRole.CARETAKER])) {
      return { createdCount: 0, billingMonth: targetCycle.label };
    }
    const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');

    const newStatements: BillingStatement[] = [];
    const addedBalances = new Map<string, number>();
    const newNotifications: AppNotification[] = [];
    const now = new Date().toISOString();

    activeContracts.forEach((ctr, idx) => {
      const exists = billingStatements.some(
        (b) => b.contract_id === ctr.id && b.billing_month === targetCycle.label
      );
      if (exists) return;

      const bed = beds.find((b) => b.id === ctr.bed_id);
      if (!bed) return;

      const baseRent = ctr.monthly_rate;
      const bundledUtilities = 0;
      const amountDue = baseRent;

      newStatements.push({
        id: `bill-${Date.now()}-${idx}`,
        contract_id: ctr.id,
        tenant_id: ctr.tenant_id,
        bed_code: bed.bed_code,
        billing_month: targetCycle.label,
        base_rent: baseRent,
        bundled_utilities: bundledUtilities,
        amount_due: amountDue,
        amount_paid: 0,
        due_date: targetCycle.dueDate,
        overdue_warning_count: 0,
        last_warning_at: null,
        eviction_eligible_date: null,
        status: BillingStatus.UNPAID,
      });

      addedBalances.set(ctr.tenant_id, (addedBalances.get(ctr.tenant_id) ?? 0) + amountDue);

      const tenant = tenants.find((t) => t.id === ctr.tenant_id);
      if (tenant?.user_id) {
        newNotifications.push({
          id: `notif-bill-${Date.now()}-${idx}`,
          target_roles: [UserRole.TENANT],
          target_user_id: tenant.user_id,
          title: `${targetCycle.label} Statement Ready`,
          message: `Bed ${bed.bed_code} statement of ₱${amountDue.toLocaleString()} (bundled utilities included) is due on ${targetCycle.dueDate}.`,
          category: 'PAYMENT',
          is_read: false,
          created_at: now,
        });
      }
    });

    if (newStatements.length > 0) {
      setBillingStatements((prev) => [...newStatements, ...prev]);
      setTenants((prev) =>
        prev.map((t) => {
          const added = addedBalances.get(t.id);
          return added ? { ...t, unpaid_balance: t.unpaid_balance + added } : t;
        })
      );
      if (newNotifications.length > 0) {
        setNotifications((prev) => [...newNotifications, ...prev]);
      }

      const nextMonthIndex = (targetMonthIndex + 1) % 12;
      const nextYear = targetYear + (targetMonthIndex === 11 ? 1 : 0);
      setDormBillingCycle({ year: nextYear, monthIndex: nextMonthIndex });

      appendLog(
        'Generated Monthly Bills',
        'BillingStatement',
        'UNBILLED',
        `${newStatements.length} UNPAID (${targetCycle.label})`,
        `Generated ${newStatements.length} UNPAID statements for ${targetCycle.label} (flat rate, bundled utilities included) and notified tenants.`,
        undefined,
        undefined,
        { amount: newStatements.reduce((sum, b) => sum + b.amount_due, 0) }
      );
    }

    return {
      createdCount: newStatements.length,
      billingMonth: targetCycle.label,
    };
  }, [requireRole, contracts, billingStatements, beds, tenants, appendLog, computeNextBillingTarget]);

  const runOverdueCheck = useCallback(
    (manual: boolean) => {
      const pastDueUnpaid = billingStatements.filter(
        (b) => b.status === BillingStatus.UNPAID && b.due_date < CURRENT_DEMO_DATE
      );
      const weeklyWarningDue = billingStatements.filter(
        (b) =>
          b.status === BillingStatus.OVERDUE &&
          (!b.last_warning_at || daysBetween(b.last_warning_at, CURRENT_DEMO_DATE) >= 7)
      );

      if (pastDueUnpaid.length === 0 && weeklyWarningDue.length === 0) {
        return { markedCount: 0, warnedCount: 0 };
      }

      const newlyOverdueIds = new Set(pastDueUnpaid.map((b) => b.id));
      const weeklyWarnIds = new Set(weeklyWarningDue.map((b) => b.id));
      const tenantUpdates = new Map<string, { increment: number; evictionDate: string }>();
      const affectedBedCodes = new Set<string>();

      [...pastDueUnpaid, ...weeklyWarningDue].forEach((b) => {
        affectedBedCodes.add(b.bed_code);
        const evictionDate = b.eviction_eligible_date ?? addMonthsToDate(b.due_date, 3);
        const prev = tenantUpdates.get(b.tenant_id);
        const earliestDate =
          prev && prev.evictionDate < evictionDate ? prev.evictionDate : evictionDate;
        tenantUpdates.set(b.tenant_id, {
          increment: (prev?.increment ?? 0) + 1,
          evictionDate: earliestDate,
        });
      });

      setBillingStatements((prev) =>
        prev.map((b) => {
          if (!newlyOverdueIds.has(b.id) && !weeklyWarnIds.has(b.id)) return b;
          return {
            ...b,
            status: BillingStatus.OVERDUE,
            overdue_warning_count: b.overdue_warning_count + 1,
            last_warning_at: CURRENT_DEMO_DATE,
            eviction_eligible_date: b.eviction_eligible_date ?? addMonthsToDate(b.due_date, 3),
          };
        })
      );

      setBeds((prev) =>
        prev.map((bed) =>
          affectedBedCodes.has(bed.bed_code) && bed.tenant_id
            ? { ...bed, status: BedStatus.OVERDUE }
            : bed
        )
      );

      setTenants((prev) =>
        prev.map((t) => {
          const upd = tenantUpdates.get(t.id);
          if (!upd) return t;
          const nextEvictionDate =
            t.eviction_eligible_date && t.eviction_eligible_date < upd.evictionDate
              ? t.eviction_eligible_date
              : upd.evictionDate;
          return {
            ...t,
            overdue_warning_count: t.overdue_warning_count + upd.increment,
            eviction_eligible_date: nextEvictionDate,
          };
        })
      );

      if (manual || pastDueUnpaid.length > 0) {
        const now = new Date().toISOString();
        setNotifications((prev) => [
          {
            id: `notif-overdue-${Date.now()}`,
            target_roles: [UserRole.OWNER, UserRole.CARETAKER],
            title: 'Overdue Check Completed',
            message: `${pastDueUnpaid.length} statement(s) newly marked OVERDUE and ${weeklyWarningDue.length} weekly warning(s) incremented across ${Array.from(affectedBedCodes).join(', ')}.`,
            category: 'OVERDUE',
            is_read: false,
            created_at: now,
          },
          ...prev,
        ]);
      }

      appendLog(
        'Checked Overdue Statements',
        'BillingStatement',
        'UNPAID',
        `OVERDUE (+${pastDueUnpaid.length} new, +${weeklyWarningDue.length} weekly warnings)`,
        `Flagged ${pastDueUnpaid.length} past-due bills and incremented weekly overdue warnings on ${affectedBedCodes.size} bed(s).`
      );

      return { markedCount: pastDueUnpaid.length, warnedCount: weeklyWarningDue.length };
    },
    [billingStatements, appendLog]
  );

  const checkOverdueBills = useCallback(() => runOverdueCheck(true), [runOverdueCheck]);

  // FR-05: overdue surfacing is the system's job, not the caretaker's memory.
  // Runs once per session; only notifies on mount if new overdue bills were found.
  const overdueAutoRanRef = useRef(false);
  useEffect(() => {
    if (overdueAutoRanRef.current) return;
    overdueAutoRanRef.current = true;
    runOverdueCheck(false);
  }, [runOverdueCheck]);

  const nextSuggestedOrNumber = useMemo(() => {
    let maxSuffix = 0;
    for (const payment of payments) {
      const match = payment.or_number.trim().match(/^OR-\d{4}-(\d+)$/i);
      if (match) {
        const num = Number.parseInt(match[1], 10);
        if (Number.isFinite(num) && num > maxSuffix) {
          maxSuffix = num;
        }
      }
    }
    const year = CURRENT_DEMO_DATE.slice(0, 4);
    return `OR-${year}-${String(maxSuffix + 1).padStart(4, '0')}`;
  }, [payments]);

  const getTenantUnpaidTotal = useCallback(
    (tenantId: string): number => {
      const openBills = billingStatements.filter(
        (b) =>
          b.tenant_id === tenantId &&
          (b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE)
      );
      const sumBills = openBills.reduce((sum, b) => sum + (b.amount_due - b.amount_paid), 0);
      if (sumBills > 0) return sumBills;
      const tenant = tenants.find((t) => t.id === tenantId);
      return tenant?.unpaid_balance ?? 0;
    },
    [billingStatements, tenants]
  );

  const totalUnpaidBalances = useMemo(() => {
    return billingStatements
      .filter((b) => b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE)
      .reduce((sum, b) => sum + (b.amount_due - b.amount_paid), 0);
  }, [billingStatements]);

  const recordCashPayment = useCallback(
    (payload: CashPaymentPayload): CashPaymentResult => {
      if (!requireRole([UserRole.OWNER, UserRole.CARETAKER])) {
        return { ok: false, error: 'Only staff can record cash payments.' };
      }
      const statement = payload.billing_statement_id
        ? billingStatements.find((b) => b.id === payload.billing_statement_id) ?? null
        : null;

      if (payload.billing_statement_id && !statement) {
        return { ok: false, error: 'Billing statement not found.' };
      }

      if (statement) {
        if (statement.status === BillingStatus.PAID) {
          return { ok: false, error: 'This statement is already marked PAID.' };
        }
        if (Number(payload.amount_paid) !== statement.amount_due) {
          return {
            ok: false,
            error: `Exact payment of ₱${statement.amount_due.toLocaleString()} is required (partial payments are not allowed).`,
          };
        }
      } else if (Number(payload.amount_paid) <= 0) {
        return { ok: false, error: 'Please enter a valid cash payment amount greater than ₱0.' };
      }

      const cleanOr = payload.or_number.trim();
      if (!cleanOr) {
        return { ok: false, error: 'Official Receipt (OR) number is required.' };
      }

      const duplicateOr = payments.some(
        (p) => p.or_number.trim().toLowerCase() === cleanOr.toLowerCase()
      );
      if (duplicateOr) {
        return {
          ok: false,
          error: `OR number "${cleanOr}" has already been used. Enter a unique Official Receipt number.`,
        };
      }

      if (!payload.signature_verified) {
        return {
          ok: false,
          error: 'Please check the confirmation that the tenant confirmed cash payment and OR issuance.',
        };
      }

      const now = new Date().toISOString();
      const actorRole = currentUser?.role ?? UserRole.OWNER;
      const tenantId = statement ? statement.tenant_id : payload.tenant_id;
      const bedCode = statement ? statement.bed_code : payload.bed_code;
      const paidAmount = statement ? statement.amount_due : Number(payload.amount_paid);
      const tenant = tenants.find((t) => t.id === tenantId);

      let updatedStatement: BillingStatement | null = null;

      if (statement) {
        updatedStatement = {
          ...statement,
          amount_paid: statement.amount_due,
          status: BillingStatus.PAID,
        };

        const remainingOverdueForTenant = billingStatements.some(
          (b) =>
            b.id !== statement.id &&
            b.tenant_id === statement.tenant_id &&
            b.status === BillingStatus.OVERDUE
        );

        setBillingStatements((prev) =>
          prev.map((b) => (b.id === statement.id ? updatedStatement! : b))
        );

        if (!remainingOverdueForTenant) {
          setBeds((prev) =>
            prev.map((bed) =>
              bed.tenant_id === statement.tenant_id && bed.status === BedStatus.OVERDUE
                ? { ...bed, status: BedStatus.OCCUPIED }
                : bed
            )
          );
        }

        setTenants((prev) =>
          prev.map((t) =>
            t.id === statement.tenant_id
              ? {
                  ...t,
                  unpaid_balance: Math.max(0, t.unpaid_balance - statement.amount_due),
                }
              : t
          )
        );
      }

      const newPayment: Payment = {
        id: `pay-${Date.now()}`,
        billing_statement_id: statement ? statement.id : null,
        tenant_id: tenantId,
        tenant_name: tenant ? `${tenant.first_name} ${tenant.last_name}` : undefined,
        bed_code: bedCode,
        or_number: cleanOr,
        amount_paid: paidAmount,
        payment_method: 'Cash',
        payment_date: payload.payment_date,
        remarks: payload.remarks.trim(),
        signature_verified: true,
        paid_at: now,
        logged_by_user_id: currentUser?.id ?? 'usr-owner-1',
        recorded_by_role: actorRole,
      };
      setPayments((prev) => [newPayment, ...prev]);

      if (tenant?.user_id) {
        setNotifications((prev) => [
          {
            id: `notif-${Date.now()}`,
            target_roles: [UserRole.TENANT],
            target_user_id: tenant.user_id ?? undefined,
            title: 'Official Receipt Issued',
            message: `Cash payment of ₱${paidAmount.toLocaleString()} for Bed ${bedCode} (${cleanOr}) has been verified.`,
            category: 'PAYMENT',
            is_read: false,
            created_at: now,
          },
          ...prev,
        ]);
      }

      appendLog(
        statement ? 'Recorded Cash Payment' : 'Recorded Walk-In Cash Payment',
        'Payment',
        statement ? statement.status : 'WALK_IN',
        `PAID (${cleanOr})`,
        `Issued ${cleanOr} for ${tenant ? `${tenant.first_name} ${tenant.last_name} · ` : ''}Bed ${bedCode} (₱${paidAmount.toLocaleString()} Cash).`,
        undefined,
        undefined,
        { or_number: cleanOr, amount: paidAmount, tenant_id: tenantId, bed_code: bedCode }
      );

      const remainingAfter = statement
        ? billingStatements
            .filter(
              (b) =>
                b.id !== statement.id &&
                b.tenant_id === tenantId &&
                (b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE)
            )
            .reduce((sum, b) => sum + (b.amount_due - b.amount_paid), 0)
        : 0;

      return {
        ok: true,
        payment: newPayment,
        statement: updatedStatement,
        tenant,
        remainingBalance: remainingAfter,
      };
    },
    [requireRole, billingStatements, payments, tenants, currentUser, appendLog]
  );

  const recordAdvanceRentPayment = useCallback(
    (input: AdvanceRentPaymentPayload): AdvanceRentPaymentResult => {
      if (!requireRole([UserRole.OWNER, UserRole.CARETAKER])) {
        return { ok: false, error: 'Only staff can record advance rent payments.' };
      }

      if (
        !Number.isInteger(input.months_count) ||
        input.months_count < 1 ||
        input.months_count > 6
      ) {
        return { ok: false, error: 'Advance rent must cover between 1 and 6 whole months.' };
      }

      const cleanOr = input.or_number.trim();
      if (!cleanOr) {
        return { ok: false, error: 'Official Receipt (OR) number is required.' };
      }

      const duplicateOr = payments.some(
        (p) => p.or_number.trim().toLowerCase() === cleanOr.toLowerCase()
      );
      if (duplicateOr) {
        return {
          ok: false,
          error: `OR number "${cleanOr}" has already been used. Enter a unique Official Receipt number.`,
        };
      }

      if (input.signature_verified !== true) {
        return {
          ok: false,
          error: 'Please confirm that the tenant verified the cash payment and Official Receipt.',
        };
      }

      const tenant = tenants.find((t) => t.id === input.tenant_id);
      if (!tenant) {
        return { ok: false, error: 'Tenant not found.' };
      }

      if (tenant.status !== TenantStatus.ACTIVE) {
        return {
          ok: false,
          error: 'Advance rent can only be recorded for active boarders with no flagged debt.',
        };
      }

      const activeContract = contracts.find(
        (c) => c.tenant_id === tenant.id && c.status === 'ACTIVE'
      );
      if (!activeContract) {
        return { ok: false, error: 'Tenant does not have an active contract.' };
      }

      const hasOutstandingBill = billingStatements.some(
        (b) =>
          (b.tenant_id === tenant.id || b.contract_id === activeContract.id) &&
          (b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE)
      );
      if (hasOutstandingBill || getTenantUnpaidTotal(tenant.id) > 0) {
        return {
          ok: false,
          error: 'Settle all unpaid or overdue bills first before recording advance rent.',
        };
      }

      const bed = beds.find((b) => b.id === activeContract.bed_id);
      const bedCode = bed?.bed_code ?? 'Unassigned';

      const tenantStatements = billingStatements.filter(
        (b) => b.tenant_id === tenant.id || b.contract_id === activeContract.id
      );
      const existingMonths = new Set(tenantStatements.map((b) => b.billing_month));

      let latest: { year: number; monthIndex: number } | null = null;
      for (const stmt of tenantStatements) {
        const parsed = parseBillingMonth(stmt.billing_month);
        if (!parsed) continue;
        if (
          !latest ||
          parsed.year > latest.year ||
          (parsed.year === latest.year && parsed.monthIndex > latest.monthIndex)
        ) {
          latest = parsed;
        }
      }

      if (!latest) {
        const [demoYear, demoMonth] = CURRENT_DEMO_DATE.split('-').map(Number);
        latest = { year: demoYear, monthIndex: demoMonth - 1 };
      }

      const effectivePaymentDate = input.payment_date?.trim() || CURRENT_DEMO_DATE;
      const anchorDayRaw = Number(
        (activeContract.start_date || effectivePaymentDate).split('-')[2] ?? 15
      );
      const anchorDay = Number.isFinite(anchorDayRaw) && anchorDayRaw >= 1 && anchorDayRaw <= 31 ? anchorDayRaw : 15;
      const buildAnchoredDate = (yr: number, mIdx: number) => {
        const lastDayOfMonth = new Date(yr, mIdx + 1, 0).getDate();
        const day = Math.min(anchorDay, lastDayOfMonth);
        return `${yr}-${String(mIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      };

      const createdStatements: BillingStatement[] = [];
      const coveredMonths: string[] = [];
      let cursorYear = latest.year;
      let cursorMonthIndex = latest.monthIndex;
      const timestamp = Date.now();

      while (createdStatements.length < input.months_count) {
        cursorMonthIndex += 1;
        if (cursorMonthIndex >= 12) {
          cursorMonthIndex = 0;
          cursorYear += 1;
        }
        const cycle = buildBillingCycle(cursorYear, cursorMonthIndex);
        if (existingMonths.has(cycle.label)) continue;

        existingMonths.add(cycle.label);
        coveredMonths.push(cycle.label);
        createdStatements.push({
          id: `bill-adv-${timestamp}-${createdStatements.length}`,
          contract_id: activeContract.id,
          tenant_id: tenant.id,
          bed_code: bedCode,
          billing_month: cycle.label,
          base_rent: activeContract.monthly_rate,
          bundled_utilities: 0,
          amount_due: activeContract.monthly_rate,
          amount_paid: activeContract.monthly_rate,
          due_date: buildAnchoredDate(cursorYear, cursorMonthIndex),
          overdue_warning_count: 0,
          last_warning_at: null,
          eviction_eligible_date: null,
          status: BillingStatus.PAID,
        });
      }

      const coveredUntil = createdStatements[createdStatements.length - 1]?.due_date;
      let nextYear = cursorYear;
      let nextMonthIndex = cursorMonthIndex + 1;
      if (nextMonthIndex >= 12) {
        nextMonthIndex = 0;
        nextYear += 1;
      }
      const nextCycle = buildBillingCycle(nextYear, nextMonthIndex);
      const nextDueDate = buildAnchoredDate(nextYear, nextMonthIndex);

      const totalPaid = activeContract.monthly_rate * input.months_count;
      const now = new Date().toISOString();
      const actorRole = currentUser?.role ?? UserRole.OWNER;
      const baseRemark = `Advance rent: ${coveredMonths.join(', ')}`;
      const extraRemark = input.remarks?.trim();
      const fullRemarks = extraRemark ? `${baseRemark} — ${extraRemark}` : baseRemark;

      const newPayment: Payment = {
        id: `pay-adv-${timestamp}`,
        billing_statement_id: createdStatements[0].id,
        billing_statement_ids: createdStatements.map((s) => s.id),
        covered_months: coveredMonths,
        tenant_id: tenant.id,
        tenant_name: `${tenant.first_name} ${tenant.last_name}`,
        bed_code: bedCode,
        or_number: cleanOr,
        amount_paid: totalPaid,
        payment_method: 'Cash',
        payment_date: effectivePaymentDate,
        remarks: fullRemarks,
        signature_verified: true,
        paid_at: now,
        logged_by_user_id: currentUser?.id ?? 'usr-owner-1',
        recorded_by_role: actorRole,
      };

      setBillingStatements((prev) => [...createdStatements, ...prev]);
      setPayments((prev) => [newPayment, ...prev]);

      const notification: AppNotification = tenant.user_id
        ? {
            id: `notif-adv-${timestamp}`,
            target_roles: [UserRole.TENANT],
            target_user_id: tenant.user_id,
            title: 'Advance Rent Recorded',
            message: `Advance rent of ₱${totalPaid.toLocaleString()} for Bed ${bedCode} (${cleanOr}) covering ${coveredMonths.join(', ')} has been marked PAID.`,
            category: 'PAYMENT',
            is_read: false,
            created_at: now,
          }
        : {
            id: `notif-adv-${timestamp}`,
            target_roles: [UserRole.OWNER, UserRole.CARETAKER],
            title: 'Advance Rent Recorded',
            message: `Recorded ₱${totalPaid.toLocaleString()} advance rent (${cleanOr}) for ${tenant.first_name} ${tenant.last_name} · Bed ${bedCode} covering ${coveredMonths.join(', ')}.`,
            category: 'PAYMENT',
            is_read: false,
            created_at: now,
          };
      setNotifications((prev) => [notification, ...prev]);

      appendLog(
        'Recorded Advance Rent Payment',
        'Payment',
        'UNBILLED',
        `PAID (${cleanOr}, ${input.months_count} mo)`,
        `Issued ${cleanOr} for ${tenant.first_name} ${tenant.last_name} · Bed ${bedCode} (₱${totalPaid.toLocaleString()} Cash; ${baseRemark}).`,
        undefined,
        undefined,
        { or_number: cleanOr, amount: totalPaid, tenant_id: tenant.id, bed_code: bedCode }
      );

      const remainingBalance = getTenantUnpaidTotal(tenant.id);

      return {
        ok: true,
        payment: newPayment,
        coveredMonths,
        coveredUntil,
        nextUnpaidMonth: nextCycle.label,
        nextDueDate,
        remainingBalance,
      };
    },
    [
      requireRole,
      payments,
      tenants,
      contracts,
      beds,
      billingStatements,
      currentUser,
      appendLog,
      getTenantUnpaidTotal,
    ]
  );

  const processNormalMoveOut = useCallback(
    (tenantId: string): MoveOutResult => {
      if (!requireRole([UserRole.OWNER, UserRole.CARETAKER])) {
        return { ok: false, error: 'Only staff can process move-out clearance.' };
      }
      const tenant = tenants.find((t) => t.id === tenantId);
      if (!tenant) return { ok: false, error: 'Tenant not found.' };

      const balance = getTenantUnpaidTotal(tenantId);
      if (balance > 0) {
        return {
          ok: false,
          error: 'Pay-before-leave rule: settle unpaid bills first',
        };
      }

      const activeContract = contracts.find(
        (c) => c.tenant_id === tenantId && c.status === 'ACTIVE'
      );
      const depositHeld = activeContract?.deposit_paid ?? 0;

      setTenants((prev) =>
        prev.map((t) =>
          t.id === tenantId
            ? { ...t, status: TenantStatus.MOVED_OUT, bed_id: null, unpaid_balance: 0 }
            : t
        )
      );
      setContracts((prev) =>
        prev.map((c) =>
          c.tenant_id === tenantId && c.status === 'ACTIVE'
            ? { ...c, status: 'TERMINATED' }
            : c
        )
      );
      setBeds((prev) =>
        prev.map((b) =>
          b.tenant_id === tenantId ? { ...b, status: BedStatus.VACANT, tenant_id: null } : b
        )
      );

      const exitedBed = tenant.bed_id ? beds.find((b) => b.id === tenant.bed_id) : undefined;
      const bedNote = exitedBed ? ` from Bed ${exitedBed.bed_code}` : '';

      appendLog(
        'Normal Move-Out Clearance',
        'Tenant',
        'ACTIVE',
        'MOVED_OUT',
        `${tenant.first_name} ${tenant.last_name} moved out${bedNote} with ₱0 unpaid; ₱${depositHeld.toLocaleString()} deposit refunded.`,
        undefined,
        undefined,
        { tenant_id: tenantId, bed_code: exitedBed?.bed_code, amount: depositHeld }
      );

      return {
        ok: true,
        refundAmount: depositHeld,
        remainingDebt: 0,
        newStatus: TenantStatus.MOVED_OUT,
      };
    },
    [requireRole, tenants, contracts, beds, getTenantUnpaidTotal, appendLog]
  );

  const processForcedMoveOut = useCallback(
    (tenantId: string, reason = 'Owner-Approved Forced Move-Out'): MoveOutResult => {
      if (!requireRole([UserRole.OWNER])) {
        return { ok: false, error: 'Only the Owner can perform Forced Move-Out Override.' };
      }

      const tenant = tenants.find((t) => t.id === tenantId);
      if (!tenant) return { ok: false, error: 'Tenant not found.' };

      const balance = getTenantUnpaidTotal(tenantId);
      const activeContract = contracts.find(
        (c) => c.tenant_id === tenantId && c.status === 'ACTIVE'
      );
      const depositHeld = activeContract?.deposit_paid ?? 0;

      const depositCoversAll = depositHeld >= balance;
      const refundAmount = depositCoversAll ? depositHeld - balance : 0;
      const remainingDebt = depositCoversAll ? 0 : balance - depositHeld;
      const nextStatus = depositCoversAll ? TenantStatus.MOVED_OUT : TenantStatus.FLAGGED_DEBT;

      const openStatements = billingStatements
        .filter(
          (b) =>
            b.tenant_id === tenantId &&
            (b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE)
        )
        .sort((a, b) => a.due_date.localeCompare(b.due_date));

      let creditLeft = depositHeld;
      const statementPatchById = new Map<string, Partial<BillingStatement>>();
      const settledIds: string[] = [];
      const settledMonths: string[] = [];

      for (const stmt of openStatements) {
        if (creditLeft <= 0) break;
        const owed = Math.max(0, stmt.amount_due - stmt.amount_paid);
        if (owed <= 0) continue;

        if (creditLeft >= owed) {
          statementPatchById.set(stmt.id, {
            amount_paid: stmt.amount_due,
            status: BillingStatus.PAID,
          });
          settledIds.push(stmt.id);
          settledMonths.push(stmt.billing_month);
          creditLeft -= owed;
        } else {
          statementPatchById.set(stmt.id, {
            amount_paid: stmt.amount_paid + creditLeft,
          });
          creditLeft = 0;
        }
      }

      if (statementPatchById.size > 0) {
        setBillingStatements((prev) =>
          prev.map((b) => {
            const patch = statementPatchById.get(b.id);
            return patch ? { ...b, ...patch } : b;
          })
        );
      }

      const exitedBed = tenant.bed_id ? beds.find((b) => b.id === tenant.bed_id) : undefined;
      const bedCode = exitedBed?.bed_code ?? 'Unassigned';

      if (depositCoversAll && balance > 0) {
        const now = new Date().toISOString();
        const depositPayment: Payment = {
          id: `pay-dep-${Date.now()}`,
          billing_statement_id: settledIds[0] ?? null,
          billing_statement_ids: settledIds,
          covered_months: settledMonths,
          tenant_id: tenantId,
          tenant_name: `${tenant.first_name} ${tenant.last_name}`,
          bed_code: bedCode,
          or_number: 'DEPOSIT-OFFSET',
          amount_paid: balance,
          payment_method: 'Cash',
          payment_date: CURRENT_DEMO_DATE,
          remarks: `Security deposit (₱${depositHeld.toLocaleString()}) applied on forced move-out; ₱${refundAmount.toLocaleString()} refunded.`,
          signature_verified: true,
          paid_at: now,
          logged_by_user_id: currentUser?.id ?? 'usr-owner-1',
          recorded_by_role: UserRole.OWNER,
        };
        setPayments((prev) => [depositPayment, ...prev]);

        appendLog(
          'Deposit Settlement',
          'Payment',
          `UNPAID (₱${balance.toLocaleString()})`,
          'PAID (DEPOSIT-OFFSET)',
          `Applied ₱${balance.toLocaleString()} from ₱${depositHeld.toLocaleString()} security deposit to close open statements for ${tenant.first_name} ${tenant.last_name} (Bed ${bedCode}).`,
          undefined,
          undefined,
          { or_number: 'DEPOSIT-OFFSET', amount: balance, tenant_id: tenantId, bed_code: bedCode }
        );
      }

      setTenants((prev) =>
        prev.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                status: nextStatus,
                bed_id: null,
                unpaid_balance: remainingDebt,
                flagged_reason:
                  remainingDebt > 0
                    ? `${reason} — remaining balance after ₱${depositHeld.toLocaleString()} deposit offset.`
                    : undefined,
              }
            : t
        )
      );

      setContracts((prev) =>
        prev.map((c) =>
          c.tenant_id === tenantId && c.status === 'ACTIVE'
            ? { ...c, status: 'TERMINATED' }
            : c
        )
      );

      setBeds((prev) =>
        prev.map((b) =>
          b.tenant_id === tenantId ? { ...b, status: BedStatus.VACANT, tenant_id: null } : b
        )
      );

      const bedNote = exitedBed ? ` (Bed ${exitedBed.bed_code})` : '';

      appendLog(
        'Forced Move-Out Override',
        'Tenant',
        'ACTIVE',
        remainingDebt > 0 ? `FLAGGED_DEBT (₱${remainingDebt.toLocaleString()})` : 'MOVED_OUT',
        `${reason}: Owner applied ₱${depositHeld.toLocaleString()} deposit against ₱${balance.toLocaleString()} unpaid for ${tenant.first_name} ${tenant.last_name}${bedNote}.`,
        undefined,
        undefined,
        { tenant_id: tenantId, bed_code: exitedBed?.bed_code, amount: remainingDebt }
      );

      return {
        ok: true,
        refundAmount,
        remainingDebt,
        newStatus: nextStatus,
      };
    },
    [requireRole, tenants, contracts, beds, billingStatements, currentUser, getTenantUnpaidTotal, appendLog]
  );

  const settleFlaggedDebt = useCallback(
    (tenantId: string) => {
      if (!requireRole([UserRole.OWNER])) return;
      const tenant = tenants.find((t) => t.id === tenantId);
      if (!tenant) return;
      const oldDebt = Math.max(tenant.unpaid_balance, getTenantUnpaidTotal(tenantId));

      setBillingStatements((prev) =>
        prev.map((b) =>
          b.tenant_id === tenantId &&
          (b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE)
            ? {
                ...b,
                amount_paid: b.amount_due,
                status: BillingStatus.PAID,
              }
            : b
        )
      );

      setTenants((prev) =>
        prev.map((t) =>
          t.id === tenantId
            ? {
                ...t,
                status: TenantStatus.ACTIVE,
                unpaid_balance: 0,
                flagged_reason: undefined,
              }
            : t
        )
      );

      appendLog(
        'Settled Flagged Debt',
        'Tenant',
        `FLAGGED_DEBT (₱${oldDebt.toLocaleString()})`,
        'ACTIVE (₱0)',
        `Cleared ₱${oldDebt.toLocaleString()} exit debt for ${tenant.first_name} ${tenant.last_name}; eligible to re-register.`,
        undefined,
        undefined,
        { tenant_id: tenantId, amount: oldDebt }
      );
    },
    [requireRole, tenants, getTenantUnpaidTotal, appendLog]
  );

  const addStaffAccount = useCallback(
    (payload: AddStaffPayload): { ok: boolean; error?: string } => {
      if (!requireRole([UserRole.OWNER])) {
        return { ok: false, error: 'Only the Owner can add staff accounts.' };
      }
      const cleanUsername = payload.username.trim().toLowerCase();
      const trimmedPassword = payload.password.trim();
      if (!cleanUsername || !trimmedPassword) {
        return { ok: false, error: 'Username and password are required.' };
      }
      if (trimmedPassword.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return { ok: false, error: 'Username already exists.' };
      }

      const roleTitle = payload.role === UserRole.OWNER ? 'Owner' : 'Caretaker';
      const newUser: User = {
        id: `usr-staff-${Date.now()}`,
        username: payload.username.trim(),
        email: `${cleanUsername}@rentahanan.ph`,
        password: trimmedPassword,
        role: payload.role,
        first_name: payload.first_name?.trim() || roleTitle,
        last_name: payload.last_name?.trim() || 'Staff',
        contact_number: payload.contact_number?.trim() || '0917 000 0000',
        created_at: new Date().toISOString(),
      };

      setUsers((prev) => [newUser, ...prev]);
      appendLog(
        'Created Staff Account',
        'User',
        'None',
        `${payload.role} (${newUser.username})`,
        `Added ${payload.role} account "${newUser.username}".`
      );
      return { ok: true };
    },
    [requireRole, users, appendLog]
  );

  const resetUserPassword = useCallback(
    (userId: string, newPassword: string): { ok: boolean; error?: string } => {
      if (!requireRole([UserRole.OWNER])) {
        return { ok: false, error: 'Only the Owner can reset user passwords.' };
      }
      const user = users.find((u) => u.id === userId);
      if (!user) return { ok: false, error: 'User not found.' };
      if (newPassword.trim().length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, password: newPassword.trim() } : u))
      );

      appendLog(
        'Reset User Password',
        'User',
        'Active Password',
        'Password Reset',
        `Reset password for ${user.username} (${user.role}).`
      );
      return { ok: true };
    },
    [requireRole, users, appendLog]
  );

  const changeOwnPassword = useCallback(
    (currentPassword: string, newPassword: string): { ok: boolean; error?: string } => {
      if (!currentUser) {
        return { ok: false, error: 'You must be signed in to change your password.' };
      }
      if (currentPassword !== currentUser.password) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      const trimmedNew = newPassword.trim();
      if (trimmedNew.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      if (trimmedNew === currentPassword) {
        return { ok: false, error: 'New password must be different from your current password.' };
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, password: trimmedNew } : u))
      );
      setCurrentUser((prev) => (prev ? { ...prev, password: trimmedNew } : prev));

      appendLog(
        'Changed Own Password',
        'User',
        'Previous Password',
        'Password Updated',
        `${currentUser.username} (${currentUser.role}) updated their account password.`
      );
      return { ok: true };
    },
    [currentUser, appendLog]
  );

  const updateRoomRate = useCallback(
    (roomId: string, monthlyRate: number) => {
      if (!requireRole([UserRole.OWNER])) return;
      const room = rooms.find((r) => r.id === roomId);
      if (!room || monthlyRate <= 0) return;
      const oldRate = room.monthly_rate;
      if (oldRate === monthlyRate) return;

      setRooms((prev) =>
        prev.map((r) => (r.id === roomId ? { ...r, monthly_rate: monthlyRate } : r))
      );

      appendLog(
        'Updated Room Rate',
        'Room',
        `₱${oldRate.toLocaleString()}/mo`,
        `₱${monthlyRate.toLocaleString()}/mo`,
        `Updated Room ${room.room_number} fixed monthly rate from ₱${oldRate.toLocaleString()} to ₱${monthlyRate.toLocaleString()}.`
      );
    },
    [requireRole, rooms, appendLog]
  );

  const deleteTenantAccount = useCallback(
    (userId: string): AdminActionResult => {
      if (currentUser?.role !== UserRole.OWNER) {
        return { ok: false, error: 'Only the Owner can delete tenant accounts.' };
      }

      const targetUser = users.find((u) => u.id === userId);
      if (!targetUser || targetUser.role !== UserRole.TENANT) {
        return { ok: false, error: 'Only tenant accounts can be deleted here.' };
      }

      const linkedTenant = tenants.find((t) => t.user_id === userId);
      if (linkedTenant) {
        const occupiesBed =
          Boolean(linkedTenant.bed_id) ||
          beds.some((b) => b.tenant_id === linkedTenant.id);
        if (occupiesBed) {
          return {
            ok: false,
            error:
              'This tenant currently occupies a bed. Complete Move-Out clearance before deleting their account.',
          };
        }

        const hasDebt =
          linkedTenant.status === TenantStatus.FLAGGED_DEBT ||
          linkedTenant.unpaid_balance > 0 ||
          getTenantUnpaidTotal(linkedTenant.id) > 0;
        if (hasDebt) {
          return {
            ok: false,
            error:
              'This tenant has an unsettled exit balance. Settle all debts before deleting their account.',
          };
        }
      }

      setUsers((prev) => prev.filter((u) => u.id !== userId));
      if (linkedTenant) {
        setTenants((prev) => prev.filter((t) => t.id !== linkedTenant.id));
      }

      appendLog(
        'Deleted Tenant Account',
        'Tenant',
        `${targetUser.username} (${targetUser.id})`,
        'Deleted',
        `Owner deleted unassigned tenant account "${targetUser.username}".`
      );

      return { ok: true };
    },
    [currentUser, users, tenants, beds, getTenantUnpaidTotal, appendLog]
  );

  const createRoom = useCallback(
    (payload: CreateRoomPayload): AdminActionResult => {
      if (currentUser?.role !== UserRole.OWNER) {
        return { ok: false, error: 'Only the Owner can add rooms.' };
      }

      const cleanNum = payload.room_number.trim();
      if (!cleanNum) {
        return { ok: false, error: 'Room number is required.' };
      }
      if (rooms.some((r) => r.room_number.toLowerCase() === cleanNum.toLowerCase())) {
        return { ok: false, error: `Room ${cleanNum} already exists.` };
      }
      if (!Number.isFinite(payload.monthly_rate) || payload.monthly_rate <= 0) {
        return { ok: false, error: 'Enter a valid monthly rate greater than ₱0.' };
      }

      const capacity =
        payload.type === RoomType.QUAD ? 4 : payload.type === RoomType.SINGLE ? 1 : 2;
      const roomId = `rm-${cleanNum.toLowerCase()}-${Date.now()}`;
      const newRoom: Room = {
        id: roomId,
        room_number: cleanNum,
        floor_level: payload.floor_level,
        type: payload.type,
        capacity,
        monthly_rate: Math.round(payload.monthly_rate),
        status: RoomStatus.ACTIVE,
      };

      const suffixes =
        capacity === 4
          ? ['A', 'B', 'C', 'D']
          : capacity === 1
          ? ['A']
          : ['A', 'B'];
      const newBeds: Bed[] = suffixes.map((suffix) => ({
        id: `bed-${cleanNum.toLowerCase()}${suffix.toLowerCase()}-${Date.now()}`,
        room_id: roomId,
        bed_code: `${cleanNum}-${suffix}`,
        status: BedStatus.VACANT,
        tenant_id: null,
      }));

      setRooms((prev) => [...prev, newRoom]);
      setBeds((prev) => [...prev, ...newBeds]);

      appendLog(
        'Created Room',
        'Room',
        'None',
        `Room ${cleanNum} (${payload.type}, ₱${newRoom.monthly_rate.toLocaleString()}/mo)`,
        `Added Room ${cleanNum} on Floor ${payload.floor_level} with ${capacity} vacant bed slot(s).`
      );

      return { ok: true };
    },
    [currentUser, rooms, appendLog]
  );

  const deleteRoom = useCallback(
    (roomId: string): AdminActionResult => {
      if (currentUser?.role !== UserRole.OWNER) {
        return { ok: false, error: 'Only the Owner can delete rooms.' };
      }

      const room = rooms.find((r) => r.id === roomId);
      if (!room) {
        return { ok: false, error: 'Room not found.' };
      }

      const roomBeds = beds.filter((b) => b.room_id === roomId);
      const hasNonVacant = roomBeds.some(
        (b) => b.status !== BedStatus.VACANT || Boolean(b.tenant_id)
      );
      if (hasNonVacant) {
        return {
          ok: false,
          error: `All beds in Room ${room.room_number} must be Vacant before deleting the room.`,
        };
      }

      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      setBeds((prev) => prev.filter((b) => b.room_id !== roomId));

      appendLog(
        'Deleted Room',
        'Room',
        `Room ${room.room_number} (${roomBeds.length} beds)`,
        'Deleted',
        `Owner deleted vacant Room ${room.room_number} and its ${roomBeds.length} vacant bed slot(s).`
      );

      return { ok: true };
    },
    [currentUser, rooms, beds, appendLog]
  );

  const createBedSlot = useCallback(
    (roomId: string): AdminActionResult & { bedCode?: string } => {
      if (currentUser?.role !== UserRole.OWNER) {
        return { ok: false, error: 'Only the Owner can add bed slots.' };
      }

      const room = rooms.find((r) => r.id === roomId);
      if (!room) {
        return { ok: false, error: 'Room not found.' };
      }

      const roomBeds = beds.filter((b) => b.room_id === roomId);
      const existingCodes = new Set(roomBeds.map((b) => b.bed_code.toUpperCase()));
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      let nextSuffix = '';
      for (let i = 0; i < alphabet.length; i += 1) {
        const candidate = `${room.room_number}-${alphabet[i]}`.toUpperCase();
        if (!existingCodes.has(candidate)) {
          nextSuffix = alphabet[i];
          break;
        }
      }
      if (!nextSuffix) {
        nextSuffix = String(roomBeds.length + 1);
      }

      const bedCode = `${room.room_number}-${nextSuffix}`;
      const newBed: Bed = {
        id: `bed-${room.room_number.toLowerCase()}${nextSuffix.toLowerCase()}-${Date.now()}`,
        room_id: roomId,
        bed_code: bedCode,
        status: BedStatus.VACANT,
        tenant_id: null,
      };

      setBeds((prev) => [...prev, newBed]);
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId ? { ...r, capacity: roomBeds.length + 1 } : r
        )
      );

      appendLog(
        'Added Bed Slot',
        'Bed',
        `Room ${room.room_number} (${roomBeds.length} beds)`,
        `Bed ${bedCode} (Vacant)`,
        `Owner added vacant bed slot ${bedCode} to Room ${room.room_number}.`
      );

      return { ok: true, bedCode };
    },
    [currentUser, rooms, beds, appendLog]
  );

  const deleteBedSlot = useCallback(
    (bedId: string): AdminActionResult => {
      if (currentUser?.role !== UserRole.OWNER) {
        return { ok: false, error: 'Only the Owner can delete bed slots.' };
      }

      const bed = beds.find((b) => b.id === bedId);
      if (!bed) {
        return { ok: false, error: 'Bed slot not found.' };
      }
      if (bed.status !== BedStatus.VACANT || Boolean(bed.tenant_id)) {
        return {
          ok: false,
          error: `Bed ${bed.bed_code} must be Vacant before it can be removed.`,
        };
      }

      const remainingInRoom = beds.filter(
        (b) => b.room_id === bed.room_id && b.id !== bedId
      ).length;

      setBeds((prev) => prev.filter((b) => b.id !== bedId));
      setRooms((prev) =>
        prev.map((r) =>
          r.id === bed.room_id ? { ...r, capacity: remainingInRoom } : r
        )
      );

      appendLog(
        'Deleted Bed Slot',
        'Bed',
        `Bed ${bed.bed_code} (Vacant)`,
        'Deleted',
        `Owner removed vacant bed slot ${bed.bed_code}.`
      );

      return { ok: true };
    },
    [currentUser, beds, appendLog]
  );

  const updateRoomRatesByType = useCallback(
    (
      rates: {
        quad: number;
        double: number;
        single: number;
        applyToActiveContracts?: boolean;
      },
      applyToActiveContracts?: boolean
    ): AdminActionResult => {
      if (!requireRole([UserRole.OWNER])) {
        return { ok: false, error: 'Only the Owner can update monthly room rates.' };
      }

      const nextQuad = Math.round(rates.quad);
      const nextDouble = Math.round(rates.double);
      const nextSingle = Math.round(rates.single);
      const shouldUpdateActive = Boolean(
        applyToActiveContracts ?? rates.applyToActiveContracts ?? false
      );

      if (
        !Number.isFinite(nextQuad) ||
        nextQuad <= 0 ||
        !Number.isFinite(nextDouble) ||
        nextDouble <= 0 ||
        !Number.isFinite(nextSingle) ||
        nextSingle <= 0
      ) {
        return {
          ok: false,
          error: 'All three monthly room rates must be positive numbers greater than ₱0.',
        };
      }

      const rateForType = (type: RoomType): number => {
        switch (type) {
          case RoomType.QUAD:
            return nextQuad;
          case RoomType.DOUBLE:
            return nextDouble;
          case RoomType.SINGLE:
            return nextSingle;
        }
      };

      setRooms((prev) =>
        prev.map((r) => ({
          ...r,
          monthly_rate: rateForType(r.type),
        }))
      );

      if (shouldUpdateActive) {
        const roomTypeByBedId = new Map<string, RoomType>();
        const roomById = new Map<string, Room>();
        rooms.forEach((r) => roomById.set(r.id, r));
        beds.forEach((b) => {
          const room = roomById.get(b.room_id);
          if (room) roomTypeByBedId.set(b.id, room.type);
        });

        setContracts((prev) =>
          prev.map((c) => {
            if (c.status !== 'ACTIVE') return c;
            const roomType = roomTypeByBedId.get(c.bed_id);
            return roomType ? { ...c, monthly_rate: rateForType(roomType) } : c;
          })
        );
      }

      appendLog(
        'Updated Monthly Room Rates',
        'Room',
        'Tier Rates',
        `Quad ₱${nextQuad.toLocaleString()} · Double ₱${nextDouble.toLocaleString()} · Single ₱${nextSingle.toLocaleString()}`,
        `Updated monthly room rates across all Quad (₱${nextQuad.toLocaleString()}), Double (₱${nextDouble.toLocaleString()}), and Single (₱${nextSingle.toLocaleString()}) rooms${
          shouldUpdateActive ? ' (including active contracts)' : ' (new contracts only)'
        }.`
      );

      return { ok: true };
    },
    [requireRole, rooms, beds, appendLog]
  );

  const roleLabel = useMemo(() => {
    if (!currentUser) return 'Guest';
    if (currentUser.role === UserRole.OWNER) return 'Owner';
    if (currentUser.role === UserRole.CARETAKER) return 'Caretaker';
    return currentUser.first_name;
  }, [currentUser]);

  const roleTabs = useMemo(
    () => (currentUser ? getTabsForRole(currentUser.role) : []),
    [currentUser]
  );

  const value: AppContextValue = {
    route,
    navigate,
    viewMode,
    setViewMode,
    currentUser,
    activeTab,
    setActiveTab,
    users,
    rooms,
    beds,
    tenants,
    contracts,
    billingStatements,
    payments,
    notifications,
    visibleNotifications,
    unreadNotificationCount,
    activityLogs,
    roleLabel,
    roleTabs,
    totalUnpaidBalances,
    selectedTenantForHistory,
    setSelectedTenantForHistory,
    login,
    quickDemoLogin,
    registerBoarder,
    checkFlaggedDebt,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    deleteAllNotifications,
    updateRoomStatus,
    toggleBedAvailability,
    assignBedWithContract,
    generateMonthlyBills,
    previewNextBillingCycle,
    checkOverdueBills,
    recordCashPayment,
    recordAdvanceRentPayment,
    nextSuggestedOrNumber,
    getTenantUnpaidTotal,
    processNormalMoveOut,
    processForcedMoveOut,
    settleFlaggedDebt,
    addStaffAccount,
    resetUserPassword,
    changeOwnPassword,
    updateRoomRate,
    updateRoomRatesByType,
    deleteTenantAccount,
    createRoom,
    deleteRoom,
    createBedSlot,
    deleteBedSlot,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
