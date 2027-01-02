import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  Receipt,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { DigitalReceiptModal } from '../components/DigitalReceiptModal';
import { TenantRulesModal } from '../components/TenantRulesViews';
import { useApp } from '../context/AppContext';
import { BillingStatement, BillingStatus, formatRoomType, Payment, TenantStatus } from '../types/dorm';

import { DORMITORY_NAME } from '../constants/dorm';

function resolveCoveredMonths(
  payment: Payment,
  billingStatements: BillingStatement[]
): string[] {
  if (payment.covered_months && payment.covered_months.length > 0) {
    return payment.covered_months;
  }
  if (payment.billing_statement_ids && payment.billing_statement_ids.length > 0) {
    const months = payment.billing_statement_ids
      .map((id) => billingStatements.find((b) => b.id === id)?.billing_month)
      .filter((m): m is string => Boolean(m));
    if (months.length > 0) return months;
  }
  const match = /Advance rent(?:\s*\([^)]*\))?:\s*([^|—–(\n]+)/i.exec(payment.remarks ?? '');
  if (match && match[1]) {
    const parsed = match[1]
      .split(/,\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length > 0) return parsed;
  }
  if (payment.billing_statement_id) {
    const linked = billingStatements.find((b) => b.id === payment.billing_statement_id);
    if (linked?.billing_month) return [linked.billing_month];
  }
  return [];
}

function formatDisplayDate(value: string): string {
  const ymdMatch = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const monthIndex = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    const localDate = new Date(year, monthIndex, day);
    if (!Number.isNaN(localDate.getTime())) {
      return localDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getBillingStatusLabel(status: BillingStatus): string {
  switch (status) {
    case BillingStatus.PAID:
      return 'Paid';
    case BillingStatus.OVERDUE:
      return 'Overdue';
    case BillingStatus.UNPAID:
    default:
      return 'Unpaid';
  }
}

export const MyRoomTab: React.FC = () => {
  const { currentUser, tenants, beds, rooms, contracts, getTenantUnpaidTotal } = useApp();
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const bed = tenant?.bed_id ? beds.find((b) => b.id === tenant.bed_id) : null;
  const room = bed ? rooms.find((r) => r.id === bed.room_id) : null;
  const contract = tenant
    ? contracts.find((c) => c.tenant_id === tenant.id && c.status === 'ACTIVE')
    : null;
  const isMovedOut = tenant?.status === TenantStatus.MOVED_OUT;
  const isFlaggedDebt = tenant?.status === TenantStatus.FLAGGED_DEBT;
  const unpaidTotal = tenant ? getTenantUnpaidTotal(tenant.id) : 0;

  const tenantContracts = tenant
    ? contracts
        .filter((c) => c.tenant_id === tenant.id)
        .sort((a, b) => {
          const endDiff = String(b.end_date ?? b.start_date).localeCompare(
            String(a.end_date ?? a.start_date)
          );
          if (endDiff !== 0) return endDiff;
          return String(b.start_date).localeCompare(String(a.start_date));
        })
    : [];
  const lastStayContract =
    tenantContracts.find((c) => c.status === 'COMPLETED') ??
    tenantContracts.find((c) => c.status === 'TERMINATED') ??
    null;
  const lastBed = lastStayContract
    ? beds.find((b) => b.id === lastStayContract.bed_id) ?? null
    : null;
  const lastRoom = lastBed
    ? rooms.find((r) => r.id === lastBed.room_id) ?? null
    : null;

  const tenantFullName = tenant
    ? `${tenant.first_name} ${tenant.last_name}`.trim()
    : `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim() || 'My Room';
  const roomSubtitle =
    bed && room
      ? `My Room · Room ${room.room_number} · Bed ${bed.bed_code}`
      : isFlaggedDebt
      ? 'My Room · Account Flagged'
      : isMovedOut
      ? 'My Room · Moved Out'
      : 'My Room · Pending Bed Assignment';

  return (
    <div className="space-y-4 pb-4">
      <div className="mt-5">
        <h1 className="font-display text-[24px] @4xl:text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#1C1917]">
          {tenantFullName}
        </h1>
        <p className="tabular-nums mt-1 text-[13px] font-normal text-[#57534E]">
          {roomSubtitle}
        </p>
      </div>

      {bed && room && contract ? (
        <section className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[12px] font-semibold text-[#15803D]">
              Active contract
            </span>
            <UserCheck className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
          </div>

          <p className="font-display tabular-nums mt-4 text-[24px] font-semibold leading-none tracking-[-0.02em] text-[#1C1917]">
            Bed {bed.bed_code}
          </p>
          <p className="mt-1 text-[13px] font-normal text-[#57534E]">
            Room {room.room_number} · Floor {room.floor_level} · {formatRoomType(room.type)}
          </p>

          <dl className="mt-4 space-y-2.5 border-t border-[#1C1917]/[0.06] pt-4">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Check-in date</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatDisplayDate(contract.start_date)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Lease end date</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {contract.end_date ? formatDisplayDate(contract.end_date) : 'Open-ended'}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-[#1C1917]/[0.06] pt-2.5">
              <dt className="text-[13px] font-normal text-[#57534E]">Monthly rate</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatPeso(contract.monthly_rate)}/mo
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Advance rent paid</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatPeso(contract.advance_rent_paid)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Refundable deposit</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#15803D]">
                {formatPeso(contract.deposit_paid)}
              </dd>
            </div>
          </dl>
        </section>
      ) : isFlaggedDebt ? (
        <div className="rounded-2xl bg-[#FEE2E2] p-5 text-left shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-[#DC2626]">
              Unsettled exit balance
            </span>
            <AlertTriangle className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
          </div>
          <p className="font-display mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
            Account Flagged - Unpaid Balance
          </p>
          <p className="mt-2 text-[14px] font-normal leading-snug text-[#1C1917]/85">
            {unpaidTotal > 0
              ? `Your account has an unsettled balance of ${formatPeso(unpaidTotal)}. `
              : 'Your account has an unsettled exit balance. '}
            Please settle your balance at the dormitory desk before starting a new contract or bed assignment.
          </p>
        </div>
      ) : isMovedOut ? (
        <section className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-[#EFE9DA] px-3 py-1 text-[12px] font-semibold text-[#57534E]">
              Moved Out
            </span>
            <CheckCircle2 className="h-5 w-5 text-[#57534E]" aria-hidden="true" />
          </div>

          <p className="font-display mt-4 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            Tenancy Completed
          </p>

          {lastStayContract && (
            <dl className="mt-4 space-y-2.5 border-t border-[#1C1917]/[0.06] pt-4">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[13px] font-normal text-[#57534E]">Previous room / bed</dt>
                <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                  {lastRoom && lastBed
                    ? `Room ${lastRoom.room_number} · Bed ${lastBed.bed_code}`
                    : lastBed
                    ? `Bed ${lastBed.bed_code}`
                    : `Bed #${lastStayContract.bed_id}`}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[13px] font-normal text-[#57534E]">Check-in date</dt>
                <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                  {formatDisplayDate(lastStayContract.start_date)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[13px] font-normal text-[#57534E]">End date</dt>
                <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                  {lastStayContract.end_date ? formatDisplayDate(lastStayContract.end_date) : '—'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-[#1C1917]/[0.06] pt-2.5">
                <dt className="text-[13px] font-normal text-[#57534E]">Monthly rate</dt>
                <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                  {formatPeso(lastStayContract.monthly_rate)}/mo
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[13px] font-normal text-[#57534E]">
                  {lastStayContract.status === 'COMPLETED'
                    ? 'Deposit refunded'
                    : 'Previous deposit'}
                </dt>
                <dd className="tabular-nums text-right text-[14px] font-semibold text-[#15803D]">
                  {formatPeso(lastStayContract.deposit_paid)}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-4 rounded-xl bg-[#EFE9DA]/80 px-3.5 py-3 text-[13px] font-normal leading-snug text-[#1C1917]">
            Planning to return? Visit the dormitory desk with a valid ID to start a new contract.
          </div>
        </section>
      ) : (
        <div className="rounded-2xl bg-[#DBEAFE] p-5 text-left shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-[#1D63DC]">
              Awaiting on-site bed assignment
            </span>
            <Clock className="h-5 w-5 text-[#1D63DC]" aria-hidden="true" />
          </div>
          <p className="font-display mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
            Awaiting On-Site Bed Assignment
          </p>
          <p className="mt-2 text-[14px] font-normal leading-snug text-[#1C1917]/85">
            Your boarder profile is registered. Visit the dormitory desk with a valid ID to pick your bedspace and sign your contract on-site.
          </p>
        </div>
      )}

      {/* Read-only Boarder Details */}
      <section className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
            Boarder Details
          </h2>
          <FileText className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
        </div>
        <dl className="mt-4 space-y-2.5 text-left">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[13px] font-normal text-[#57534E]">Full name</dt>
            <dd className="text-right text-[14px] font-semibold text-[#1C1917]">
              {currentUser?.first_name} {currentUser?.last_name}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[13px] font-normal text-[#57534E]">Mobile</dt>
            <dd className="tabular-nums whitespace-nowrap text-[14px] font-semibold text-[#1C1917]">
              {tenant?.contact_number ?? currentUser?.contact_number}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="whitespace-nowrap text-[13px] font-normal text-[#57534E]">
              Emergency contact
            </dt>
            <dd className="text-right text-[14px] font-semibold text-[#1C1917]">
              {tenant?.emergency_contact ?? 'On file'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Dorm Rules and Regulations Card */}
      <button
        type="button"
        onClick={() => setRulesModalOpen(true)}
        className="flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs transition-colors hover:bg-[#EFE9DA]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
      >
        <div className="min-w-0">
          <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
            House Rules and Regulations
          </p>
          <p className="mt-0.5 text-[12px] font-normal text-[#57534E]">
            {DORMITORY_NAME}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[12px] font-semibold text-[#15803D]">
            Agreed
          </span>
          <ChevronRight className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
        </div>
      </button>

      <TenantRulesModal
        isOpen={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
      />
    </div>
  );
};

export const MyBillsTab: React.FC = () => {
  const {
    currentUser,
    tenants,
    beds,
    rooms,
    billingStatements,
    payments,
    getTenantUnpaidTotal,
  } = useApp();
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [activeFilter, setActiveFilter] = useState<'Unpaid' | 'Paid'>('Unpaid');

  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const myStatements = tenant
    ? billingStatements
        .filter((b) => b.tenant_id === tenant.id)
        .sort((a, b) => Date.parse(b.due_date) - Date.parse(a.due_date))
    : [];

  const unpaidCount = myStatements.filter(
    (b) => b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE
  ).length;
  const paidCount = myStatements.filter((b) => b.status === BillingStatus.PAID).length;

  const filteredStatements = myStatements.filter((bill) => {
    if (activeFilter === 'Unpaid') {
      return bill.status === BillingStatus.UNPAID || bill.status === BillingStatus.OVERDUE;
    }
    return bill.status === BillingStatus.PAID;
  });

  const myPayments = tenant
    ? payments.filter((p) => p.tenant_id === tenant.id)
    : [];
  const outstandingBalance = tenant ? getTenantUnpaidTotal(tenant.id) : 0;
  const isSettled = outstandingBalance === 0;
  const isMovedOutSettled = tenant?.status === TenantStatus.MOVED_OUT && isSettled;

  const selectedBed = selectedReceipt
    ? beds.find((b) => b.bed_code === selectedReceipt.bed_code) ??
      (tenant?.bed_id ? beds.find((b) => b.id === tenant.bed_id) ?? null : null)
    : null;
  const selectedRoom = selectedBed
    ? rooms.find((r) => r.id === selectedBed.room_id) ?? null
    : null;
  const fallbackName = `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim();
  const tenantDisplayName = tenant
    ? `${tenant.first_name} ${tenant.last_name}`
    : selectedReceipt?.tenant_name || fallbackName || 'Boarder';
  const bedRoomDisplay = selectedReceipt
    ? selectedRoom
      ? `Bed ${selectedReceipt.bed_code} · Room ${selectedRoom.room_number}`
      : `Bed ${selectedReceipt.bed_code}`
    : '';

  return (
    <>
      <div className={`space-y-4 pb-4 ${selectedReceipt ? 'print:hidden' : ''}`}>
        <div className="mt-5">
          <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            My Bills
          </h1>
          <p className="mt-0.5 text-[13px] font-normal text-[#57534E]">
            {DORMITORY_NAME} · Monthly flat-rate rent statements
          </p>
        </div>

        {/* Semantic Current Balance Card */}
        <div
          className={`flex items-center justify-between rounded-xl p-4 ${
            isSettled ? 'bg-[#DCFCE7]' : 'bg-[#FEE2E2]'
          }`}
        >
          <div className="text-left">
            <p
              className={`text-[14px] font-semibold ${
                isSettled ? 'text-[#15803D]' : 'text-[#DC2626]'
              }`}
            >
              Current Balance
            </p>
            <p
              className={`mt-0.5 text-[13px] font-normal ${
                isSettled ? 'text-[#15803D]' : 'text-[#DC2626]'
              }`}
            >
              {isSettled ? 'All bills settled' : 'Unpaid statement due'}
            </p>
          </div>
          <p
            className={`font-display tabular-nums text-right text-[24px] font-semibold tracking-[-0.02em] ${
              isSettled ? 'text-[#15803D]' : 'text-[#DC2626]'
            }`}
          >
            {formatPeso(outstandingBalance)}
          </p>
        </div>

        {/* Cash Payment Reminder Callout */}
        {!isMovedOutSettled && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#C59B27]/25 bg-[#EFE9DA]/80 p-4 text-left">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EBDDB8] text-[#1C1917]">
              <Banknote className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-[13.5px] font-semibold leading-snug text-[#1C1917]">
                Cash Payment Only
              </p>
              <p className="mt-0.5 text-[13px] font-normal leading-relaxed text-[#57534E]">
                Please pay your rent at the Caretaker&apos;s Reception Desk and ask for your Official Receipt (OR).
              </p>
            </div>
          </div>
        )}

        {myStatements.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
            <CreditCard className="h-6 w-6 text-[#57534E]" aria-hidden="true" />
            <p className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
              No Billing Statements Yet
            </p>
            <p className="mt-1 text-[13px] font-normal text-[#57534E]">
              Statements appear here once your on-site bedspace contract is activated.
            </p>
          </div>
        ) : (
          <>
            {/* Filter Tabs */}
            <div className="flex gap-2 rounded-xl bg-[#EFE9DA] p-1">
              <button
                type="button"
                onClick={() => setActiveFilter('Unpaid')}
                className={`min-h-[44px] flex-1 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${
                  activeFilter === 'Unpaid'
                    ? 'bg-[#FFFFFF] text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Unpaid ({unpaidCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('Paid')}
                className={`min-h-[44px] flex-1 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${
                  activeFilter === 'Paid'
                    ? 'bg-[#FFFFFF] text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Paid ({paidCount})
              </button>
            </div>

            {filteredStatements.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
                <CreditCard className="h-6 w-6 text-[#57534E]" aria-hidden="true" />
                <p className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                  No {activeFilter} Statements
                </p>
                <p className="mt-1 text-[13px] font-normal text-[#57534E]">
                  {activeFilter === 'Unpaid'
                    ? 'All bills settled, no unpaid statements found.'
                    : 'No paid statement records found.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
            {filteredStatements.map((bill) => {
              const isPaid = bill.status === BillingStatus.PAID;
              const isOverdue = bill.status === BillingStatus.OVERDUE;
              const matchedPayment = isPaid
                ? myPayments.find(
                    (p) =>
                      p.billing_statement_id === bill.id ||
                      p.billing_statement_ids?.includes(bill.id)
                  ) ?? null
                : null;
              const badgeStyle = isPaid
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : isOverdue
                ? 'bg-[#FEE2E2] text-[#DC2626]'
                : 'bg-[#EBDDB8] text-[#1C1917]';

              const cardContent = (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-left">
                      <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                        {bill.billing_month}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#57534E]">
                        Bed {bill.bed_code} · Due {formatDisplayDate(bill.due_date)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-0.5 text-[12px] font-semibold ${badgeStyle}`}
                    >
                      {getBillingStatusLabel(bill.status)}
                    </span>
                  </div>

                  {isOverdue && (
                    <div className="mt-3 rounded-xl border border-[#DC2626]/15 bg-[#FEE2E2]/70 px-3.5 py-3 text-left">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#DC2626]">
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Overdue notice</span>
                        </span>
                        <span className="tabular-nums rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[12px] font-semibold text-[#DC2626]">
                          {bill.overdue_warning_count > 0
                            ? `Warning #${bill.overdue_warning_count}`
                            : 'Warning issued'}
                        </span>
                      </div>
                      <p className="tabular-nums mt-1.5 text-[12.5px] font-normal leading-snug text-[#991B1B]">
                        {bill.eviction_eligible_date ? (
                          <>
                            Grace deadline:{' '}
                            <span className="font-semibold text-[#7F1D1D]">
                              {formatDisplayDate(bill.eviction_eligible_date)}
                            </span>{' '}
                            (eviction eligible after this date)
                          </>
                        ) : (
                          'Please settle the full amount at the dormitory desk to clear your overdue status.'
                        )}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 space-y-2 border-t border-[#1C1917]/[0.06] pt-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="text-[13px] font-normal text-[#57534E]">Monthly rent</span>
                      <span className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                        {formatPeso(bill.base_rent)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#1C1917]/[0.06] pt-3">
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1C1917]">
                      {isPaid ? (
                        <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                      ) : (
                        <AlertCircle
                          className={`h-4 w-4 ${isOverdue ? 'text-[#DC2626]' : 'text-[#57534E]'}`}
                          aria-hidden="true"
                        />
                      )}
                      Total due
                    </span>
                    <span className="font-display tabular-nums text-right text-[20px] font-semibold text-[#1C1917]">
                      {formatPeso(bill.amount_due)}
                    </span>
                  </div>

                  {matchedPayment && (
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#1C1917]/[0.06] pt-2.5 text-[12.5px]">
                      <span className="tabular-nums font-semibold text-[#15803D]">
                        {matchedPayment.or_number}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#57534E]">
                        <span>View receipt</span>
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                  )}
                </>
              );

              return matchedPayment ? (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => setSelectedReceipt(matchedPayment)}
                  className="block w-full rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs transition-colors hover:bg-[#EFE9DA]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
                >
                  {cardContent}
                </button>
              ) : (
                <div
                  key={bill.id}
                  className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs"
                >
                  {cardContent}
                </div>
              );
            })}
              </div>
            )}
          </>
        )}
      </div>

      <DigitalReceiptModal
        isOpen={selectedReceipt !== null}
        onClose={() => setSelectedReceipt(null)}
        payment={selectedReceipt}
        tenantName={tenantDisplayName}
        bedRoomDisplay={bedRoomDisplay}
        coveredMonths={
          selectedReceipt ? resolveCoveredMonths(selectedReceipt, billingStatements) : []
        }
        remainingBalance={outstandingBalance}
      />
    </>
  );
};

export const HistoryTab: React.FC = () => {
  const {
    currentUser,
    tenants,
    beds,
    rooms,
    contracts,
    billingStatements,
    payments,
    getTenantUnpaidTotal,
  } = useApp();

  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const activeContract = tenant
    ? contracts.find((c) => c.tenant_id === tenant.id && c.status === 'ACTIVE')
    : null;
  const isMovedOut = tenant?.status === TenantStatus.MOVED_OUT && !activeContract;
  const myPayments = tenant
    ? payments.filter((p) => p.tenant_id === tenant.id)
    : [];
  const remainingBalance = tenant ? getTenantUnpaidTotal(tenant.id) : 0;

  const selectedCoveredMonths = selectedPayment
    ? resolveCoveredMonths(selectedPayment, billingStatements)
    : [];

  const selectedBed = selectedPayment
    ? beds.find((b) => b.bed_code === selectedPayment.bed_code) ??
      (tenant?.bed_id ? beds.find((b) => b.id === tenant.bed_id) ?? null : null)
    : null;
  const selectedRoom = selectedBed
    ? rooms.find((r) => r.id === selectedBed.room_id) ?? null
    : null;

  const fallbackName = `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim();
  const tenantDisplayName = tenant
    ? `${tenant.first_name} ${tenant.last_name}`
    : selectedPayment?.tenant_name || fallbackName || 'Boarder';

  const bedRoomDisplay = selectedPayment
    ? selectedRoom
      ? `Bed ${selectedPayment.bed_code} · Room ${selectedRoom.room_number}`
      : `Bed ${selectedPayment.bed_code}`
    : '';

  return (
    <>
      <div className={`space-y-4 pb-4 ${selectedPayment ? 'print:hidden' : ''}`}>
        <div className="mt-5">
          <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            Payment History
          </h1>
          <p className="mt-0.5 text-[13px] font-normal text-[#57534E]">
            {DORMITORY_NAME} · Cash receipts and deposit record
          </p>
        </div>

        {/* Security Deposit Held (Refundable) Summary Card */}
        <section className="rounded-2xl border border-[#15803D]/15 bg-[#FFFFFF] p-5 text-left shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                  {isMovedOut
                    ? 'Security Deposit Cleared'
                    : 'Security Deposit Held (Refundable)'}
                </h2>
              </div>
              <p className="mt-1 text-[13px] font-normal leading-snug text-[#57534E]">
                {isMovedOut
                  ? 'Your tenancy is completed and no deposit is currently held by the dorm.'
                  : 'Held by the dorm during your stay; refundable upon move-out clearance'}
              </p>
            </div>
            <p className="font-display tabular-nums shrink-0 text-right text-[20px] font-semibold text-[#15803D]">
              {formatPeso(activeContract?.deposit_paid ?? 0)}
            </p>
          </div>
          {activeContract && activeContract.advance_rent_paid > 0 && (
            <div className="mt-3.5 flex items-baseline justify-between gap-4 border-t border-[#1C1917]/[0.06] pt-2.5">
              <span className="text-[13px] font-normal text-[#57534E]">Advance rent paid</span>
              <span className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatPeso(activeContract.advance_rent_paid)}
              </span>
            </div>
          )}
        </section>

        {/* Monthly Rent Payment History */}
        <div className="pt-1">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1917]">
              Monthly Rent Payments
            </h2>
            {myPayments.length > 0 && (
              <span className="tabular-nums text-[12.5px] font-medium text-[#57534E]">
                {myPayments.length} {myPayments.length === 1 ? 'receipt' : 'receipts'}
              </span>
            )}
          </div>

          {myPayments.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
              <Receipt className="h-6 w-6 text-[#57534E]" aria-hidden="true" />
              <p className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                No Payments Recorded
              </p>
              <p className="mt-1 text-[13px] font-normal text-[#57534E]">
                Your Official Receipts will be listed here after your first cash rent payment.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {myPayments.map((pay) => {
                const coveredMonths = resolveCoveredMonths(pay, billingStatements);
                const monthsLabel = coveredMonths.join(', ');
                return (
                  <button
                    key={pay.id}
                    type="button"
                    onClick={() => setSelectedPayment(pay)}
                    className="block w-full rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs transition-colors hover:bg-[#EFE9DA]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 text-left">
                        <p className="tabular-nums text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                          {pay.or_number}
                        </p>
                        <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#57534E]">
                          {formatDisplayDate(pay.payment_date)} · {pay.payment_method}
                          {monthsLabel ? ` · ${monthsLabel}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <p className="tabular-nums text-right text-[18px] font-semibold text-[#15803D]">
                          {formatPeso(pay.amount_paid)}
                        </p>
                        <ChevronRight className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#1C1917]/[0.06] pt-2.5 text-[12.5px]">
                      {pay.signature_verified ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Verified cash receipt</span>
                        </span>
                      ) : (
                        <span className="font-normal text-[#57534E]">Official receipt</span>
                      )}
                      <span className="font-medium text-[#57534E]">View receipt</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <DigitalReceiptModal
        isOpen={selectedPayment !== null}
        onClose={() => setSelectedPayment(null)}
        payment={selectedPayment}
        tenantName={tenantDisplayName}
        bedRoomDisplay={bedRoomDisplay}
        coveredMonths={selectedCoveredMonths}
        remainingBalance={remainingBalance}
      />
    </>
  );
};
