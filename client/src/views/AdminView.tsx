import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  KeyRound,
  LogOut,
  Plus,
  Printer,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import {
  ChangePasswordModal,
  PrivacyAboutModal,
} from '../components/AccountSecurityModals';
import { TenantRulesModal } from '../components/TenantRulesViews';
import { getTodayIsoDate, useApp } from '../context/AppContext';
import { PageDots } from '../components/PageDots';
import { ViewModeToggle } from '../components/ViewModeToggle';
import { Modal } from '../components/Modal';
import { DORMITORY_NAME } from '../constants/dorm';
import {
  ActivityLog,
  Bed,
  BedStatus,
  BillingStatus,
  Payment,
  Room,
  RoomType,
  Tenant,
  User,
  UserRole,
} from '../types/dorm';

type AdminSegment = 'USERS' | 'REPORTS' | 'RATES';
type RoleFilter = 'ALL' | UserRole;
type AuditFilter = 'ALL' | 'PAYMENTS' | 'MOVE_IN_OUT' | 'DEBTS' | 'ADMIN';

interface ParsedAuditEntry {
  id: string;
  filterGroup: Exclude<AuditFilter, 'ALL'>;
  title: string;
  categoryLabel: string;
  badgeClass: string;
  bedRoom: string | null;
  boarderName: string | null;
  amount: string | null;
  reference: string | null;
  summaryText: string;
  performedBy: string;
  formattedDate: string;
  compactDate: string;
  line1Left: string;
  line2Left: string;
}

function formatLogValue(value: string): string {
  return value
    .replace(/\bFLAGGED_DEBT\b/g, 'Unsettled Exit Debt')
    .replace(/\bMOVED_OUT\b/g, 'Moved Out')
    .replace(/\bACTIVE\b/g, 'Active');
}

function formatReadableStatus(raw: string): string {
  switch (raw.trim().toUpperCase()) {
    case 'ACTIVE':
      return 'Active';
    case 'UNDER_MAINTENANCE':
      return 'Under Maintenance';
    case 'DECOMMISSIONED':
      return 'Decommissioned';
    case 'UNAVAILABLE':
      return 'Unavailable';
    case 'VACANT':
      return 'Vacant';
    case 'OCCUPIED':
      return 'Occupied';
    case 'OVERDUE':
      return 'Overdue';
    default:
      return raw;
  }
}

function formatLogTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}

function formatCompactTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

function deriveBedRoomLabel(bedCode: string | null | undefined, roomNum?: string | null): string | null {
  if (bedCode) {
    const cleanBed = bedCode.replace(/^Bed\s+/i, '').trim();
    return `Bed ${cleanBed}`;
  }
  if (roomNum) {
    return `Room ${roomNum}`;
  }
  return null;
}

function safeParseJsonObject(
  obj: Record<string, unknown> | null | undefined,
  rawStr: string
): Record<string, unknown> | null {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
  if (typeof rawStr !== 'string') return null;
  const trimmed = rawStr.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function getStringField(
  record: Record<string, unknown> | null,
  key: string
): string | null {
  if (!record) return null;
  const value = record[key];
  if (value === null || value === undefined || value === '') return null;
  return String(value);
}

function parseAuditLogEntry(
  log: ActivityLog,
  paymentByOr: Map<string, Payment>,
  tenantById: Map<string, Tenant>,
  bedById: Map<string, Bed>,
  roomById: Map<string, Room>
): ParsedAuditEntry {
  const isSystemActor = log.actor_label.trim().toLowerCase() === 'system';
  const roleName = isSystemActor
    ? 'System'
    : log.actor_role === UserRole.OWNER
    ? 'Owner'
    : log.actor_role === UserRole.CARETAKER
    ? 'Caretaker'
    : 'Tenant';
  const performedBy = roleName;
  const formattedDate = formatLogTimestamp(log.created_at);
  const compactDate = formatCompactTimestamp(log.created_at);

  let filterGroup: Exclude<AuditFilter, 'ALL'> = 'ADMIN';
  let title = log.action;
  let categoryLabel = 'Admin';
  let badgeClass = 'bg-[#EFE9DA] text-[#1C1917]';
  let bedRoom: string | null = null;
  let boarderName: string | null = null;
  let amount: string | null = null;
  let reference: string | null = null;
  let summaryText = formatLogValue(log.details);
  let line2Detail: string | null = null;

  const upperAction = log.action.trim().toUpperCase();
  const lowerEntity = log.entity_type.trim().toLowerCase();
  const isTriggerRow =
    (upperAction === 'INSERT' ||
      upperAction === 'UPDATE' ||
      upperAction === 'DELETE' ||
      upperAction === 'RULES_ACKNOWLEDGED') &&
    (lowerEntity === 'payments' ||
      lowerEntity === 'billing_statements' ||
      lowerEntity === 'contracts' ||
      lowerEntity === 'tenants' ||
      lowerEntity === 'rooms' ||
      lowerEntity === 'beds' ||
      lowerEntity === 'users');

  if (isTriggerRow) {
    const oldData = safeParseJsonObject(log.old_data, log.old_value);
    const newData = safeParseJsonObject(log.new_data, log.new_value);
    const data = newData ?? oldData;
    const resolveTenant = (tid: string | null | undefined) => {
      if (!tid) return undefined;
      return tenantById.get(tid);
    };
    const resolveNameFromData = (record: Record<string, unknown> | null) => {
      const first = getStringField(record, 'first_name');
      const last = getStringField(record, 'last_name');
      const joined = [first, last].filter(Boolean).join(' ').trim();
      return joined || null;
    };
    const resolveBedLabel = (bedId: string | null | undefined) => {
      if (!bedId) return null;
      const bed = bedById.get(bedId);
      return bed ? deriveBedRoomLabel(bed.bed_code) : `Bed #${bedId}`;
    };

    if (lowerEntity === 'payments') {
      filterGroup = 'PAYMENTS';
      categoryLabel = 'Payment';
      badgeClass = 'bg-[#DCFCE7] text-[#15803D]';
      title =
        upperAction === 'INSERT'
          ? 'Cash Payment'
          : upperAction === 'UPDATE'
          ? 'Payment Updated'
          : 'Payment Removed';
      const orNum = getStringField(data, 'or_number') ?? log.or_number ?? null;
      reference = orNum;
      const matchedPayment = orNum ? paymentByOr.get(orNum) : undefined;
      const tenant = resolveTenant(getStringField(data, 'tenant_id') ?? matchedPayment?.tenant_id);
      boarderName =
        matchedPayment?.tenant_name ??
        (tenant ? `${tenant.first_name} ${tenant.last_name}` : null);
      bedRoom =
        deriveBedRoomLabel(matchedPayment?.bed_code ?? getStringField(data, 'bed_code')) ??
        resolveBedLabel(tenant?.bed_id);
      const rawPaid = data?.amount_paid ?? matchedPayment?.amount_paid;
      if (rawPaid !== undefined && rawPaid !== null && Number.isFinite(Number(rawPaid))) {
        amount = formatPeso(Number(rawPaid));
      }
      summaryText = [boarderName, bedRoom, amount, reference].filter(Boolean).join(' · ') || summaryText;
    } else if (lowerEntity === 'billing_statements') {
      filterGroup = 'PAYMENTS';
      const oldStatus = getStringField(oldData, 'status')?.toUpperCase() ?? null;
      const newStatus = getStringField(newData, 'status')?.toUpperCase() ?? null;
      const oldWarn = Number(oldData?.overdue_warning_count ?? 0);
      const newWarn = Number(newData?.overdue_warning_count ?? 0);

      if (
        (upperAction === 'UPDATE' && newStatus === 'OVERDUE' && oldStatus !== 'OVERDUE') ||
        (upperAction === 'UPDATE' && Number.isFinite(newWarn) && Number.isFinite(oldWarn) && newWarn > oldWarn)
      ) {
        title = 'Overdue Statement Flagged';
        categoryLabel = 'Billing';
        badgeClass = 'bg-[#FEE2E2] text-[#DC2626]';
        reference = newWarn > 0 ? `Warning #${newWarn}` : 'Overdue';
      } else if (upperAction === 'UPDATE' && newStatus === 'PAID' && oldStatus !== 'PAID') {
        title = 'Statement Marked Paid';
        categoryLabel = 'Payment';
        badgeClass = 'bg-[#DCFCE7] text-[#15803D]';
        reference = 'Paid';
      } else if (upperAction === 'INSERT') {
        title = 'Billing Statement Created';
        categoryLabel = 'Billing';
        badgeClass = 'bg-[#EFE9DA] text-[#92400E]';
        reference = newStatus ? formatReadableStatus(newStatus) : 'Unpaid';
      } else {
        title = upperAction === 'DELETE' ? 'Billing Statement Removed' : 'Billing Statement Updated';
        categoryLabel = 'Billing';
        badgeClass = 'bg-[#EFE9DA] text-[#92400E]';
        reference = newStatus ? formatReadableStatus(newStatus) : null;
      }

      const tenant = resolveTenant(getStringField(data, 'tenant_id'));
      boarderName = tenant ? `${tenant.first_name} ${tenant.last_name}` : null;
      bedRoom = resolveBedLabel(tenant?.bed_id);
      const rawDue = data?.amount_due;
      if (rawDue !== undefined && rawDue !== null && Number.isFinite(Number(rawDue))) {
        amount = formatPeso(Number(rawDue));
      }
      summaryText = [boarderName, bedRoom, amount, reference].filter(Boolean).join(' · ') || summaryText;
    } else if (lowerEntity === 'tenants') {
      const oldStatus = getStringField(oldData, 'status')?.toUpperCase() ?? null;
      const newStatus = getStringField(newData, 'status')?.toUpperCase() ?? null;
      const tenant = resolveTenant(log.entity_id ?? getStringField(data, 'tenant_id'));
      boarderName =
        resolveNameFromData(newData) ??
        resolveNameFromData(oldData) ??
        (tenant ? `${tenant.first_name} ${tenant.last_name}` : null);
      bedRoom = resolveBedLabel(tenant?.bed_id);

      // Check FLAGGED_DEBT transitions FIRST so debt events classify under DEBTS.
      if (newStatus === 'FLAGGED_DEBT' && oldStatus !== 'FLAGGED_DEBT') {
        filterGroup = 'DEBTS';
        title = 'Unpaid Move-Out Debt';
        categoryLabel = 'Debt';
        badgeClass = 'bg-[#FEE2E2] text-[#DC2626]';
        reference = 'Flagged Debt';
      } else if (oldStatus === 'FLAGGED_DEBT' && newStatus !== null && newStatus !== 'FLAGGED_DEBT') {
        filterGroup = 'DEBTS';
        title = 'Debt Settled';
        categoryLabel = 'Debt';
        badgeClass = 'bg-[#DCFCE7] text-[#15803D]';
        reference = 'Cleared';
      } else if (upperAction === 'INSERT') {
        filterGroup = 'MOVE_IN_OUT';
        title = 'Boarder Registered';
        categoryLabel = 'Move-In';
        badgeClass = 'bg-[#DBEAFE] text-[#1D63DC]';
        reference = 'Pending Assignment';
      } else if (upperAction === 'UPDATE' && newStatus === 'MOVED_OUT' && oldStatus !== 'MOVED_OUT') {
        filterGroup = 'MOVE_IN_OUT';
        title = 'Move-Out Cleared';
        categoryLabel = 'Move-Out';
        badgeClass = 'bg-[#FEF3C7] text-[#92400E]';
        reference = 'Moved Out';
      } else if (upperAction === 'UPDATE' && oldStatus === 'MOVED_OUT' && newStatus === 'ACTIVE') {
        filterGroup = 'MOVE_IN_OUT';
        title = 'Returning Boarder Activated';
        categoryLabel = 'Move-In';
        badgeClass = 'bg-[#DBEAFE] text-[#1D63DC]';
        reference = 'Active';
      } else {
        filterGroup = 'ADMIN';
        title =
          upperAction === 'DELETE' ? 'Boarder Record Deleted' : 'Boarder Profile Updated';
        categoryLabel = 'Admin';
        badgeClass = 'bg-[#EFE9DA] text-[#1C1917]';
        reference = newStatus ? formatReadableStatus(newStatus) : null;
      }
      summaryText = [boarderName, bedRoom, reference].filter(Boolean).join(' · ') || summaryText;
    } else if (lowerEntity === 'contracts') {
      const oldStatus = getStringField(oldData, 'status')?.toUpperCase() ?? null;
      const newStatus = getStringField(newData, 'status')?.toUpperCase() ?? null;
      const oldRate = oldData?.monthly_rate !== undefined ? Number(oldData.monthly_rate) : NaN;
      const newRate = newData?.monthly_rate !== undefined ? Number(newData.monthly_rate) : NaN;
      const tenant = resolveTenant(getStringField(data, 'tenant_id'));
      boarderName = tenant ? `${tenant.first_name} ${tenant.last_name}` : null;
      bedRoom = resolveBedLabel(getStringField(data, 'bed_id'));
      if (Number.isFinite(newRate)) {
        amount = `${formatPeso(newRate)}/mo`;
      } else if (Number.isFinite(oldRate)) {
        amount = `${formatPeso(oldRate)}/mo`;
      }

      if (upperAction === 'INSERT') {
        filterGroup = 'MOVE_IN_OUT';
        title = 'Boarder Check-In';
        categoryLabel = 'Move-In';
        badgeClass = 'bg-[#DBEAFE] text-[#1D63DC]';
        reference = 'Active Contract';
      } else if (upperAction === 'UPDATE' && newStatus === 'COMPLETED' && oldStatus !== 'COMPLETED') {
        filterGroup = 'MOVE_IN_OUT';
        title = 'Move-Out Cleared';
        categoryLabel = 'Move-Out';
        badgeClass = 'bg-[#FEF3C7] text-[#92400E]';
        reference = 'Completed';
      } else if (upperAction === 'UPDATE' && newStatus === 'TERMINATED' && oldStatus !== 'TERMINATED') {
        filterGroup = 'MOVE_IN_OUT';
        title = 'Contract Terminated';
        categoryLabel = 'Move-Out';
        badgeClass = 'bg-[#FEF3C7] text-[#92400E]';
        reference = 'Terminated';
      } else if (
        upperAction === 'UPDATE' &&
        Number.isFinite(oldRate) &&
        Number.isFinite(newRate) &&
        oldRate !== newRate
      ) {
        filterGroup = 'ADMIN';
        title = 'Contract Rate Updated';
        categoryLabel = 'Admin';
        badgeClass = 'bg-[#EFE9DA] text-[#1C1917]';
        reference = `${formatPeso(oldRate)} → ${formatPeso(newRate)}`;
      } else {
        filterGroup = 'ADMIN';
        title = upperAction === 'DELETE' ? 'Contract Deleted' : 'Contract Updated';
        categoryLabel = 'Admin';
        badgeClass = 'bg-[#EFE9DA] text-[#1C1917]';
        reference = newStatus ? formatReadableStatus(newStatus) : null;
      }
      summaryText = [boarderName, bedRoom, amount, reference].filter(Boolean).join(' · ') || summaryText;
    } else if (lowerEntity === 'rooms') {
      filterGroup = 'ADMIN';
      categoryLabel = 'Admin';
      const roomNum =
        getStringField(data, 'room_number') ??
        (log.entity_id ? roomById.get(log.entity_id)?.room_number : null);
      bedRoom = deriveBedRoomLabel(null, roomNum ?? log.entity_id ?? null);
      const oldStatus = getStringField(oldData, 'status');
      const newStatus = getStringField(newData, 'status');
      if (upperAction === 'INSERT') {
        title = 'Room Added';
        reference = newStatus ? formatReadableStatus(newStatus) : 'Active';
      } else if (upperAction === 'DELETE') {
        title = 'Room Removed';
        reference = 'Deleted';
      } else if (oldStatus !== newStatus && newStatus) {
        title = 'Room Status Updated';
        reference = formatReadableStatus(newStatus);
      } else {
        title = 'Room Updated';
        reference = newStatus ? formatReadableStatus(newStatus) : null;
      }
      summaryText = [bedRoom, reference].filter(Boolean).join(' · ') || summaryText;
    } else if (lowerEntity === 'beds') {
      filterGroup = 'ADMIN';
      categoryLabel = 'Admin';
      const bedCode =
        getStringField(data, 'bed_code') ??
        (log.entity_id ? bedById.get(log.entity_id)?.bed_code : null);
      bedRoom = bedCode
        ? deriveBedRoomLabel(bedCode)
        : log.entity_id
        ? `Bed #${log.entity_id}`
        : null;
      const oldStatus = getStringField(oldData, 'status');
      const newStatus = getStringField(newData, 'status');
      if (upperAction === 'INSERT') {
        title = 'Bed Slot Added';
        reference = newStatus ? formatReadableStatus(newStatus) : 'Vacant';
      } else if (upperAction === 'DELETE') {
        title = 'Bed Slot Removed';
        reference = 'Deleted';
      } else if (oldStatus !== newStatus && newStatus) {
        title = 'Bed Status Updated';
        reference = formatReadableStatus(newStatus);
      } else {
        title = 'Bed Updated';
        reference = newStatus ? formatReadableStatus(newStatus) : null;
      }
      summaryText = [bedRoom, reference].filter(Boolean).join(' · ') || summaryText;
    } else if (lowerEntity === 'users') {
      filterGroup = 'ADMIN';
      categoryLabel = 'Admin';
      const username =
        getStringField(data, 'username') ??
        (log.actor_label && !isSystemActor ? log.actor_label : null);
      boarderName = username ? `@${username}` : null;
      if (upperAction === 'RULES_ACKNOWLEDGED') {
        title = 'House Rules Accepted';
        reference = 'Acknowledged';
      } else if (upperAction === 'INSERT') {
        title = 'Account Created';
        reference = getStringField(newData, 'role');
      } else if (upperAction === 'DELETE') {
        title = 'Account Deleted';
        reference = 'Removed';
      } else {
        title = 'Account Updated';
        reference = getStringField(newData, 'role');
      }
      summaryText = [boarderName, reference].filter(Boolean).join(' · ') || summaryText;
    }
  } else if (
    log.action === 'Recorded Cash Payment' ||
    log.action === 'Recorded Walk-In Cash Payment' ||
    log.action === 'Recorded Advance Rent Payment'
  ) {
    filterGroup = 'PAYMENTS';
    title =
      log.action === 'Recorded Walk-In Cash Payment'
        ? 'Walk-In Payment'
        : log.action === 'Recorded Advance Rent Payment'
        ? 'Advance Rent Payment'
        : 'Cash Payment';
    categoryLabel = 'Payment';
    badgeClass = 'bg-[#DCFCE7] text-[#15803D]';

    const orMatch =
      log.details.match(/\b(OR-[A-Za-z0-9-]+)\b/i) ??
      log.new_value.match(/\(([^)]+)\)/);
    const orNum = orMatch ? orMatch[1] : null;
    reference = orNum;

    const matchedPayment = orNum ? paymentByOr.get(orNum) : undefined;
    const bedMatch = log.details.match(/Bed\s+([A-Za-z0-9-]+)/);
    const bedCode = matchedPayment?.bed_code ?? (bedMatch ? bedMatch[1] : null);
    bedRoom = deriveBedRoomLabel(bedCode);

    if (matchedPayment) {
      const tenant = tenantById.get(matchedPayment.tenant_id);
      boarderName =
        matchedPayment.tenant_name ??
        (tenant ? `${tenant.first_name} ${tenant.last_name}` : null);
      amount = formatPeso(matchedPayment.amount_paid);
    } else {
      const amountMatch = log.details.match(/₱[\d,]+/);
      amount = amountMatch ? amountMatch[0] : null;
      const nameBeforeBed = log.details.match(/for\s+(.+?)\s+·\s+Bed/i);
      if (nameBeforeBed) boarderName = nameBeforeBed[1].trim();
    }

    summaryText = [boarderName, bedRoom, amount, reference].filter(Boolean).join(' · ') || summaryText;
  } else if (
    log.action === 'Flagged Exit Debt' ||
    (log.action === 'Forced Move-Out Override' && log.new_value.includes('FLAGGED_DEBT'))
  ) {
    filterGroup = 'DEBTS';
    title = 'Unpaid Move-Out Debt';
    categoryLabel = 'Debt';
    badgeClass = 'bg-[#FEE2E2] text-[#DC2626]';
    reference = 'Exit Balance';

    const seedMatch = log.details.match(
      /^(.+?)\s+exited\s+Bed\s+([A-Za-z0-9-]+)\s+with\s+(₱[\d,]+)/
    );
    if (seedMatch) {
      boarderName = seedMatch[1].trim();
      bedRoom = deriveBedRoomLabel(seedMatch[2]);
      amount = seedMatch[3];
    } else {
      const nameMatch = log.details.match(/unpaid for\s+(.+?)(?:\s*\(Bed|\.?$)/);
      const bedMatch = log.details.match(/Bed\s+([A-Za-z0-9-]+)/);
      const debtMatch = log.new_value.match(/₱[\d,]+/);
      boarderName = nameMatch ? nameMatch[1].trim() : null;
      bedRoom = deriveBedRoomLabel(bedMatch ? bedMatch[1] : null);
      amount = debtMatch ? debtMatch[0] : null;
    }
    summaryText = [boarderName, bedRoom, amount].filter(Boolean).join(' · ') || summaryText;
  } else if (log.action === 'Settled Flagged Debt') {
    filterGroup = 'DEBTS';
    title = 'Debt Settled';
    categoryLabel = 'Debt';
    badgeClass = 'bg-[#DCFCE7] text-[#15803D]';
    reference = 'Cleared';

    const settledMatch = log.details.match(
      /Cleared\s+(₱[\d,]+)\s+exit debt for\s+([^;]+)/
    );
    if (settledMatch) {
      amount = settledMatch[1];
      boarderName = settledMatch[2].trim();
    }
    summaryText = [boarderName, amount, reference].filter(Boolean).join(' · ') || summaryText;
  } else if (log.action === 'Assigned Bed & Contract') {
    filterGroup = 'MOVE_IN_OUT';
    title = 'Boarder Check-In';
    categoryLabel = 'Move-In';
    badgeClass = 'bg-[#DBEAFE] text-[#1D63DC]';
    reference = 'Active Contract';

    const assignMatch = log.details.match(
      /^Assigned\s+(.+?)\s+to\s+Bed\s+([A-Za-z0-9-]+)\s+\((₱[\d,]+\/mo)\)/
    );
    if (assignMatch) {
      boarderName = assignMatch[1].trim();
      bedRoom = deriveBedRoomLabel(assignMatch[2]);
      amount = assignMatch[3];
    }
    summaryText = [boarderName, bedRoom, amount].filter(Boolean).join(' · ') || summaryText;
  } else if (log.action === 'Boarder Self-Registered') {
    filterGroup = 'MOVE_IN_OUT';
    title = 'Boarder Registered';
    categoryLabel = 'Move-In';
    badgeClass = 'bg-[#DBEAFE] text-[#1D63DC]';
    reference = 'Pending Assignment';

    const regMatch = log.details.match(/^(.+?)\s+registered online/);
    if (regMatch) {
      boarderName = regMatch[1].trim();
    }
    summaryText = boarderName ? `${boarderName} · Pending bed assignment` : summaryText;
  } else if (
    log.action === 'Normal Move-Out Clearance' ||
    log.action === 'Forced Move-Out Override'
  ) {
    filterGroup = 'MOVE_IN_OUT';
    title = log.action === 'Forced Move-Out Override' ? 'Forced Move-Out' : 'Move-Out Cleared';
    categoryLabel = 'Move-Out';
    badgeClass = 'bg-[#FEF3C7] text-[#92400E]';

    const normalMatch = log.details.match(
      /^(.+?)\s+moved out(?:\s+from\s+Bed\s+([A-Za-z0-9-]+))?.*?;\s*(₱[\d,]+)\s+deposit refunded/
    );
    if (normalMatch) {
      boarderName = normalMatch[1].trim();
      bedRoom = deriveBedRoomLabel(normalMatch[2] ?? null);
      amount = normalMatch[3];
      reference = 'Deposit Refund';
    } else {
      const nameMatch = log.details.match(/unpaid for\s+(.+?)(?:\s*\(Bed|\.?$)/);
      const bedMatch = log.details.match(/Bed\s+([A-Za-z0-9-]+)/);
      boarderName = nameMatch ? nameMatch[1].trim() : null;
      bedRoom = deriveBedRoomLabel(bedMatch ? bedMatch[1] : null);
      reference = 'Deposit Offset';
    }
    summaryText = [boarderName, bedRoom, amount, reference].filter(Boolean).join(' · ') || summaryText;
  } else if (log.action === 'Generated Monthly Bills') {
    filterGroup = 'PAYMENTS';
    title = 'Monthly Bills Generated';
    categoryLabel = 'Billing';
    badgeClass = 'bg-[#EFE9DA] text-[#92400E]';

    const billMatch = log.details.match(
      /^Generated\s+(\d+)\s+UNPAID statements for\s+([^(]+)/
    );
    if (billMatch) {
      reference = `${billMatch[1]} statements`;
      line2Detail = billMatch[2].trim();
      summaryText = `${billMatch[1]} statements generated · ${billMatch[2].trim()}`;
    }
  } else if (log.action === 'Checked Overdue Statements') {
    filterGroup = 'PAYMENTS';
    title = 'Overdue Check Run';
    categoryLabel = 'Billing';
    badgeClass = 'bg-[#FEE2E2] text-[#DC2626]';

    const overdueMatch = log.details.match(
      /^Flagged\s+(\d+)\s+past-due bills.*?on\s+(\d+)\s+bed/
    );
    if (overdueMatch) {
      reference = `${overdueMatch[1]} overdue`;
      line2Detail = `${overdueMatch[2]} bed(s) updated`;
      summaryText = `${overdueMatch[1]} overdue · ${overdueMatch[2]} bed(s) updated`;
    }
  } else if (log.action === 'Updated Room Status') {
    filterGroup = 'ADMIN';
    title = 'Room Status Updated';
    categoryLabel = 'Admin';
    const roomMatch = log.details.match(/^Room\s+([A-Za-z0-9-]+)\s+status/);
    if (roomMatch) {
      bedRoom = deriveBedRoomLabel(null, roomMatch[1]);
      reference = formatReadableStatus(log.new_value);
      summaryText = `Room ${roomMatch[1]} · ${reference}`;
    }
  } else if (log.action === 'Updated Bed Availability') {
    filterGroup = 'ADMIN';
    title = 'Bed Availability Updated';
    categoryLabel = 'Admin';
    const bedMatch = log.details.match(/^Bed\s+([A-Za-z0-9-]+)\s+changed/);
    if (bedMatch) {
      bedRoom = deriveBedRoomLabel(bedMatch[1]);
      reference = formatReadableStatus(log.new_value);
      summaryText = `Bed ${bedMatch[1]} · ${reference}`;
    }
  } else if (
    log.action === 'Updated Monthly Room Rates' ||
    log.action === 'Updated Room Rate'
  ) {
    filterGroup = 'ADMIN';
    title = 'Room Rates Updated';
    categoryLabel = 'Admin';
    reference = 'Tier Rates';
    line2Detail = log.new_value;
    summaryText = log.new_value;
  } else if (log.action === 'Deleted Tenant Account') {
    filterGroup = 'ADMIN';
    title = 'Tenant Account Deleted';
    categoryLabel = 'Admin';
    const delMatch = log.details.match(/account\s+"([^"]+)"/);
    if (delMatch) {
      boarderName = delMatch[1];
      reference = 'Account Removed';
      summaryText = `${delMatch[1]} · Account removed`;
    }
  } else {
    filterGroup = 'ADMIN';
    categoryLabel = 'Admin';
  }

  // Structured fields (new logs) beat regex guesses (legacy prose logs).
  if (!isTriggerRow) {
    const structuredBed = log.bed_code ? deriveBedRoomLabel(log.bed_code) : null;
    const structuredTenant = log.tenant_id ? tenantById.get(log.tenant_id) : undefined;
    const structuredName = structuredTenant
      ? `${structuredTenant.first_name} ${structuredTenant.last_name}`
      : null;
    const structuredAmount = log.amount != null ? formatPeso(log.amount) : null;

    if (structuredBed) bedRoom = structuredBed;
    if (structuredName) boarderName = structuredName;
    if (structuredAmount) amount = structuredAmount;
    if (log.or_number) reference = log.or_number;
    if (structuredName || structuredBed) {
      summaryText = [boarderName, bedRoom, amount].filter(Boolean).join(' · ');
    }
  }

  const subjectPart =
    boarderName && bedRoom
      ? `${boarderName} (${bedRoom})`
      : boarderName ?? bedRoom ?? reference;

  const line1Left = subjectPart ? `${title} · ${subjectPart}` : title;

  const line2Left = [
    line2Detail ?? (boarderName || bedRoom ? reference : null) ?? summaryText,
    roleName,
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    id: log.id,
    filterGroup,
    title,
    categoryLabel,
    badgeClass,
    bedRoom,
    boarderName,
    amount,
    reference,
    summaryText,
    performedBy,
    formattedDate,
    compactDate,
    line1Left,
    line2Left,
  };
}

function escapeCsvCell(value: string): string {
  const neutralized = /^[=+\-@]/.test(value) ? `'${value}` : value;
  const safe = neutralized.replace(/"/g, '""');
  return `"${safe}"`;
}

function formatRateWithCommas(raw: string): string {
  if (!raw) return '';
  const num = Number(raw);
  if (!Number.isFinite(num)) return raw;
  return num.toLocaleString('en-US');
}

const isValidPhMobile = (value: string) => /^09\d{9}$/.test(value.replace(/\D/g, ''));

const formatPhPhone = (value: string) =>
  value
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/(\d{4})(\d{0,3})(\d{0,4})$/, (_m, a: string, b: string, c: string) =>
      [a, b, c].filter(Boolean).join(' ')
    );

function getInitialDemoMonth(): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})/.exec(getTodayIsoDate());
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]) };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

const AUDIT_FILTER_LABELS: Record<AuditFilter, string> = {
  ALL: 'All',
  PAYMENTS: 'Payments',
  MOVE_IN_OUT: 'Move-In/Out',
  DEBTS: 'Debts',
  ADMIN: 'Admin',
};

export const AdminView: React.FC = () => {
  const {
    currentUser,
    users,
    rooms,
    beds,
    tenants,
    contracts,
    billingStatements,
    payments,
    activityLogs,
    updateRoomRatesByType,
    addStaffAccount,
    resetUserPassword,
    logout,
  } = useApp();

  const [segment, setSegment] = useState<AdminSegment>('USERS');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [userPage, setUserPage] = useState(1);

  // Add Caretaker Modal State
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [staffFirstName, setStaffFirstName] = useState('');
  const [staffLastName, setStaffLastName] = useState('');
  const [staffUsername, setStaffUsername] = useState('');
  const [staffContact, setStaffContact] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [addStaffError, setAddStaffError] = useState<string | null>(null);

  // Reset Password Modal State
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  // Account & Policy Modals
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  // Reports Month Selector & Audit Filter State (derived dynamically from CURRENT_DEMO_DATE)
  const [selectedMonth, setSelectedMonth] = useState<{ year: number; month: number }>(
    getInitialDemoMonth
  );
  const [auditFilter, setAuditFilter] = useState<AuditFilter>('ALL');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printGeneratedAt, setPrintGeneratedAt] = useState('');

  // 3-Tier Monthly Room Rates State (initialized from current room rates)
  const currentQuadRate = useMemo(
    () => rooms.find((r) => r.type === RoomType.QUAD)?.monthly_rate ?? 2000,
    [rooms]
  );
  const currentDoubleRate = useMemo(
    () => rooms.find((r) => r.type === RoomType.DOUBLE)?.monthly_rate ?? 3500,
    [rooms]
  );
  const currentSingleRate = useMemo(
    () => rooms.find((r) => r.type === RoomType.SINGLE)?.monthly_rate ?? 5000,
    [rooms]
  );

  const [quadRate, setQuadRate] = useState(String(currentQuadRate));
  const [doubleRate, setDoubleRate] = useState(String(currentDoubleRate));
  const [singleRate, setSingleRate] = useState(String(currentSingleRate));
  const [applyToActiveContracts, setApplyToActiveContracts] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  useEffect(() => {
    setQuadRate(String(currentQuadRate));
  }, [currentQuadRate]);

  useEffect(() => {
    setDoubleRate(String(currentDoubleRate));
  }, [currentDoubleRate]);

  useEffect(() => {
    setSingleRate(String(currentSingleRate));
  }, [currentSingleRate]);

  useEffect(() => {
    setUserPage(1);
  }, [roleFilter, userSearch]);

  const selectedMonthKey = `${selectedMonth.year}-${String(selectedMonth.month).padStart(2, '0')}`;
  const selectedMonthLabel = useMemo(
    () =>
      new Date(selectedMonth.year, selectedMonth.month - 1, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [selectedMonth]
  );

  const stepMonth = (delta: -1 | 1) => {
    setSelectedMonth((prev) => {
      const next = new Date(prev.year, prev.month - 1 + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() + 1 };
    });
    setAdminToast(null);
  };

  const filteredUsers = useMemo(() => {
    const byRole =
      roleFilter === 'ALL' ? users : users.filter((u) => u.role === roleFilter);
    const q = userSearch.trim().toLowerCase();
    if (!q) return byRole;
    return byRole.filter((u) => {
      const fullName = `${u.first_name} ${u.last_name}`.toLowerCase();
      return (
        u.username.toLowerCase().includes(q) ||
        fullName.includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, userSearch]);

  const USERS_PAGE_SIZE = 7;
  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PAGE_SIZE));
  const safeUserPage = Math.min(userPage, totalUserPages);
  const pagedUsers = filteredUsers.slice(
    (safeUserPage - 1) * USERS_PAGE_SIZE,
    safeUserPage * USERS_PAGE_SIZE
  );

  // Month-Scoped KPI Calculations
  const monthStatements = useMemo(
    () =>
      billingStatements.filter((b) =>
        b.billing_month
          ? b.billing_month === selectedMonthLabel
          : b.due_date.startsWith(selectedMonthKey)
      ),
    [billingStatements, selectedMonthLabel, selectedMonthKey]
  );

  const monthPayments = useMemo(
    () => payments.filter((p) => p.payment_date.startsWith(selectedMonthKey)),
    [payments, selectedMonthKey]
  );

  const monthOccupiedCount = useMemo(() => {
    const currentDemoMonthKey = getTodayIsoDate().slice(0, 7);
    if (selectedMonthKey === currentDemoMonthKey) {
      return beds.filter(
        (b) => b.status === BedStatus.OCCUPIED || b.status === BedStatus.OVERDUE
      ).length;
    }
    const activeBedIds = new Set<string>();
    contracts.forEach((c) => {
      const started = c.start_date.slice(0, 7) <= selectedMonthKey;
      const notEnded = !c.end_date || c.end_date.slice(0, 7) >= selectedMonthKey;
      if (selectedMonthKey < currentDemoMonthKey) {
        if (started && notEnded) activeBedIds.add(c.bed_id);
      } else {
        if (c.status === 'ACTIVE' && started && notEnded) activeBedIds.add(c.bed_id);
      }
    });
    return activeBedIds.size;
  }, [beds, contracts, selectedMonthKey]);

  const monthOccupancyRate =
    beds.length > 0 ? Math.round((monthOccupiedCount / beds.length) * 100) : 0;
  const monthTotalBilled = useMemo(
    () => monthStatements.reduce((sum, b) => sum + b.amount_due, 0),
    [monthStatements]
  );
  const monthTotalCollected = useMemo(
    () => monthPayments.reduce((sum, p) => sum + p.amount_paid, 0),
    [monthPayments]
  );
  const monthUnpaidStatements = useMemo(
    () =>
      monthStatements.filter(
        (b) => b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE
      ),
    [monthStatements]
  );
  const monthUnpaidBalance = useMemo(
    () =>
      monthUnpaidStatements.reduce((sum, b) => sum + (b.amount_due - b.amount_paid), 0),
    [monthUnpaidStatements]
  );

  const paymentByOr = useMemo(() => {
    const map = new Map<string, Payment>();
    payments.forEach((p) => map.set(p.or_number, p));
    return map;
  }, [payments]);

  const tenantById = useMemo(() => {
    const map = new Map<string, Tenant>();
    tenants.forEach((t) => map.set(t.id, t));
    return map;
  }, [tenants]);

  const bedById = useMemo(() => {
    const map = new Map<string, Bed>();
    beds.forEach((b) => map.set(b.id, b));
    return map;
  }, [beds]);

  const roomById = useMemo(() => {
    const map = new Map<string, Room>();
    rooms.forEach((r) => map.set(r.id, r));
    return map;
  }, [rooms]);

  const monthAuditEntries = useMemo(() => {
    return activityLogs
      .filter((log) => log.created_at.slice(0, 7) === selectedMonthKey)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((log) => parseAuditLogEntry(log, paymentByOr, tenantById, bedById, roomById));
  }, [activityLogs, selectedMonthKey, paymentByOr, tenantById, bedById, roomById]);

  const filteredMonthAuditEntries = useMemo(() => {
    if (auditFilter === 'ALL') return monthAuditEntries;
    return monthAuditEntries.filter((entry) => entry.filterGroup === auditFilter);
  }, [monthAuditEntries, auditFilter]);

  const openAddStaffModal = () => {
    setStaffFirstName('');
    setStaffLastName('');
    setStaffUsername('');
    setStaffContact('');
    setStaffPassword('');
    setAddStaffError(null);
    setAddStaffOpen(true);
  };

  const handleAddCaretaker = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddStaffError(null);

    if (!staffUsername.trim()) {
      setAddStaffError('Username is required.');
      return;
    }
    if (staffPassword.trim().length < 6) {
      setAddStaffError('Temporary password must be at least 6 characters.');
      return;
    }

    const res = await addStaffAccount({
      username: staffUsername.trim(),
      password: staffPassword.trim(),
      role: UserRole.CARETAKER,
      first_name: staffFirstName.trim() || undefined,
      last_name: staffLastName.trim() || undefined,
      contact_number: staffContact.trim() || undefined,
    });

    if (!res.ok) {
      setAddStaffError(res.error ?? 'Could not create caretaker account.');
      return;
    }

    setAdminToast(`Added caretaker account @${staffUsername.trim()}.`);
    setAddStaffOpen(false);
  };

  const openResetPasswordModal = (target: User) => {
    setResetTarget(target);
    setNewPassword('');
    setResetError(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);

    const res = await resetUserPassword(resetTarget.id, newPassword);
    if (!res.ok) {
      setResetError(res.error ?? 'Could not reset password.');
      return;
    }

    setAdminToast(`Password reset for @${resetTarget.username}.`);
    setResetTarget(null);
    setNewPassword('');
  };

  const handleSaveTierRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setRatesError(null);
    const quad = Number(quadRate);
    const double = Number(doubleRate);
    const single = Number(singleRate);

    if (
      !Number.isFinite(quad) ||
      quad <= 0 ||
      !Number.isFinite(double) ||
      double <= 0 ||
      !Number.isFinite(single) ||
      single <= 0
    ) {
      setRatesError('All three monthly room rates must be greater than ₱0.');
      return;
    }

    const res = await updateRoomRatesByType({
      quad,
      double,
      single,
      applyToActiveContracts,
    });
    if (!res.ok) {
      setRatesError(
        res.error ?? 'All three monthly room rates must be positive numbers.'
      );
      return;
    }

    setAdminToast(
      `Monthly room rates saved (Quad ${formatPeso(quad)} · Double ${formatPeso(double)} · Single ${formatPeso(single)}).`
    );
  };

  const handleExportMonthlyLog = () => {
    const filterSuffix =
      auditFilter === 'ALL' ? '' : ` — Filter: ${AUDIT_FILTER_LABELS[auditFilter]}`;
    const csvLines: string[] = [
      [
        escapeCsvCell(`${DORMITORY_NAME} — RenTahanan Monthly Audit Report`),
        escapeCsvCell(`${selectedMonthLabel}${filterSuffix}`),
      ].join(','),
      [
        escapeCsvCell('Bed Occupancy'),
        escapeCsvCell(`${monthOccupiedCount} of ${beds.length} beds (${monthOccupancyRate}%)`),
        escapeCsvCell('Total Billed'),
        escapeCsvCell(formatPeso(monthTotalBilled)),
        escapeCsvCell('Collected'),
        escapeCsvCell(formatPeso(monthTotalCollected)),
        escapeCsvCell('Unpaid Balance'),
        escapeCsvCell(formatPeso(monthUnpaidBalance)),
      ].join(','),
      '',
      [
        'Date and Time',
        'Action',
        'Category',
        'Bed / Room',
        'Boarder',
        'Amount',
        'Reference / OR',
        'Performed By',
        'Details',
      ]
        .map(escapeCsvCell)
        .join(','),
      ...filteredMonthAuditEntries.map((entry) =>
        [
          entry.formattedDate,
          entry.title,
          entry.categoryLabel,
          entry.bedRoom ?? '—',
          entry.boarderName ?? '—',
          entry.amount ?? '—',
          entry.reference ?? '—',
          entry.performedBy,
          entry.summaryText,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const filterSlug = auditFilter === 'ALL' ? '' : `-${auditFilter.toLowerCase()}`;
    a.download = `rentahanan-monthly-log-${selectedMonthKey}${filterSlug}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setAdminToast(
      `${selectedMonthLabel}${filterSuffix} log exported (${filteredMonthAuditEntries.length} ${
        filteredMonthAuditEntries.length === 1 ? 'entry' : 'entries'
      }).`
    );
  };

  const handleOpenPrintSummary = () => {
    const nowLabel = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    setPrintGeneratedAt(nowLabel);
    setPrintModalOpen(true);
  };

  const handleTriggerPrint = () => {
    try {
      window.print();
    } catch {
      // Ignore if print dialog is blocked in embedded preview frames
    }
  };

  if (currentUser?.role !== UserRole.OWNER) {
    return null;
  }

  const ownerDisplayName =
    `${currentUser.first_name ?? ''} ${currentUser.last_name ?? ''}`.trim() ||
    currentUser.username;

  return (
    <>
    <div className={`space-y-4 pb-4 ${printModalOpen ? 'print:hidden' : ''}`}>
      <div className="mt-5">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Settings
        </h1>
      </div>

      {/* Top Segmented Pills (#EBDDB8 active) */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#FFFFFF] p-1 shadow-xs">
        {(
          [
            { id: 'USERS', label: 'Accounts' },
            { id: 'REPORTS', label: 'Reports' },
            { id: 'RATES', label: 'Room Rates' },
          ] as const
        ).map((tab) => {
          const active = segment === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSegment(tab.id)}
              className={`h-12 min-h-[48px] rounded-xl px-1.5 text-[12px] transition-colors ${
                active
                  ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
                  : 'font-normal text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {adminToast && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#DCFCE7] px-4 py-3 text-left text-[13px] font-medium text-[#15803D] shadow-xs anim-slide-down">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{adminToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setAdminToast(null)}
            aria-label="Dismiss toast"
            className="flex h-12 min-h-[48px] w-12 min-w-[48px] -my-2 -mr-2 shrink-0 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* SEGMENT 1: USERS */}
      {segment === 'USERS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#57534E]" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user or name"
                aria-label="Search users"
                className="h-11 min-h-[44px] w-full rounded-xl bg-[#EFE9DA] pl-10 pr-10 text-[14px] text-[#1C1917] placeholder:text-[#57534E]/75 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
              {userSearch && (
                <button
                  type="button"
                  onClick={() => setUserSearch('')}
                  aria-label="Clear user search"
                  className="absolute right-0 flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center text-[#57534E]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={openAddStaffModal}
              className="inline-flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1C1917] px-3.5 text-[13px] font-semibold text-white transition-transform active:scale-[0.98]"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Add Caretaker</span>
            </button>
          </div>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            {(
              [
                { label: 'All', value: 'ALL' },
                { label: 'Owner', value: UserRole.OWNER },
                { label: 'Caretaker', value: UserRole.CARETAKER },
                { label: 'Tenant', value: UserRole.TENANT },
              ] as const
            ).map((chip) => {
              const active = roleFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => setRoleFilter(chip.value)}
                  className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] transition-colors ${
                    active
                      ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
                      : 'bg-white font-medium text-[#57534E] shadow-xs hover:text-[#1C1917]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {pagedUsers.length === 0 ? (
            <div className="rounded-xl bg-[#FFFFFF] p-4 text-left text-[14px] text-[#57534E] shadow-xs">
              No matching user accounts.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pagedUsers.map((u) => {
                const roleBadgeStyles =
                  u.role === UserRole.OWNER
                    ? 'bg-[#FEF3C7] text-[#92400E]'
                    : u.role === UserRole.CARETAKER
                    ? 'bg-[#DBEAFE] text-[#1D63DC]'
                    : 'bg-[#DCFCE7] text-[#15803D]';
                const fullName = `${u.first_name} ${u.last_name}`.trim();

                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-xs"
                  >
                    <div className="min-w-0 text-left">
                      <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                        {fullName || u.username}
                      </p>
                      <p className="truncate text-[12.5px] text-[#57534E]">
                        @{u.username}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openResetPasswordModal(u)}
                        className="inline-flex h-9 min-h-[36px] items-center gap-1 rounded-lg bg-[#F6F3EA] px-2.5 text-[12px] font-semibold text-[#1C1917] transition-colors hover:bg-[#EFE9DA]"
                        aria-label={`Reset password for ${u.username}`}
                      >
                        <KeyRound className="h-3.5 w-3.5 text-[#57534E]" />
                        <span>Reset</span>
                      </button>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${roleBadgeStyles}`}
                      >
                        {u.role}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <PageDots
            page={safeUserPage}
            totalPages={totalUserPages}
            onPageChange={setUserPage}
          />
        </div>
      )}

      {/* SEGMENT 2: REPORTS (Monthly Summary & Audit Log) */}
      {segment === 'REPORTS' && (
        <div className="space-y-4">
          {/* Month Selector Header */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FFFFFF] px-2 py-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              className="flex h-10 min-h-[40px] w-10 min-w-[40px] shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#1C1917] transition-colors hover:bg-[#EFE9DA] active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="min-w-0 truncate text-center leading-tight">
              <span className="font-display text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                {selectedMonthLabel}
              </span>
              <span className="tabular-nums text-[12.5px] font-medium text-[#57534E]">
                {' '}· {monthStatements.length} {monthStatements.length === 1 ? 'bill' : 'bills'}
              </span>
            </p>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
              className="flex h-10 min-h-[40px] w-10 min-w-[40px] shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#1C1917] transition-colors hover:bg-[#EFE9DA] active:scale-95"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Monthly Summary Cards (2x2 Balanced Pastel Grid) */}
          <div className="grid grid-cols-2 gap-2.5 @4xl:grid-cols-4">
            <div className="rounded-xl bg-[#DBEAFE]/70 p-4 text-left shadow-xs">
              <p className="text-sm font-semibold text-[#1D63DC]">Bed Occupancy</p>
              <p className="font-display tabular-nums mt-1 text-[24px] font-semibold leading-tight text-[#1C1917]">
                {monthOccupancyRate}%
              </p>
              <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#1D63DC]">
                {monthOccupiedCount} of {beds.length} beds
              </p>
            </div>

            <div className="rounded-xl bg-[#EFE9DA] p-4 text-left shadow-xs">
              <p className="text-sm font-semibold text-[#9A7428]">Total Billed</p>
              <p className="font-display tabular-nums mt-1 text-[24px] font-semibold leading-tight text-[#1C1917]">
                {formatPeso(monthTotalBilled)}
              </p>
              <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#57534E]">
                {monthStatements.length}{' '}
                {monthStatements.length === 1 ? 'total bill' : 'total bills'}
              </p>
            </div>

            <div className="rounded-xl bg-[#DCFCE7] p-4 text-left shadow-xs">
              <p className="text-sm font-semibold text-[#15803D]">Collected</p>
              <p className="font-display tabular-nums mt-1 text-[24px] font-semibold leading-tight text-[#1C1917]">
                {formatPeso(monthTotalCollected)}
              </p>
              <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#15803D]">
                {monthPayments.length}{' '}
                {monthPayments.length === 1 ? 'payment' : 'payments'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FEE2E2] p-4 text-left shadow-xs">
              <p className="text-sm font-semibold text-[#DC2626]">Unpaid Balance</p>
              <p className="font-display tabular-nums mt-1 text-[24px] font-semibold leading-tight text-[#DC2626]">
                {formatPeso(monthUnpaidBalance)}
              </p>
              <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#DC2626]">
                {monthUnpaidStatements.length} unpaid{' '}
                {monthUnpaidStatements.length === 1 ? 'bill' : 'bills'}
              </p>
            </div>
          </div>

          {/* Print & Export Monthly Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleOpenPrintSummary}
              className="flex h-11 min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FFFFFF] px-3 text-[13.5px] font-semibold text-[#1C1917] shadow-xs transition-colors hover:bg-[#EFE9DA] active:scale-[0.98]"
            >
              <Printer className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Print Summary</span>
            </button>
            <button
              type="button"
              onClick={handleExportMonthlyLog}
              className="flex h-11 min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1C1917] px-3 text-[13.5px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98]"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Export Log</span>
            </button>
          </div>

          {/* Monthly Audit Log Section */}
          <section className="rounded-2xl bg-[#FFFFFF] p-4 shadow-xs">
            <h2 className="text-left text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
              Monthly Audit Log ({filteredMonthAuditEntries.length})
            </h2>

            {/* Category Filter Chips */}
            <div
              role="group"
              aria-label="Filter monthly audit log"
              className="mt-2.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar"
            >
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'PAYMENTS', label: 'Payments' },
                  { id: 'MOVE_IN_OUT', label: 'Move-In/Out' },
                  { id: 'DEBTS', label: 'Debts' },
                  { id: 'ADMIN', label: 'Admin' },
                ] as const
              ).map((chip) => {
                const active = auditFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setAuditFilter(chip.id)}
                    aria-pressed={active}
                    className={`h-8 min-h-[32px] shrink-0 whitespace-nowrap rounded-full px-2.5 text-[11px] transition-colors ${
                      active
                        ? 'bg-[#EBDDB8] font-semibold text-[#1C1917] ring-1 ring-[#1C1917]/15'
                        : 'bg-[#F6F3EA] font-medium text-[#57534E] hover:bg-[#EFE9DA] hover:text-[#1C1917]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {filteredMonthAuditEntries.length === 0 ? (
              <div className="mt-3 rounded-xl bg-[#F6F3EA] px-4 py-6 text-center">
                <p className="text-[14px] font-semibold text-[#1C1917]">
                  No audit log entries
                </p>
                <p className="mt-1 text-[12.5px] text-[#57534E]">
                  No matching records found for {selectedMonthLabel}.
                </p>
                {auditFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setAuditFilter('ALL')}
                    className="mt-3 inline-flex h-9 items-center justify-center rounded-full bg-[#EBDDB8] px-4 text-[12.5px] font-semibold text-[#1C1917]"
                  >
                    Show All Logs
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-3 divide-y divide-[#1C1917]/[0.06]">
                {filteredMonthAuditEntries.map((entry) => (
                  <div key={entry.id} className="py-3 text-left first:pt-1 last:pb-0">
                    {/* Line 1: Action Title + Subject (Left) | Amount + Category Pill (Right) */}
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-[13px] font-semibold leading-snug text-[#1C1917]">
                        {entry.line1Left}
                      </p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {entry.amount && (
                          <span className="tabular-nums text-[13px] font-semibold text-[#1C1917]">
                            {entry.amount}
                          </span>
                        )}
                        <span
                          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${entry.badgeClass}`}
                        >
                          {entry.categoryLabel}
                        </span>
                      </div>
                    </div>

                    {/* Line 2: Reference/Detail + Actor (Left) | Compact Date & Time (Right) */}
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <p className="min-w-0 text-[12px] leading-snug text-[#57534E]">
                        {entry.line2Left}
                      </p>
                      <span className="tabular-nums shrink-0 whitespace-nowrap text-[11.5px] text-stone-500">
                        {entry.compactDate}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SEGMENT 3: ROOM RATES (3-Tier Monthly Room Rates Card) */}
      {segment === 'RATES' && (
        <form
          onSubmit={handleSaveTierRates}
          className="rounded-2xl border border-[#1C1917]/5 bg-white p-5 shadow-sm"
        >
          <div className="text-left">
            <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#1C1917]">
              Monthly Room Rates
            </h2>
            <p className="mt-0.5 text-[13px] font-normal text-[#57534E]">
              Monthly rate per bed (utilities included)
            </p>
          </div>

          {ratesError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-4 text-left text-[13px] font-medium text-[#991B1B]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <span>{ratesError}</span>
            </div>
          )}

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="rate-quad"
                className="mb-1.5 block text-left text-[13px] font-semibold text-[#57534E]"
              >
                Quad (4 Beds)
              </label>
              <div className="flex h-14 items-center justify-between gap-2 rounded-xl bg-[#EFE9DA] px-4 focus-within:ring-2 focus-within:ring-[#1C1917]">
                <span className="shrink-0 text-[16px] font-semibold text-[#C59B27]">₱</span>
                <input
                  id="rate-quad"
                  type="text"
                  inputMode="numeric"
                  value={formatRateWithCommas(quadRate)}
                  onChange={(e) => {
                    setRatesError(null);
                    setQuadRate(e.target.value.replace(/\D/g, ''));
                  }}
                  className="tabular-nums w-full bg-transparent text-[16px] font-semibold text-[#1C1917] focus:outline-none"
                />
                <span className="whitespace-nowrap text-[13px] font-normal text-[#57534E]">
                  / mo
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="rate-double"
                className="mb-1.5 block text-left text-[13px] font-semibold text-[#57534E]"
              >
                Double (2 Beds)
              </label>
              <div className="flex h-14 items-center justify-between gap-2 rounded-xl bg-[#EFE9DA] px-4 focus-within:ring-2 focus-within:ring-[#1C1917]">
                <span className="shrink-0 text-[16px] font-semibold text-[#C59B27]">₱</span>
                <input
                  id="rate-double"
                  type="text"
                  inputMode="numeric"
                  value={formatRateWithCommas(doubleRate)}
                  onChange={(e) => {
                    setRatesError(null);
                    setDoubleRate(e.target.value.replace(/\D/g, ''));
                  }}
                  className="tabular-nums w-full bg-transparent text-[16px] font-semibold text-[#1C1917] focus:outline-none"
                />
                <span className="whitespace-nowrap text-[13px] font-normal text-[#57534E]">
                  / mo
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="rate-single"
                className="mb-1.5 block text-left text-[13px] font-semibold text-[#57534E]"
              >
                Single (1 Bed)
              </label>
              <div className="flex h-14 items-center justify-between gap-2 rounded-xl bg-[#EFE9DA] px-4 focus-within:ring-2 focus-within:ring-[#1C1917]">
                <span className="shrink-0 text-[16px] font-semibold text-[#C59B27]">₱</span>
                <input
                  id="rate-single"
                  type="text"
                  inputMode="numeric"
                  value={formatRateWithCommas(singleRate)}
                  onChange={(e) => {
                    setRatesError(null);
                    setSingleRate(e.target.value.replace(/\D/g, ''));
                  }}
                  className="tabular-nums w-full bg-transparent text-[16px] font-semibold text-[#1C1917] focus:outline-none"
                />
                <span className="whitespace-nowrap text-[13px] font-normal text-[#57534E]">
                  / mo
                </span>
              </div>
            </div>
          </div>

          <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl bg-[#F6F3EA] p-3 text-left">
            <input
              type="checkbox"
              checked={applyToActiveContracts}
              onChange={(e) => setApplyToActiveContracts(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#1C1917]"
            />
            <span className="text-[13px] leading-snug text-[#1C1917]">
              Also apply new rates to existing active contracts
            </span>
          </label>

          <button
            type="submit"
            className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-[#1C1917] px-5 text-[15px] font-semibold text-white transition-transform active:scale-[0.98]"
          >
            Save Rates
          </button>
        </form>
      )}

      {/* Account Section (visible across all Settings sub-tabs) */}
      <section className="flex items-center justify-between gap-3 rounded-2xl bg-[#FFFFFF] p-4 shadow-xs">
        <div className="min-w-0 text-left">
          <p className="text-[12px] font-medium text-[#57534E]">
            Account
          </p>
          <p className="mt-0.5 truncate text-[14px] font-semibold leading-snug text-[#1C1917]">
            {ownerDisplayName}
          </p>
          <p className="truncate text-[12px] text-[#57534E]">
            Owner · {DORMITORY_NAME}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#DC2626] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#B91C1C] active:scale-[0.98]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </section>

      {/* Security & Policies */}
      <section className="overflow-hidden rounded-2xl bg-[#FFFFFF] text-left shadow-xs">
        <div className="divide-y divide-[#1C1917]/[0.06]">
          <button
            type="button"
            onClick={() => setChangePasswordOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F3EA]/70 active:bg-[#EFE9DA]/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#57534E]">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[#1C1917]">
                  Change Password
                </p>
                <p className="truncate text-[12px] font-normal text-[#57534E]">
                  Update your owner account password
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F3EA]/70 active:bg-[#EFE9DA]/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#57534E]">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[#1C1917]">
                  House Rules and Regulations
                </p>
                <p className="truncate text-[12px] font-normal text-[#57534E]">
                  Dormitory guidelines and resident policies
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F6F3EA]/70 active:bg-[#EFE9DA]/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F3EA] text-[#57534E]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-[#1C1917]">
                  Privacy Policy and About
                </p>
                <p className="truncate text-[12px] font-normal text-[#57534E]">
                  Data privacy and RenTahanan system info
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#57534E]" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Display Mode */}
      <section className="rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Display
        </h2>
        <p className="mt-0.5 text-[12.5px] font-normal text-[#57534E]">
          Choose how the app fills your screen
        </p>
        <div className="mt-3">
          <ViewModeToggle />
        </div>
      </section>

      {/* Add Caretaker Modal */}
      <Modal
        isOpen={addStaffOpen}
        onClose={() => setAddStaffOpen(false)}
      >
        <form onSubmit={handleAddCaretaker} className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="text-left">
              <p className="text-[12px] font-medium text-[#57534E]">Staff Account</p>
              <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                Add Caretaker
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setAddStaffOpen(false)}
              aria-label="Close add caretaker modal"
              className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {addStaffError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <span>{addStaffError}</span>
            </div>
          )}

          <div className="space-y-3 text-left">
            <p className="rounded-xl bg-[#F6F3EA] px-3.5 py-2.5 text-[12px] font-normal text-[#57534E]">
              Staff accounts store login credentials (<code className="font-mono text-[#1C1917]">username</code>, <code className="font-mono text-[#1C1917]">role</code>, password) per the database schema.
            </p>

            <div>
              <label
                htmlFor="staff-username"
                className="mb-1 block text-[13px] font-semibold text-[#57534E]"
              >
                Username
              </label>
              <input
                id="staff-username"
                type="text"
                required
                value={staffUsername}
                onChange={(e) => setStaffUsername(e.target.value)}
                placeholder="e.g. caretaker.maria"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-3.5 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-1 block text-[13px] font-semibold text-[#57534E]"
              >
                Temporary Password
              </label>
              <input
                id="staff-password"
                type="password"
                required
                minLength={6}
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-3.5 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setAddStaffOpen(false)}
              className="flex h-12 min-h-[48px] items-center justify-center rounded-xl border border-[#1C1917]/15 bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1C1917]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex h-12 min-h-[48px] items-center justify-center rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
            >
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Staff Password Modal */}
      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
      >
        {resetTarget && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="text-left">
                <p className="text-[12px] font-medium text-[#57534E]">
                  @{resetTarget.username} · {resetTarget.role}
                </p>
                <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                  Reset Password
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                aria-label="Close reset password modal"
                className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {resetError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{resetError}</span>
              </div>
            )}

            <div className="text-left">
              <label
                htmlFor="reset-new-password"
                className="mb-1 block text-[13px] font-semibold text-[#57534E]"
              >
                New Password
              </label>
              <input
                id="reset-new-password"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-3.5 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="flex h-12 min-h-[48px] items-center justify-center rounded-xl border border-[#1C1917]/15 bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1C1917]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex h-12 min-h-[48px] items-center justify-center rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
              >
                Update Password
              </button>
            </div>
          </form>
        )}
      </Modal>
      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />
      <TenantRulesModal
        isOpen={rulesOpen}
        onClose={() => setRulesOpen(false)}
      />
      <PrivacyAboutModal
        isOpen={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
      />
    </div>

    {/* Printable Monthly Audit Report Modal */}
    <Modal
      isOpen={printModalOpen}
      onClose={() => setPrintModalOpen(false)}
      backdropClass="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4 anim-fade-in print:static print:block print:bg-white print:p-0 print:backdrop-blur-none"
      panelClass="flex max-h-[90dvh] w-full max-w-[390px] flex-col overflow-hidden rounded-t-3xl bg-[#FFFFFF] shadow-2xl sm:rounded-2xl print:max-h-none print:max-w-none print:w-full print:overflow-visible print:rounded-none print:shadow-none"
    >
          {/* Modal Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#1C1917]/10 px-5 pt-5 pb-3.5 print:border-[#1C1917]/20 print:px-0 print:pt-0">
            <div className="min-w-0 text-left">
              <p className="text-[12px] font-medium text-[#57534E]">
                {DORMITORY_NAME} · RenTahanan
              </p>
              <h3 className="font-display text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
                Monthly Audit Report
              </h3>
              <p className="tabular-nums mt-0.5 text-[13px] font-semibold text-[#1C1917]">
                {selectedMonthLabel}
              </p>
              <p className="tabular-nums mt-0.5 text-[11px] text-[#57534E]">
                Generated: {printGeneratedAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPrintModalOpen(false)}
              aria-label="Close print report modal"
              className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917] transition-colors hover:bg-[#EBDDB8] print:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable Printable Report Body */}
          <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-5 py-4 print:overflow-visible print:px-0">
            {/* KPI Totals Summary */}
            <div className="grid grid-cols-2 gap-2 print:grid-cols-4">
              <div className="rounded-xl bg-[#F6F3EA] p-3 text-left print:border print:border-[#1C1917]/15 print:bg-white">
                <p className="text-[11px] font-semibold text-[#57534E]">Bed Occupancy</p>
                <p className="font-display tabular-nums mt-0.5 text-[18px] font-semibold text-[#1C1917]">
                  {monthOccupancyRate}%
                </p>
                <p className="tabular-nums text-[11px] text-[#57534E]">
                  {monthOccupiedCount}/{beds.length} beds
                </p>
              </div>
              <div className="rounded-xl bg-[#F6F3EA] p-3 text-left print:border print:border-[#1C1917]/15 print:bg-white">
                <p className="text-[11px] font-semibold text-[#57534E]">Total Billed</p>
                <p className="font-display tabular-nums mt-0.5 text-[18px] font-semibold text-[#1C1917]">
                  {formatPeso(monthTotalBilled)}
                </p>
                <p className="tabular-nums text-[11px] text-[#57534E]">
                  {monthStatements.length} {monthStatements.length === 1 ? 'bill' : 'bills'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F6F3EA] p-3 text-left print:border print:border-[#1C1917]/15 print:bg-white">
                <p className="text-[11px] font-semibold text-[#57534E]">Collected</p>
                <p className="font-display tabular-nums mt-0.5 text-[18px] font-semibold text-[#15803D]">
                  {formatPeso(monthTotalCollected)}
                </p>
                <p className="tabular-nums text-[11px] text-[#57534E]">
                  {monthPayments.length}{' '}
                  {monthPayments.length === 1 ? 'payment' : 'payments'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F6F3EA] p-3 text-left print:border print:border-[#1C1917]/15 print:bg-white">
                <p className="text-[11px] font-semibold text-[#57534E]">Unpaid Balance</p>
                <p className="font-display tabular-nums mt-0.5 text-[18px] font-semibold text-[#DC2626]">
                  {formatPeso(monthUnpaidBalance)}
                </p>
                <p className="tabular-nums text-[11px] text-[#57534E]">
                  {monthUnpaidStatements.length} unpaid
                </p>
              </div>
            </div>

            {/* Itemized Audit Log Table */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-[13px] font-semibold text-[#1C1917]">
                  Itemized Audit Log ({filteredMonthAuditEntries.length})
                  {auditFilter !== 'ALL' ? ` · ${AUDIT_FILTER_LABELS[auditFilter]}` : ''}
                </h4>
              </div>

              {filteredMonthAuditEntries.length === 0 ? (
                <div className="rounded-xl bg-[#F6F3EA] px-4 py-5 text-center text-[13px] text-[#57534E]">
                  No matching audit log entries recorded for {selectedMonthLabel}.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#1C1917]/10">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#1C1917]/10 bg-[#EFE9DA]/60 text-[11px] font-semibold text-[#57534E] print:bg-stone-100">
                        <th className="px-3 py-2">Action and Details</th>
                        <th className="px-2 py-2 text-right">Amount / Ref</th>
                        <th className="hidden px-3 py-2 print:table-cell">Date and Actor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1C1917]/10 text-[12px]">
                      {filteredMonthAuditEntries.map((entry) => (
                        <tr key={entry.id} className="align-top">
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-[#1C1917]">
                              {entry.title}{' '}
                              <span className="font-normal text-[#57534E]">
                                ({entry.categoryLabel})
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#57534E]">
                              {[entry.boarderName, entry.bedRoom].filter(Boolean).join(' · ') ||
                                entry.summaryText}
                            </p>
                            <p className="tabular-nums mt-0.5 text-[11px] text-stone-500 print:hidden">
                              {entry.performedBy} · {entry.formattedDate}
                            </p>
                          </td>
                          <td className="tabular-nums px-2 py-2.5 text-right">
                            <p className="font-semibold text-[#1C1917]">
                              {entry.amount ?? '—'}
                            </p>
                            {entry.reference && (
                              <p className="mt-0.5 text-[11px] text-[#57534E]">
                                {entry.reference}
                              </p>
                            )}
                          </td>
                          <td className="tabular-nums hidden px-3 py-2.5 text-[11px] text-[#57534E] print:table-cell">
                            <p className="font-medium text-[#1C1917]">{entry.performedBy}</p>
                            <p className="mt-0.5">{entry.formattedDate}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer Actions (hidden when printing) */}
          <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-[#1C1917]/10 bg-[#FFFFFF] px-5 pt-3 pb-5 print:hidden">
            <button
              type="button"
              onClick={() => setPrintModalOpen(false)}
              className="flex h-12 min-h-[48px] items-center justify-center rounded-full border border-[#1C1917]/15 bg-white px-4 text-[14px] font-semibold text-[#1C1917] transition-colors hover:bg-[#F6F3EA]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleTriggerPrint}
              className="flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
            >
              <Printer className="h-4 w-4 shrink-0" />
              <span>Print Now</span>
            </button>
          </div>
    </Modal>
    </>
  );
};
