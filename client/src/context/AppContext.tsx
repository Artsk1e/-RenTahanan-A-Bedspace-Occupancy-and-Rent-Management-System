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
  mode: 'PENDING' | 'WALKIN';
  tenant_id?: string;
  first_name?: string;
  last_name?: string;
  contact_number?: string;
  emergency_contact?: string;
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

interface AppContextValue {
  route: AppRoute;
  navigate: (to: AppRoute) => void;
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
  updateRoomStatus: (roomId: string, status: RoomStatus) => void;
  toggleBedAvailability: (bedId: string) => void;
  assignBedWithContract: (payload: AssignBedContractPayload) => AssignBedContractResult;
  generateMonthlyBills: () => { createdCount: number; billingMonth: string };
  previewNextBillingCycle: () => {
    billingMonth: string;
    dueDate: string;
    pendingCount: number;
    totalAmount: number;
    complete: boolean;
  };
  checkOverdueBills: () => { markedCount: number; warnedCount: number };
  recordCashPayment: (payload: CashPaymentPayload) => CashPaymentResult;
  nextSuggestedOrNumber: string;
  getTenantUnpaidTotal: (tenantId: string) => number;
  processNormalMoveOut: (tenantId: string) => MoveOutResult;
  processForcedMoveOut: (tenantId: string, reason?: string) => MoveOutResult;
  settleFlaggedDebt: (tenantId: string) => void;
  addStaffAccount: (payload: AddStaffPayload) => { ok: boolean; error?: string };
  resetUserPassword: (userId: string, newPassword: string) => { ok: boolean; error?: string };
  updateRoomRate: (roomId: string, monthlyRate: number) => void;
  updateRoomRatesByType: (rates: {
    quad: number;
    double: number;
    single: number;
  }) => AdminActionResult;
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
      return ['Occupancy', 'Billing', 'Users', 'Settings'];
    case UserRole.CARETAKER:
      return ['Occupancy', 'Billing', 'Users', 'Settings'];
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

const BILLING_MONTH_SEQUENCE = [
  { label: 'November 2026', dueDate: '2026-11-15' },
  { label: 'December 2026', dueDate: '2026-12-15' },
  { label: 'January 2027', dueDate: '2027-01-15' },
  { label: 'February 2027', dueDate: '2027-02-15' },
];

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

  const navigate = useCallback((to: AppRoute) => {
    setRoute(to);
    if (typeof window !== 'undefined' && window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
  }, []);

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
      navigate('/login');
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

      const now = new Date().toISOString();
      const newUserId = `usr-tenant-${Date.now()}`;
      const newTenantId = `ten-${Date.now()}`;

      const newUser: User = {
        id: newUserId,
        username: payload.username.trim(),
        email: `${cleanUsername}@boarder.rentahanan.ph`,
        password: payload.password,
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
        message: `${newTenant.first_name} ${newTenant.last_name} created a boarder account and awaits on-site bed assignment & contract signing.`,
        category: 'SIGNUP',
        is_read: false,
        created_at: now,
      };

      const tenantWelcome: AppNotification = {
        id: `notif-${Date.now()}-tenant`,
        target_roles: [UserRole.TENANT],
        target_user_id: newUserId,
        title: 'Welcome to Evelyn’s Lady’s Dormitory',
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

  const updateRoomStatus = useCallback(
    (roomId: string, status: RoomStatus) => {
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
    [rooms, appendLog]
  );

  const toggleBedAvailability = useCallback(
    (bedId: string) => {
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
    [beds, appendLog]
  );

  const assignBedWithContract = useCallback(
    (payload: AssignBedContractPayload): AssignBedContractResult => {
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
      let assignedTenant: Tenant | undefined;

      if (payload.mode === 'PENDING') {
        assignedTenant = tenants.find((t) => t.id === payload.tenant_id);
        if (!assignedTenant) {
          return { ok: false, error: 'Please select an unassigned ACTIVE boarder.' };
        }

        // FR-01.5 Anti-double-booking check on Tenant
        const tenantHasActiveContract = contracts.some(
          (c) => c.tenant_id === assignedTenant!.id && c.status === 'ACTIVE'
        );
        if (assignedTenant.bed_id || tenantHasActiveContract) {
          return {
            ok: false,
            error: `Double-booking blocked: ${assignedTenant.first_name} ${assignedTenant.last_name} already holds an ACTIVE contract.`,
          };
        }

        setTenants((prev) =>
          prev.map((t) =>
            t.id === assignedTenant!.id
              ? { ...t, bed_id: targetBed.id, status: TenantStatus.ACTIVE }
              : t
          )
        );
      } else {
        const fName = (payload.first_name ?? '').trim();
        const lName = (payload.last_name ?? '').trim();
        const phone = (payload.contact_number ?? '').trim();
        const emergency = (payload.emergency_contact ?? '').trim();

        if (!fName || !lName || !phone || !emergency) {
          return {
            ok: false,
            error: 'Please complete all boarder details.',
          };
        }

        const flagged = checkFlaggedDebt(fName, lName, phone);
        if (flagged) {
          return {
            ok: false,
            flaggedTenant: flagged,
            error: `Blocked: ${flagged.first_name} ${flagged.last_name} has an unsettled balance of ₱${flagged.unpaid_balance.toLocaleString()}.`,
          };
        }

        const newTenantId = `ten-${Date.now()}`;
        const walkInTenant: Tenant = {
          id: newTenantId,
          user_id: null,
          first_name: fName,
          last_name: lName,
          contact_number: phone,
          emergency_contact: emergency,
          bed_id: targetBed.id,
          status: TenantStatus.ACTIVE,
          unpaid_balance: 0,
          overdue_warning_count: 0,
          eviction_eligible_date: null,
          registered_at: now,
        };
        assignedTenant = walkInTenant;
        setTenants((prev) => [walkInTenant, ...prev]);
      }

      setBeds((prev) =>
        prev.map((b) =>
          b.id === targetBed.id
            ? { ...b, status: BedStatus.OCCUPIED, tenant_id: assignedTenant!.id }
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
    [beds, contracts, tenants, rooms, currentUser, checkFlaggedDebt, appendLog]
  );

  // Shared computation so preview and generation never disagree.
  const computeNextBillingTarget = useCallback(() => {
    const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');

    let targetCycle = BILLING_MONTH_SEQUENCE[0];
    for (const cycle of BILLING_MONTH_SEQUENCE) {
      const hasUnbilled = activeContracts.some(
        (c) =>
          !billingStatements.some(
            (b) => b.contract_id === c.id && b.billing_month === cycle.label
          )
      );
      if (hasUnbilled) {
        targetCycle = cycle;
        break;
      }
    }

    const pending = activeContracts.filter(
      (c) =>
        !billingStatements.some(
          (b) => b.contract_id === c.id && b.billing_month === targetCycle.label
        )
    );

    return { targetCycle, pending };
  }, [contracts, billingStatements]);

  // Failsafe preview: what "Start New Month" would do, without doing it.
  const previewNextBillingCycle = useCallback(() => {
    const { targetCycle, pending } = computeNextBillingTarget();
    return {
      billingMonth: targetCycle.label,
      dueDate: targetCycle.dueDate,
      pendingCount: pending.length,
      totalAmount: pending.reduce(
        (sum, c) => sum + c.monthly_rate + BUNDLED_UTILITY_FEE,
        0
      ),
      complete: pending.length === 0,
    };
  }, [computeNextBillingTarget]);

  const generateMonthlyBills = useCallback(() => {
    const activeContracts = contracts.filter((c) => c.status === 'ACTIVE');
    const { targetCycle } = computeNextBillingTarget();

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
      const bundledUtilities = BUNDLED_UTILITY_FEE;
      const amountDue = baseRent + bundledUtilities;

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

      appendLog(
        'Generated Monthly Bills',
        'BillingStatement',
        'UNBILLED',
        `${newStatements.length} UNPAID (${targetCycle.label})`,
        `Generated ${newStatements.length} UNPAID statements for ${targetCycle.label} (bundled utilities included) and notified tenants.`,
        undefined,
        undefined,
        { amount: newStatements.reduce((sum, b) => sum + b.amount_due, 0) }
      );
    }

    return {
      createdCount: newStatements.length,
      billingMonth: targetCycle.label,
    };
  }, [contracts, billingStatements, beds, tenants, appendLog, computeNextBillingTarget]);

  const checkOverdueBills = useCallback(() => {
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
      tenantUpdates.set(b.tenant_id, {
        increment: (prev?.increment ?? 0) + 1,
        evictionDate,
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
        return {
          ...t,
          status: TenantStatus.ACTIVE,
          overdue_warning_count: t.overdue_warning_count + upd.increment,
          eviction_eligible_date: upd.evictionDate,
        };
      })
    );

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

    appendLog(
      'Checked Overdue Statements',
      'BillingStatement',
      'UNPAID',
      `OVERDUE (+${pastDueUnpaid.length} new, +${weeklyWarningDue.length} weekly warnings)`,
      `Flagged ${pastDueUnpaid.length} past-due bills and incremented weekly overdue warnings on ${affectedBedCodes.size} bed(s).`
    );

    return { markedCount: pastDueUnpaid.length, warnedCount: weeklyWarningDue.length };
  }, [billingStatements, appendLog]);

  // FR-05: overdue surfacing is the system's job, not the caretaker's memory.
  // Runs once per session; checkOverdueBills no-ops when nothing is due.
  const overdueAutoRanRef = useRef(false);
  useEffect(() => {
    if (overdueAutoRanRef.current) return;
    overdueAutoRanRef.current = true;
    checkOverdueBills();
  }, [checkOverdueBills]);

  const nextSuggestedOrNumber = useMemo(() => {
    const baseNum = 150 + payments.length;
    return `OR-2026-${String(baseNum).padStart(4, '0')}`;
  }, [payments.length]);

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
          error: 'Please check the confirmation that the tenant confirmed cash payment & OR issuance.',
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
    [billingStatements, payments, tenants, currentUser, appendLog]
  );

  const processNormalMoveOut = useCallback(
    (tenantId: string): MoveOutResult => {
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
    [tenants, contracts, beds, getTenantUnpaidTotal, appendLog]
  );

  const processForcedMoveOut = useCallback(
    (tenantId: string, reason = 'Owner-Approved Forced Move-Out'): MoveOutResult => {
      if (currentUser?.role !== UserRole.OWNER) {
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

      setBillingStatements((prev) =>
        prev.map((b) =>
          b.tenant_id === tenantId &&
          (b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE)
            ? {
                ...b,
                amount_paid: depositCoversAll ? b.amount_due : b.amount_paid,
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

      const exitedBed = tenant.bed_id ? beds.find((b) => b.id === tenant.bed_id) : undefined;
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
    [currentUser, tenants, contracts, beds, getTenantUnpaidTotal, appendLog]
  );

  const settleFlaggedDebt = useCallback(
    (tenantId: string) => {
      const tenant = tenants.find((t) => t.id === tenantId);
      if (!tenant) return;
      const oldDebt = tenant.unpaid_balance;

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
    [tenants, appendLog]
  );

  const addStaffAccount = useCallback(
    (payload: AddStaffPayload): { ok: boolean; error?: string } => {
      const cleanUsername = payload.username.trim().toLowerCase();
      if (!cleanUsername || !payload.password) {
        return { ok: false, error: 'Username and password are required.' };
      }
      if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        return { ok: false, error: 'Username already exists.' };
      }

      const roleTitle = payload.role === UserRole.OWNER ? 'Owner' : 'Caretaker';
      const newUser: User = {
        id: `usr-staff-${Date.now()}`,
        username: payload.username.trim(),
        email: `${cleanUsername}@rentahanan.ph`,
        password: payload.password,
        role: payload.role,
        first_name: payload.first_name?.trim() || roleTitle,
        last_name: payload.last_name?.trim() || 'Staff',
        contact_number: '0917-000-0000',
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
    [users, appendLog]
  );

  const resetUserPassword = useCallback(
    (userId: string, newPassword: string): { ok: boolean; error?: string } => {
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
    [users, appendLog]
  );

  const updateRoomRate = useCallback(
    (roomId: string, monthlyRate: number) => {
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
    [rooms, appendLog]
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
    (rates: { quad: number; double: number; single: number }): AdminActionResult => {
      if (currentUser?.role !== UserRole.OWNER) {
        return { ok: false, error: 'Only the Owner can update monthly room rates.' };
      }

      const nextQuad = Math.round(rates.quad);
      const nextDouble = Math.round(rates.double);
      const nextSingle = Math.round(rates.single);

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
            return 2000;
          case RoomType.DOUBLE:
            return 3500;
          case RoomType.SINGLE:
            return 5000;
        }
      };

      const roomTypeByBedId = new Map<string, RoomType>();
      const roomById = new Map<string, Room>();
      rooms.forEach((r) => roomById.set(r.id, r));
      beds.forEach((b) => {
        const room = roomById.get(b.room_id);
        if (room) roomTypeByBedId.set(b.id, room.type);
      });

      setRooms((prev) =>
        prev.map((r) => ({
          ...r,
          monthly_rate: rateForType(r.type),
        }))
      );

      setContracts((prev) =>
        prev.map((c) => {
          if (c.status !== 'ACTIVE') return c;
          const roomType = roomTypeByBedId.get(c.bed_id);
          return roomType ? { ...c, monthly_rate: rateForType(roomType) } : c;
        })
      );

      appendLog(
        'Updated Monthly Room Rates',
        'Room',
        'Tier Rates',
        `Quad ₱${nextQuad.toLocaleString()} · Double ₱${nextDouble.toLocaleString()} · Single ₱${nextSingle.toLocaleString()}`,
        `Updated monthly room rates across all Quad (₱${nextQuad.toLocaleString()}), Double (₱${nextDouble.toLocaleString()}), and Single (₱${nextSingle.toLocaleString()}) rooms.`
      );

      return { ok: true };
    },
    [currentUser, rooms, beds, appendLog]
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
    updateRoomStatus,
    toggleBedAvailability,
    assignBedWithContract,
    generateMonthlyBills,
    previewNextBillingCycle,
    checkOverdueBills,
    recordCashPayment,
    nextSuggestedOrNumber,
    getTenantUnpaidTotal,
    processNormalMoveOut,
    processForcedMoveOut,
    settleFlaggedDebt,
    addStaffAccount,
    resetUserPassword,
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
