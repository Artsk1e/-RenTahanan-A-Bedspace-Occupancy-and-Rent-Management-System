export enum UserRole {
  OWNER = 'OWNER',
  CARETAKER = 'CARETAKER',
  TENANT = 'TENANT',
}

export enum RoomType {
  SINGLE = 'SINGLE',
  DOUBLE = 'DOUBLE',
  QUAD = 'QUAD',
}

export function formatRoomType(type: RoomType | string): string {
  switch (type) {
    case RoomType.SINGLE:
    case 'Single':
      return 'Single';
    case RoomType.DOUBLE:
    case 'Double':
      return 'Double';
    case RoomType.QUAD:
    case 'Quad':
      return 'Quad';
    default:
      return String(type);
  }
}

export enum RoomStatus {
  ACTIVE = 'ACTIVE',
  UNDER_MAINTENANCE = 'UNDER_MAINTENANCE',
  DECOMMISSIONED = 'DECOMMISSIONED',
}

export enum BedStatus {
  OCCUPIED = 'OCCUPIED',
  VACANT = 'VACANT',
  OVERDUE = 'OVERDUE',
  UNAVAILABLE = 'UNAVAILABLE',
}

export enum TenantStatus {
  ACTIVE = 'ACTIVE',
  MOVED_OUT = 'MOVED_OUT',
  FLAGGED_DEBT = 'FLAGGED_DEBT',
}

export enum BillingStatus {
  PAID = 'PAID',
  UNPAID = 'UNPAID',
  OVERDUE = 'OVERDUE',
}

export type AppRoute = '/' | '/login' | '/signup' | '/app';

export type StaffTab = 'Occupancy' | 'Billing' | 'Boarders' | 'Settings';
export type TenantTab = 'My Room' | 'My Bills' | 'History' | 'Settings';
export type AppTab = StaffTab | TenantTab;

export interface User {
  id: string;
  username: string;
  email?: string;
  password?: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  contact_number?: string;
  created_at: string;
  rulesAcknowledged?: boolean;
}

export interface Room {
  id: string;
  room_number: string;
  floor_level: number;
  type: RoomType;
  capacity: number;
  monthly_rate: number;
  status: RoomStatus;
}

export interface Bed {
  id: string;
  room_id: string;
  bed_code: string;
  status: BedStatus;
  tenant_id: string | null;
}

export interface Tenant {
  id: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  contact_number: string;
  emergency_contact: string;
  bed_id: string | null;
  status: TenantStatus;
  unpaid_balance: number;
  overdue_warning_count: number;
  eviction_eligible_date: string | null;
  flagged_reason?: string;
  registered_at: string;
}

export interface Contract {
  id: string;
  tenant_id: string;
  bed_id: string;
  created_by_user_id: string;
  monthly_rate: number;
  advance_rent_paid: number;
  deposit_paid: number;
  start_date: string;
  end_date: string | null;
  signature_base64: string;
  status: 'ACTIVE' | 'COMPLETED' | 'TERMINATED';
}

export interface BillingStatement {
  id: string;
  contract_id: string;
  tenant_id: string;
  bed_code: string;
  billing_month: string;
  base_rent: number;
  amount_due: number;
  amount_paid: number;
  due_date: string;
  overdue_warning_count: number;
  last_warning_at?: string | null;
  eviction_eligible_date: string | null;
  status: BillingStatus;
}

export interface Payment {
  id: string;
  billing_statement_id: string | null;
  billing_statement_ids?: string[];
  covered_months?: string[];
  tenant_id: string;
  tenant_name?: string;
  bed_code: string;
  or_number: string;
  amount_paid: number;
  payment_method: 'Cash';
  payment_date: string;
  remarks: string;
  signature_verified: boolean;
  paid_at: string;
  logged_by_user_id: string;
  recorded_by_role: UserRole;
}

export interface AppNotification {
  id: string;
  target_roles: UserRole[];
  target_user_id?: string;
  title: string;
  message: string;
  category: 'SIGNUP' | 'OVERDUE' | 'PAYMENT' | 'SYSTEM';
  is_read: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  actor_role: UserRole;
  actor_label: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  old_value: string;
  new_value: string;
  old_data?: Record<string, unknown> | null;
  new_data?: Record<string, unknown> | null;
  details: string;
  created_at: string;
  // Structured fields so the audit never depends on parsing prose (NFR-13).
  or_number?: string;
  amount?: number;
  tenant_id?: string;
  bed_code?: string;
}
