import {
  ActivityLog,
  AppNotification,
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

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';
const AUTH_TOKEN_KEY = 'rentahanan_auth_token';
const TIER_RATES_KEY = 'rentahanan_tier_rates';

export interface TierRates {
  SINGLE: number;
  DOUBLE: number;
  QUAD: number;
}

const DEFAULT_TIER_RATES: TierRates = {
  SINGLE: 5000,
  DOUBLE: 3500,
  QUAD: 2000,
};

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

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorizedHandler: UnauthorizedHandler | null = null;

export function setOnUnauthorized(handler: UnauthorizedHandler | null) {
  onUnauthorizedHandler = handler;
}

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string) {
  try {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthToken() {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadTierRates(): TierRates {
  try {
    const raw = window.localStorage.getItem(TIER_RATES_KEY);
    if (!raw) return DEFAULT_TIER_RATES;
    const parsed = JSON.parse(raw) as Partial<TierRates>;
    return {
      SINGLE: Number(parsed.SINGLE) > 0 ? Number(parsed.SINGLE) : DEFAULT_TIER_RATES.SINGLE,
      DOUBLE: Number(parsed.DOUBLE) > 0 ? Number(parsed.DOUBLE) : DEFAULT_TIER_RATES.DOUBLE,
      QUAD: Number(parsed.QUAD) > 0 ? Number(parsed.QUAD) : DEFAULT_TIER_RATES.QUAD,
    };
  } catch {
    return DEFAULT_TIER_RATES;
  }
}

export function saveTierRates(rates: TierRates): void {
  try {
    window.localStorage.setItem(TIER_RATES_KEY, JSON.stringify(rates));
  } catch {
    // Ignore storage errors
  }
}

export function getRateForRoomType(type: RoomType, rates?: TierRates): number {
  const active = rates ?? loadTierRates();
  switch (type) {
    case RoomType.SINGLE:
      return active.SINGLE;
    case RoomType.QUAD:
      return active.QUAD;
    case RoomType.DOUBLE:
    default:
      return active.DOUBLE;
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRedirect?: boolean } = {}
): Promise<T> {
  const { skipAuthRedirect = false, headers, ...rest } = options;
  const token = getAuthToken();

  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((headers as Record<string, string>) || {}),
  };
  if (token) {
    mergedHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: mergedHeaders,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    if (res.status === 401 && !skipAuthRedirect && onUnauthorizedHandler) {
      clearAuthToken();
      onUnauthorizedHandler();
    }
    const msg =
      (data && (data.error || data.message)) ||
      `Request failed with status ${res.status}`;
    throw new ApiError(msg, res.status, data?.details);
  }

  return data as T;
}

function toIsoDateOnly(raw: unknown): string {
  if (!raw) return '';
  const str = String(raw);
  return str.length >= 10 ? str.slice(0, 10) : str;
}

function toBillingMonthLabel(isoDate: string): string {
  if (!isoDate || isoDate.length < 7) return isoDate;
  const [y, m] = isoDate.slice(0, 7).split('-').map(Number);
  const name = MONTH_NAMES[(m || 1) - 1] ?? 'January';
  return `${name} ${y}`;
}

function titleCaseFromUsername(username: string): { first: string; last: string } {
  const parts = username
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
  return {
    first: parts[0] || username,
    last: parts.slice(1).join(' '),
  };
}

function stringifyAuditValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'string') return val;
  try {
    const str = JSON.stringify(val);
    return str.length > 140 ? `${str.slice(0, 137)}...` : str;
  } catch {
    return String(val);
  }
}

export function mapUser(raw: Record<string, unknown>, tenantProfile?: Record<string, unknown> | null): User {
  const username = String(raw.username ?? '');
  const fallback = titleCaseFromUsername(username);
  const first = String(raw.first_name ?? tenantProfile?.first_name ?? fallback.first);
  const last = String(raw.last_name ?? tenantProfile?.last_name ?? fallback.last);
  return {
    id: String(raw.user_id ?? raw.userId ?? raw.id ?? ''),
    username,
    role: (String(raw.role ?? UserRole.TENANT).toUpperCase() as UserRole) || UserRole.TENANT,
    first_name: first,
    last_name: last,
    contact_number: raw.contact_number
      ? String(raw.contact_number)
      : tenantProfile?.contact_number
      ? String(tenantProfile.contact_number)
      : undefined,
    created_at: String(raw.created_at ?? new Date().toISOString()),
    rulesAcknowledged:
      raw.rulesAcknowledged === undefined ? true : Boolean(raw.rulesAcknowledged),
  };
}

export function mapRoom(raw: Record<string, unknown>, rates?: TierRates): Room {
  const type = String(raw.type ?? RoomType.DOUBLE).toUpperCase() as RoomType;
  return {
    id: String(raw.room_id ?? raw.id ?? ''),
    room_number: String(raw.room_number ?? ''),
    floor_level: Number(raw.floor_level ?? 2),
    type,
    capacity: Number(raw.capacity ?? 1),
    monthly_rate: Number(raw.monthly_rate ?? getRateForRoomType(type, rates)),
    status: String(raw.status ?? RoomStatus.ACTIVE).toUpperCase() as RoomStatus,
  };
}

export function mapBed(raw: Record<string, unknown>): Bed {
  return {
    id: String(raw.bed_id ?? raw.id ?? ''),
    room_id: String(raw.room_id ?? ''),
    bed_code: String(raw.bed_code ?? ''),
    status: String(raw.status ?? BedStatus.VACANT).toUpperCase() as BedStatus,
    tenant_id: raw.tenant_id !== null && raw.tenant_id !== undefined ? String(raw.tenant_id) : null,
  };
}

export function mapTenant(raw: Record<string, unknown>): Tenant {
  return {
    id: String(raw.tenant_id ?? raw.id ?? ''),
    user_id: raw.user_id !== null && raw.user_id !== undefined ? String(raw.user_id) : null,
    first_name: String(raw.first_name ?? ''),
    last_name: String(raw.last_name ?? ''),
    contact_number: String(raw.contact_number ?? ''),
    emergency_contact: String(raw.emergency_contact ?? ''),
    bed_id: raw.bed_id !== null && raw.bed_id !== undefined ? String(raw.bed_id) : null,
    status: String(raw.status ?? TenantStatus.ACTIVE).toUpperCase() as TenantStatus,
    unpaid_balance: Number(raw.unpaid_balance ?? 0),
    overdue_warning_count: Number(raw.overdue_warning_count ?? 0),
    eviction_eligible_date: raw.eviction_eligible_date ? toIsoDateOnly(raw.eviction_eligible_date) : null,
    registered_at: String(raw.created_at ?? raw.registered_at ?? new Date().toISOString()),
  };
}

export function mapContract(raw: Record<string, unknown>): Contract {
  return {
    id: String(raw.contract_id ?? raw.id ?? ''),
    tenant_id: String(raw.tenant_id ?? ''),
    bed_id: String(raw.bed_id ?? ''),
    created_by_user_id:
      raw.created_by_user_id !== null && raw.created_by_user_id !== undefined
        ? String(raw.created_by_user_id)
        : '',
    monthly_rate: Number(raw.monthly_rate ?? 0),
    advance_rent_paid: Number(raw.advance_rent_paid ?? 0),
    deposit_paid: Number(raw.deposit_paid ?? 0),
    start_date: toIsoDateOnly(raw.start_date),
    end_date: raw.end_date ? toIsoDateOnly(raw.end_date) : null,
    signature_base64: raw.signature_base64 ? String(raw.signature_base64) : '',
    status: String(raw.status ?? 'ACTIVE').toUpperCase() as Contract['status'],
  };
}

export function mapBillingStatement(raw: Record<string, unknown>): BillingStatement {
  const amountDue = Number(raw.amount_due ?? 0);
  const status = String(raw.status ?? BillingStatus.UNPAID).toUpperCase() as BillingStatus;
  const billingDate = toIsoDateOnly(raw.billing_date || raw.due_date);
  const dueDate = toIsoDateOnly(raw.due_date || raw.billing_date);
  return {
    id: String(raw.billing_statement_id ?? raw.id ?? ''),
    contract_id: String(raw.contract_id ?? ''),
    tenant_id: String(raw.tenant_id ?? ''),
    bed_code: String(raw.bed_code ?? ''),
    billing_month: raw.billing_month ? String(raw.billing_month) : toBillingMonthLabel(billingDate || dueDate),
    base_rent: amountDue,
    amount_due: amountDue,
    amount_paid: status === BillingStatus.PAID ? amountDue : 0,
    due_date: dueDate,
    overdue_warning_count: Number(raw.overdue_warning_count ?? 0),
    eviction_eligible_date: raw.eviction_eligible_date ? toIsoDateOnly(raw.eviction_eligible_date) : null,
    status,
  };
}

export function mapPayment(raw: Record<string, unknown>): Payment {
  const tenantName = [raw.first_name, raw.last_name].filter(Boolean).join(' ').trim();
  const paidAt = String(raw.payment_date ?? raw.paid_at ?? new Date().toISOString());
  return {
    id: String(raw.payment_id ?? raw.id ?? ''),
    billing_statement_id:
      raw.billing_statement_id !== null && raw.billing_statement_id !== undefined
        ? String(raw.billing_statement_id)
        : null,
    tenant_id: String(raw.tenant_id ?? ''),
    tenant_name: tenantName || undefined,
    bed_code: String(raw.bed_code ?? ''),
    or_number: String(raw.or_number ?? ''),
    amount_paid: Number(raw.amount_paid ?? 0),
    payment_method: 'Cash',
    payment_date: toIsoDateOnly(paidAt),
    remarks: String(raw.remarks ?? ''),
    signature_verified: Boolean(raw.signature_verified),
    paid_at: paidAt,
    logged_by_user_id:
      raw.logged_by_user_id !== null && raw.logged_by_user_id !== undefined
        ? String(raw.logged_by_user_id)
        : '',
    recorded_by_role: (String(raw.recorded_by_role ?? UserRole.CARETAKER).toUpperCase() as UserRole) || UserRole.CARETAKER,
  };
}

export function mapNotification(raw: Record<string, unknown>, currentUserRole: UserRole): AppNotification {
  const rawType = String(raw.type ?? 'SYSTEM').toUpperCase();
  const category: AppNotification['category'] =
    rawType === 'SIGNUP' || rawType === 'OVERDUE' || rawType === 'PAYMENT' || rawType === 'SYSTEM'
      ? rawType
      : 'SYSTEM';
  return {
    id: String(raw.notification_id ?? raw.id ?? ''),
    target_roles: [currentUserRole],
    target_user_id: raw.user_id !== null && raw.user_id !== undefined ? String(raw.user_id) : undefined,
    title: String(raw.title ?? ''),
    message: String(raw.message ?? ''),
    category,
    is_read: Boolean(raw.is_read),
    created_at: String(raw.created_at ?? new Date().toISOString()),
  };
}

function parseAuditRecord(val: unknown): Record<string, unknown> | null {
  if (!val) return null;
  if (typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed.startsWith('{')) return null;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function mapActivityLog(raw: Record<string, unknown>): ActivityLog {
  const hasRole = raw.role !== null && raw.role !== undefined && String(raw.role).trim() !== '';
  const actorRole = hasRole
    ? ((String(raw.role).toUpperCase() as UserRole) || UserRole.OWNER)
    : UserRole.OWNER;
  const actorLabel = raw.username
    ? String(raw.username)
    : !hasRole
    ? 'System'
    : actorRole === UserRole.OWNER
    ? 'Owner'
    : actorRole === UserRole.CARETAKER
    ? 'Caretaker'
    : 'Tenant';
  const oldData = parseAuditRecord(raw.old_value);
  const newData = parseAuditRecord(raw.new_value);
  const data = newData ?? oldData;
  const entityType = String(raw.entity_type ?? '');
  const entityId =
    raw.entity_id !== null && raw.entity_id !== undefined ? String(raw.entity_id) : undefined;
  const rawAmount = data?.amount_paid ?? data?.amount_due ?? data?.monthly_rate;
  const parsedAmount = rawAmount !== undefined && rawAmount !== null ? Number(rawAmount) : NaN;
  return {
    id: String(raw.log_id ?? raw.id ?? ''),
    actor_role: actorRole,
    actor_label: actorLabel,
    action: String(raw.action ?? ''),
    entity_type: entityType,
    entity_id: entityId,
    old_value: stringifyAuditValue(raw.old_value),
    new_value: stringifyAuditValue(raw.new_value),
    old_data: oldData,
    new_data: newData,
    details: `${raw.action ?? ''} on ${entityType}${entityId ? ` #${entityId}` : ''}`,
    created_at: String(raw.created_at ?? new Date().toISOString()),
    or_number: data?.or_number ? String(data.or_number) : undefined,
    amount: Number.isFinite(parsedAmount) ? parsedAmount : undefined,
    tenant_id:
      data?.tenant_id !== undefined && data?.tenant_id !== null
        ? String(data.tenant_id)
        : entityType.toLowerCase() === 'tenants'
        ? entityId
        : undefined,
    bed_code: data?.bed_code ? String(data.bed_code) : undefined,
  };
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    apiRequest<{
      message: string;
      token: string;
      user: Record<string, unknown>;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
      skipAuthRedirect: true,
    }),

  registerTenant: (payload: {
    username: string;
    password: string;
    firstName: string;
    lastName: string;
    contactNumber: string;
    emergencyContact: string;
    agreedToRules?: boolean;
  }) =>
    apiRequest<{
      message: string;
      token: string;
      user: Record<string, unknown>;
      tenant: Record<string, unknown>;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRedirect: true,
    }),

  getMe: () =>
    apiRequest<{
      user: Record<string, unknown>;
      tenantProfile: Record<string, unknown> | null;
    }>('/api/auth/me'),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ message: string }>('/api/auth/password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
      skipAuthRedirect: true,
    }),

  acknowledgeRules: () =>
    apiRequest<{ message: string; rulesAcknowledged: boolean }>(
      '/api/auth/acknowledge-rules',
      { method: 'POST' }
    ),

  // Users (Owner only)
  getUsers: () => apiRequest<Record<string, unknown>[]>('/api/users'),

  createStaff: (payload: { username: string; password: string; role: 'CARETAKER' | 'OWNER' }) =>
    apiRequest<Record<string, unknown>>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetUserPassword: (userId: string, newPassword: string) =>
    apiRequest<{ message: string; user: Record<string, unknown> }>(
      `/api/users/${Number(userId)}/password`,
      {
        method: 'PATCH',
        body: JSON.stringify({ newPassword }),
      }
    ),

  deleteUser: (userId: string) =>
    apiRequest<{ message: string; user: Record<string, unknown> }>(
      `/api/users/${Number(userId)}`,
      { method: 'DELETE' }
    ),

  // Rooms
  getRooms: (all = false) =>
    apiRequest<Record<string, unknown>[]>(
      all ? '/api/rooms/all?limit=500' : '/api/rooms?limit=500'
    ),

  createRoom: (payload: {
    roomNumber: string;
    type: RoomType;
    capacity: number;
    floorLevel: number;
  }) =>
    apiRequest<Record<string, unknown>>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRoom: (
    roomId: string,
    payload: Partial<{
      roomNumber: string;
      type: RoomType;
      capacity: number;
      floorLevel: number;
      status: RoomStatus;
    }>
  ) =>
    apiRequest<Record<string, unknown>>(`/api/rooms/${Number(roomId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteRoom: (roomId: string) =>
    apiRequest<{ message: string }>(`/api/rooms/${Number(roomId)}`, {
      method: 'DELETE',
    }),

  // Beds
  getBeds: () => apiRequest<Record<string, unknown>[]>('/api/beds'),

  createBed: (payload: { roomId: number; bedCode: string }) =>
    apiRequest<Record<string, unknown>>('/api/beds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBedStatus: (bedId: string, status: BedStatus) =>
    apiRequest<Record<string, unknown>>(`/api/beds/${Number(bedId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteBed: (bedId: string) =>
    apiRequest<{ message: string }>(`/api/beds/${Number(bedId)}`, {
      method: 'DELETE',
    }),

  // Tenants
  getTenants: () => apiRequest<Record<string, unknown>[]>('/api/tenants?limit=500'),

  getMyTenantProfile: () => apiRequest<Record<string, unknown>>('/api/tenants/profile'),

  vacateTenant: (tenantId: string) =>
    apiRequest<{
      message: string;
      refundAmount: number;
      newStatus: TenantStatus;
    }>(`/api/tenants/${Number(tenantId)}/vacate`, { method: 'POST' }),

  forceMoveOut: (tenantId: string, reason?: string) =>
    apiRequest<{
      message: string;
      refundAmount: number;
      remainingDebt: number;
      newStatus: TenantStatus;
    }>(`/api/tenants/${Number(tenantId)}/force-move-out`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  settleFlaggedDebt: (tenantId: string) =>
    apiRequest<{ message: string }>(`/api/tenants/${Number(tenantId)}/settle-debt`, {
      method: 'POST',
    }),

  // Contracts
  getContracts: (all = true) =>
    apiRequest<Record<string, unknown>[]>(
      all ? '/api/contracts?all=true&limit=500' : '/api/contracts?limit=500'
    ),

  getContractsByTenant: (tenantId: string) =>
    apiRequest<Record<string, unknown>>(`/api/contracts/tenant/${Number(tenantId)}`),

  getTenantContractHistory: (tenantId: string) =>
    apiRequest<Record<string, unknown>[]>(`/api/contracts/tenant/${Number(tenantId)}?all=true`),

  createContract: (payload: {
    tenantId: number;
    bedId: number;
    monthlyRate: number;
    advanceRentPaid: number;
    depositPaid: number;
    startDate: string;
    endDate: string;
    signatureBase64: string;
  }) =>
    apiRequest<Record<string, unknown>>('/api/contracts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateContractRatesByType: (payload: { quad: number; double: number; single: number }) =>
    apiRequest<{ message: string; updatedCount: number }>('/api/contracts/rates', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Billing
  getAllBilling: () => apiRequest<Record<string, unknown>[]>('/api/billing?limit=1000'),

  getBillingByTenant: (tenantId: string) =>
    apiRequest<Record<string, unknown>[]>(`/api/billing/tenant/${Number(tenantId)}`),

  generateMonthlyBills: () =>
    apiRequest<{
      message: string;
      created?: number;
      createdCount?: number;
      statements?: Record<string, unknown>[];
      billingMonth?: string;
    }>('/api/billing/generate-monthly', { method: 'POST' }),

  checkOverdueBills: () =>
    apiRequest<{
      message: string;
      markedCount?: number;
      warnedCount?: number;
      markedOverdue?: number;
      warned?: number;
    }>('/api/billing/check-overdue', { method: 'POST' }),

  // Payments
  getAllPayments: () => apiRequest<Record<string, unknown>[]>('/api/payments?limit=1000'),

  getPaymentsByTenant: (tenantId: string) =>
    apiRequest<Record<string, unknown>[]>(`/api/payments/tenant/${Number(tenantId)}`),

  recordPayment: (payload: {
    billingStatementId: number;
    amount: number;
    orNumber: string;
    signatureVerified: true;
    paymentDate?: string;
    remarks?: string;
  }) =>
    apiRequest<{
      message?: string;
      payment: Record<string, unknown>;
      statement?: Record<string, unknown>;
      remainingBalance?: number;
    }>('/api/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordAdvancePayment: (payload: {
    tenantId: number;
    monthsCount: number;
    orNumber: string;
    signatureVerified: true;
    paymentDate?: string;
    remarks?: string;
  }) =>
    apiRequest<{
      message?: string;
      payments?: Record<string, unknown>[];
      statements?: Record<string, unknown>[];
      coveredMonths?: string[];
      coveredUntil?: string;
      nextUnpaidMonth?: string;
      nextDueDate?: string;
      remainingBalance?: number;
    }>('/api/payments/advance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Notifications
  getNotifications: () => apiRequest<Record<string, unknown>[]>('/api/notifications'),

  markNotificationRead: (notificationId: string) =>
    apiRequest<Record<string, unknown>>(`/api/notifications/${Number(notificationId)}/read`, {
      method: 'PATCH',
    }),

  deleteNotification: (notificationId: string) =>
    apiRequest<{ message: string }>(`/api/notifications/${Number(notificationId)}`, {
      method: 'DELETE',
    }),

  deleteAllNotifications: () =>
    apiRequest<{ message: string }>('/api/notifications', { method: 'DELETE' }),

  // Audit Logs (Owner only)
  getAuditLogs: () =>
    apiRequest<{ logs: Record<string, unknown>[]; total: number }>(
      '/api/audit/logs?limit=200'
    ),
};
