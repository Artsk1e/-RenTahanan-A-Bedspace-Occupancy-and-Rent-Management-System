import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Download,
  FilePlus2,
  Printer,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { PageDots } from '../components/PageDots';
import { SidePagers } from '../components/SidePagers';
import { Modal } from '../components/Modal';
import { ViewSelect } from '../components/ViewSelect';
import { useSwipePages } from '../hooks/useSwipePages';
import { CURRENT_DEMO_DATE, useApp } from '../context/AppContext';
import { BillingStatement, BillingStatus, Payment, Tenant } from '../types/dorm';

type BillingFilter = 'ALL' | BillingStatus;

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_TO_SHORT_MONTH: Record<string, string> = {
  january: 'Jan',
  february: 'Feb',
  march: 'Mar',
  april: 'Apr',
  may: 'May',
  june: 'Jun',
  july: 'Jul',
  august: 'Aug',
  september: 'Sep',
  october: 'Oct',
  november: 'Nov',
  december: 'Dec',
};

function formatBillingMonthShort(billingMonth: string): string {
  const parts = billingMonth.trim().split(/\s+/);
  if (parts.length === 2) {
    const short = FULL_TO_SHORT_MONTH[parts[0].toLowerCase()];
    if (short) return `${short} ${parts[1]}`;
  }
  return billingMonth;
}

function formatShortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = SHORT_MONTHS[monthIdx];
  if (!month) return isoDate;
  return `${month} ${day}`;
}

function formatFullShortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = SHORT_MONTHS[monthIdx];
  if (!month) return isoDate;
  return `${month} ${day}, ${year}`;
}

interface DigitalReceiptData {
  payment: Payment;
  statement: BillingStatement | null;
  tenant: Tenant | undefined;
  remainingBalance: number;
}

interface BillingViewProps {
  pendingWalkInPayment?: boolean;
  onConsumeWalkInPayment?: () => void;
}

interface StartMonthPreview {
  billingMonth: string;
  dueDate: string;
  pendingCount: number;
  totalAmount: number;
  complete: boolean;
}

export const BillingView: React.FC<BillingViewProps> = ({
  pendingWalkInPayment = false,
  onConsumeWalkInPayment,
}) => {
  const {
    billingStatements,
    tenants,
    payments,
    totalUnpaidBalances,
    getTenantUnpaidTotal,
    generateMonthlyBills,
    previewNextBillingCycle,
    checkOverdueBills,
    recordCashPayment,
    nextSuggestedOrNumber,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<BillingFilter>('ALL');
  const [tableMonth, setTableMonth] = useState<string | null>(null);
  const [rowPage, setRowPage] = useState(1);
  const [startMonthPreview, setStartMonthPreview] = useState<StartMonthPreview | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Payment Modal State (supports either a BillingStatement OR Walk-In Payment)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [viewType, setViewType] = useState<'grid' | 'table' | 'cards'>('cards');
  const [paymentTarget, setPaymentTarget] = useState<BillingStatement | null>(null);
  const [walkInBillId, setWalkInBillId] = useState('');
  const [walkInQuery, setWalkInQuery] = useState('');
  const [walkInDropdownOpen, setWalkInDropdownOpen] = useState(false);
  const [walkInAmount, setWalkInAmount] = useState('');
  const [orNumber, setOrNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(CURRENT_DEMO_DATE);
  const [remarks, setRemarks] = useState('');
  const [signatureVerified, setSignatureVerified] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  // Printable / Downloadable Digital Receipt Modal State
  const [receiptData, setReceiptData] = useState<DigitalReceiptData | null>(null);

  const unpaidOverdueBills = useMemo(() => {
    return billingStatements
      .filter(
        (b) => b.status === BillingStatus.UNPAID || b.status === BillingStatus.OVERDUE
      )
      .map((bill) => {
        const tenant = tenants.find((t) => t.id === bill.tenant_id);
        return {
          bill,
          tenant,
          fullName: tenant ? `${tenant.first_name} ${tenant.last_name}` : 'Boarder',
        };
      });
  }, [billingStatements, tenants]);

  const filteredWalkInBills = useMemo(() => {
    const q = walkInQuery.trim().toLowerCase();
    if (!q) return unpaidOverdueBills;
    return unpaidOverdueBills.filter(
      ({ bill, fullName }) =>
        fullName.toLowerCase().includes(q) || bill.bed_code.toLowerCase().includes(q)
    );
  }, [unpaidOverdueBills, walkInQuery]);

  const selectedWalkInEntry = useMemo(
    () => unpaidOverdueBills.find((item) => item.bill.id === walkInBillId) ?? null,
    [unpaidOverdueBills, walkInBillId]
  );

  useEffect(() => {
    if (!walkInDropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setWalkInDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [walkInDropdownOpen]);

  const totalCollected = billingStatements.reduce((sum, b) => sum + b.amount_paid, 0);

  const filteredStatements = useMemo(() => {
    if (statusFilter === 'ALL') return billingStatements;
    return billingStatements.filter((b) => b.status === statusFilter);
  }, [billingStatements, statusFilter]);

  // One month "page" at a time, newest first — shared by grid and table views.
  const billingMonths = useMemo(() => {
    return [...new Set(billingStatements.map((b) => b.billing_month))].sort((a, b) =>
      b.localeCompare(a)
    );
  }, [billingStatements]);

  const activeTableMonth =
    tableMonth && billingMonths.includes(tableMonth) ? tableMonth : billingMonths[0] ?? null;

  const monthStatements = useMemo(
    () => filteredStatements.filter((b) => b.billing_month === activeTableMonth),
    [filteredStatements, activeTableMonth]
  );

  // Swipe paging: 10 statements per page, shared by grid, table and cards views.
  const ROWS_PER_PAGE = 10;
  const totalRowPages = Math.max(1, Math.ceil(monthStatements.length / ROWS_PER_PAGE));
  const safeRowPage = Math.min(rowPage, totalRowPages);
  const pagedStatements = monthStatements.slice(
    (safeRowPage - 1) * ROWS_PER_PAGE,
    safeRowPage * ROWS_PER_PAGE
  );

  // Jump back to page 1 whenever the month or status filter changes.
  useEffect(() => {
    setRowPage(1);
  }, [tableMonth, statusFilter]);

  const goRowPage = (next: number) => {
    setRowPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const swipeRowPages = useSwipePages(
    () => safeRowPage < totalRowPages && goRowPage(safeRowPage + 1),
    () => safeRowPage > 1 && goRowPage(safeRowPage - 1)
  );

  const handleGenerateBills = () => {
    const res = generateMonthlyBills();
    setStartMonthPreview(null);
    if (res.createdCount > 0) {
      setActionBanner(
        `Started ${formatBillingMonthShort(res.billingMonth)}: created ${res.createdCount} ${res.createdCount === 1 ? 'bill' : 'bills'} and notified boarders.`
      );
    } else {
      setActionBanner(
        `You've already started ${formatBillingMonthShort(res.billingMonth)} — every active boarder already has a bill. Nothing was created.`
      );
    }
  };

  const handleCheckOverdue = () => {
    const res = checkOverdueBills();
    if (res.markedCount > 0 || res.warnedCount > 0) {
      setActionBanner(
        `${res.markedCount} ${res.markedCount === 1 ? 'bill' : 'bills'} marked overdue · ${res.warnedCount} new ${res.warnedCount === 1 ? 'warning' : 'warnings'}.`
      );
    } else {
      setActionBanner('No past-due UNPAID statements or weekly warnings due as of today.');
    }
  };

  const openStatement = (stmt: BillingStatement) => {
    if (stmt.status === BillingStatus.PAID) {
      const payment = payments.find((p) => p.billing_statement_id === stmt.id);
      if (payment) {
        const tenant = tenants.find((t) => t.id === stmt.tenant_id);
        setReceiptData({
          payment,
          statement: stmt,
          tenant,
          remainingBalance: getTenantUnpaidTotal(stmt.tenant_id),
        });
      }
      return;
    }

    setPaymentTarget(stmt);
    setOrNumber(nextSuggestedOrNumber);
    setPaymentDate(CURRENT_DEMO_DATE);
    setRemarks('');
    setSignatureVerified(false);
    setPaymentError(null);
    setPaymentModalOpen(true);
  };

  const openWalkInPayment = useCallback(() => {
    setPaymentTarget(null);
    setWalkInBillId('');
    setWalkInQuery('');
    setWalkInDropdownOpen(false);
    setWalkInAmount('');
    setOrNumber(nextSuggestedOrNumber);
    setPaymentDate(CURRENT_DEMO_DATE);
    setRemarks('Walk-in desk cash payment');
    setSignatureVerified(false);
    setPaymentError(null);
    setPaymentModalOpen(true);
  }, [nextSuggestedOrNumber]);

  useEffect(() => {
    if (pendingWalkInPayment) {
      openWalkInPayment();
      onConsumeWalkInPayment?.();
    }
  }, [pendingWalkInPayment, openWalkInPayment, onConsumeWalkInPayment]);

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);

    if (paymentTarget) {
      const res = recordCashPayment({
        billing_statement_id: paymentTarget.id,
        tenant_id: paymentTarget.tenant_id,
        bed_code: paymentTarget.bed_code,
        amount_paid: paymentTarget.amount_due,
        or_number: orNumber,
        payment_date: paymentDate,
        remarks,
        signature_verified: signatureVerified,
      });

      if (!res.ok || !res.payment) {
        setPaymentError(res.error ?? 'Could not record payment.');
        return;
      }

      setPaymentModalOpen(false);
      setPaymentTarget(null);
      setReceiptData({
        payment: res.payment,
        statement: res.statement ?? paymentTarget,
        tenant: res.tenant,
        remainingBalance: res.remainingBalance ?? 0,
      });
      return;
    }

    if (!selectedWalkInEntry) {
      setPaymentError('Please select an unpaid boarder for this walk-in payment.');
      return;
    }

    const parsedAmount = Number(walkInAmount);

    const res = recordCashPayment({
      billing_statement_id: selectedWalkInEntry.bill.id,
      tenant_id: selectedWalkInEntry.bill.tenant_id,
      bed_code: selectedWalkInEntry.bill.bed_code,
      amount_paid: parsedAmount,
      or_number: orNumber,
      payment_date: paymentDate,
      remarks,
      signature_verified: signatureVerified,
    });

    if (!res.ok || !res.payment) {
      setPaymentError(res.error ?? 'Could not record walk-in payment.');
      return;
    }

    setPaymentModalOpen(false);
    setReceiptData({
      payment: res.payment,
      statement: res.statement ?? selectedWalkInEntry.bill,
      tenant: res.tenant,
      remainingBalance: res.remainingBalance ?? 0,
    });
  };

  const handleDownloadReceipt = () => {
    if (!receiptData) return;
    const tenantFullName = receiptData.tenant
      ? `${receiptData.tenant.first_name} ${receiptData.tenant.last_name}`
      : receiptData.payment.tenant_name ?? 'Boarder';

    const lines = [
      "EVELYN'S LADY'S DORMITORY — RENTAHANAN",
      'OFFICIAL DIGITAL CASH RECEIPT',
      '----------------------------------------',
      `OR Number       : ${receiptData.payment.or_number}`,
      `Payment Date    : ${receiptData.payment.payment_date}`,
      `Tenant          : ${tenantFullName}`,
      `Bed Code        : ${receiptData.payment.bed_code}`,
      `Billing Period  : ${receiptData.statement?.billing_month ?? 'Walk-In Desk Payment'}`,
      `Amount Paid     : ${formatPeso(receiptData.payment.amount_paid)}`,
      `Remaining Bal.  : ₱0.00`,
      `Verification    : Acknowledgement Verified`,
      '----------------------------------------',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receiptData.payment.or_number}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const paymentTargetTenant = paymentTarget
    ? tenants.find((t) => t.id === paymentTarget.tenant_id)
    : null;

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
      {/* Page Header: title + month summary + month select + view select */}
      <div className="mt-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            Billing
          </h1>
          <p className="mt-1 text-[13px] tabular-nums text-[#57534E]">
            {activeTableMonth
              ? `${formatBillingMonthShort(activeTableMonth)} · ${monthStatements.length} ${
                  monthStatements.length === 1 ? 'entry' : 'entries'
                } · ${
                  monthStatements.filter((b) => b.status !== BillingStatus.PAID).length
                } unpaid`
              : 'No billing months yet'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <select
            aria-label="Billing month"
            value={activeTableMonth ?? ''}
            onChange={(e) => setTableMonth(e.target.value)}
            className="h-11 min-h-[44px] max-w-[140px] rounded-xl border border-[#1C1917]/10 bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#1C1917] shadow-xs"
          >
            {billingMonths.map((m) => (
              <option key={m} value={m}>
                {formatBillingMonthShort(m)}
              </option>
            ))}
          </select>
          <ViewSelect view={viewType} onChange={setViewType} />
        </div>
      </div>

      {/* Hero Collection Card + Compact Status Pills */}
      <div className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex items-end justify-between gap-4">
          <div className="text-left">
            <p className="text-[13px] font-normal text-[#57534E]">Total Collected</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold leading-none tracking-[-0.02em] text-[#15803D]">
              {formatPeso(totalCollected)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[13px] font-normal text-[#57534E]">Outstanding</p>
            <p className="tabular-nums mt-1 text-2xl font-semibold leading-none tracking-[-0.02em] text-[#DC2626]">
              {formatPeso(totalUnpaidBalances)}
            </p>
          </div>
        </div>

        {/* Compact Status Breakdown Chips */}
        <div className="mt-4 flex items-center gap-2 border-t border-[#1C1917]/[0.06] pt-3">
          {(
            [
              {
                label: 'Unpaid',
                status: BillingStatus.UNPAID,
                bg: 'bg-[#EBDDB8]/60 text-[#1C1917]',
                count: billingStatements.filter((b) => b.status === BillingStatus.UNPAID).length,
              },
              {
                label: 'Overdue',
                status: BillingStatus.OVERDUE,
                bg: 'bg-[#FEE2E2] text-[#DC2626]',
                count: billingStatements.filter((b) => b.status === BillingStatus.OVERDUE).length,
              },
              {
                label: 'Paid',
                status: BillingStatus.PAID,
                bg: 'bg-[#DCFCE7] text-[#15803D]',
                count: billingStatements.filter((b) => b.status === BillingStatus.PAID).length,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.status}
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === item.status ? 'ALL' : item.status))
              }
              className={`flex h-12 min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-semibold transition-transform active:scale-[0.98] ${item.bg} ${
                statusFilter === item.status ? 'ring-2 ring-[#1C1917]' : ''
              }`}
            >
              <span className="tabular-nums font-semibold">{item.count}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Top Action Buttons: Start New Month & Check Overdue */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setStartMonthPreview(previewNextBillingCycle())}
          className="flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-3 text-[14px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98]"
        >
          <FilePlus2 className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">Start New Month</span>
        </button>

        <button
          type="button"
          onClick={handleCheckOverdue}
          className="flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] px-3 text-[14px] font-semibold text-[#1C1917] shadow-xs transition-colors hover:bg-[#EBDDB8]/60 active:scale-[0.98]"
        >
          <CalendarClock className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span className="whitespace-nowrap">Check Overdue</span>
        </button>
      </div>

      {actionBanner && (
        <div className="flex items-start justify-between gap-2 rounded-2xl bg-[#EBDDB8]/75 px-4 py-3 text-left text-[13px] font-medium text-[#1C1917] shadow-xs">
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            aria-label="Dismiss message"
            className="flex h-12 min-h-[48px] w-12 min-w-[48px] -my-2 -mr-2 shrink-0 items-center justify-center text-[#57534E] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Chips */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
        {(
          [
            { label: 'All', value: 'ALL' },
            { label: 'Unpaid', value: BillingStatus.UNPAID },
            { label: 'Overdue', value: BillingStatus.OVERDUE },
            { label: 'Paid', value: BillingStatus.PAID },
          ] as const
        ).map((chip) => {
          const active = statusFilter === chip.value;
          return (
            <button
              key={chip.value}
              type="button"
              onClick={() => setStatusFilter(chip.value)}
              className={`h-12 min-h-[48px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] transition-colors ${
                active
                  ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
                  : 'bg-[#FFFFFF] font-normal text-[#57534E] shadow-xs'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Ledger List (Grid Cards or High-Density Table) — one month at a time */}
      <div className="space-y-4">
        {monthStatements.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] p-6 text-center shadow-xs">
            <p className="text-[16px] font-semibold text-[#1C1917]">No billing statements found</p>
            <p className="mt-1 text-[13px] text-[#57534E]">
              {activeTableMonth
                ? `Nothing to show for ${formatBillingMonthShort(activeTableMonth)} with the current status filter.`
                : 'Try adjusting the status filter above.'}
            </p>
          </div>
        ) : viewType === 'table' ? (
          <div className="overflow-x-auto rounded-2xl bg-white border border-[#1C1917]/[0.06]">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#1C1917]/10 text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Bed</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">OR#</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1917]/[0.06] text-[13px]">
                {pagedStatements.map((stmt) => {
                  const tenant = tenants.find((t) => t.id === stmt.tenant_id);
                  const isPaid = stmt.status === BillingStatus.PAID;
                  const isOverdue = stmt.status === BillingStatus.OVERDUE;
                  const paidOr = payments.find((p) => p.billing_statement_id === stmt.id)?.or_number;
                  return (
                    <tr key={stmt.id} className="hover:bg-[#F6F3EA]/50">
                      <td className="px-4 py-2.5 font-semibold text-[#1C1917]">
                        {tenant ? `${tenant.first_name} ${tenant.last_name}` : 'Boarder'}
                      </td>
                      <td className="px-4 py-2.5 text-[#1C1917]">{stmt.bed_code}</td>
                      <td className="px-4 py-2.5 tabular-nums text-[#57534E]">{formatShortDate(stmt.due_date)}</td>
                      <td className="px-4 py-2.5 tabular-nums text-right font-semibold text-[#1C1917]">{formatPeso(stmt.amount_due)}</td>
                      <td className="px-4 py-2.5 tabular-nums text-[#57534E]">{paidOr ?? '—'}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            isPaid
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : isOverdue
                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                              : 'bg-[#EBDDB8] text-[#1C1917]'
                          }`}
                        >
                          {stmt.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openStatement(stmt)}
                          className="text-[12px] font-semibold text-[#1D63DC] hover:underline"
                        >
                          {isPaid ? 'Receipt' : 'Record'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : viewType === 'cards' ? (
          <div
            key={safeRowPage}
            className={`relative space-y-3 ${
              swipeRowPages.direction === 'prev' ? 'anim-page-prev' : 'anim-page-next'
            }`}
            {...swipeRowPages.handlers}
          >
            <SidePagers
              onPrev={() => goRowPage(safeRowPage - 1)}
              onNext={() => goRowPage(safeRowPage + 1)}
              canPrev={safeRowPage > 1}
              canNext={safeRowPage < totalRowPages}
            />
            {pagedStatements.map((stmt) => {
              const tenant = tenants.find((t) => t.id === stmt.tenant_id);
              const isPaid = stmt.status === BillingStatus.PAID;
              const isOverdue = stmt.status === BillingStatus.OVERDUE;

              const pillStyles = isPaid
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : isOverdue
                ? 'bg-[#FEE2E2] text-[#DC2626]'
                : 'bg-[#EBDDB8] text-[#1C1917]';

              return (
                <button
                  key={stmt.id}
                  type="button"
                  onClick={() => openStatement(stmt)}
                  className="w-full rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs transition-transform active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                          {stmt.bed_code}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${pillStyles}`}>
                          {stmt.status}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[14px] font-semibold text-[#1C1917]">
                        {tenant ? `${tenant.first_name} ${tenant.last_name}` : 'Boarder'}
                      </p>
                      <p className="tabular-nums text-[12px] font-normal text-[#57534E]">
                        {formatBillingMonthShort(stmt.billing_month)} · Due {formatShortDate(stmt.due_date)}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                        {formatPeso(stmt.amount_due)}
                      </p>
                      <p className="mt-1 text-[12px] font-semibold text-[#1D63DC]">
                        {isPaid ? 'View Receipt' : 'Record Cash'}
                      </p>
                    </div>
                  </div>

                  {isOverdue && stmt.eviction_eligible_date && (
                    <div className="mt-3 border-t border-[#1C1917]/[0.06] pt-2 text-left text-[12px] font-normal text-[#DC2626]">
                      <span className="tabular-nums">
                        {stmt.overdue_warning_count}{' '}
                        {stmt.overdue_warning_count === 1 ? 'warning' : 'warnings'} · Final deadline{' '}
                        {formatFullShortDate(stmt.eviction_eligible_date)}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            key={safeRowPage}
            className={`relative ${
              swipeRowPages.direction === 'prev' ? 'anim-page-prev' : 'anim-page-next'
            }`}
            {...swipeRowPages.handlers}
          >
            <SidePagers
              onPrev={() => goRowPage(safeRowPage - 1)}
              onNext={() => goRowPage(safeRowPage + 1)}
              canPrev={safeRowPage > 1}
              canNext={safeRowPage < totalRowPages}
            />
            <div className="rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/[0.06] overflow-hidden">
            {/* One-line ledger rows for the selected month */}
            <div className="divide-y divide-[#1C1917]/[0.06]">
              {pagedStatements.map((stmt) => {
                const tenant = tenants.find((t) => t.id === stmt.tenant_id);
                const isPaid = stmt.status === BillingStatus.PAID;
                const isOverdue = stmt.status === BillingStatus.OVERDUE;
                const paidOr = payments.find((p) => p.billing_statement_id === stmt.id)?.or_number;

                return (
                  <button
                    key={stmt.id}
                    type="button"
                    onClick={() => openStatement(stmt)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-[#F6F3EA]/50"
                  >
                    <div className="min-w-0">
                      <span className="text-[13px] font-semibold text-[#1C1917]">
                        {tenant ? `${tenant.first_name} ${tenant.last_name}` : 'Boarder'}
                      </span>
                      <span className="ml-2 text-[12px] text-[#57534E]">Bed {stmt.bed_code}</span>
                      {isOverdue && (
                        <span className="ml-2 text-[11px] font-semibold uppercase tracking-wider text-[#DC2626]">
                          Overdue
                        </span>
                      )}
                      <p className="text-[11px] tabular-nums text-[#57534E]">
                        Due {formatShortDate(stmt.due_date)}
                        {isPaid && paidOr ? ` · OR ${paidOr}` : ''}
                        {!isPaid && !isOverdue ? ' · Unpaid' : ''}
                        {isOverdue && stmt.eviction_eligible_date
                          ? ` · Final ${formatFullShortDate(stmt.eviction_eligible_date)}`
                          : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-[13px] font-semibold text-[#1C1917]">
                        {formatPeso(stmt.amount_due)}
                      </p>
                      <p className="text-[11px] font-medium text-[#1D63DC]">
                        {isPaid ? 'Receipt' : 'Record'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            </div>
          </div>
        )}
      </div>

      <PageDots page={safeRowPage} totalPages={totalRowPages} onPageChange={goRowPage} />

      {/* Start New Month: preview + failsafe before generating */}
      <Modal
        isOpen={Boolean(startMonthPreview)}
        onClose={() => setStartMonthPreview(null)}
        panelClass="w-full max-w-[390px] rounded-t-3xl bg-[#FFFFFF] p-5 shadow-2xl sm:rounded-2xl"
      >
        {startMonthPreview && (
          <>
            {startMonthPreview.complete ? (
              <>
                <h3 className="text-[20px] font-semibold text-[#1C1917]">Already started</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#57534E]">
                  You've already generated bills for{' '}
                  <span className="font-semibold text-[#1C1917]">
                    {formatBillingMonthShort(startMonthPreview.billingMonth)}
                  </span>
                  . Every active boarder already has a statement for it — nothing was created.
                </p>
                <button
                  type="button"
                  onClick={() => setStartMonthPreview(null)}
                  className="mt-5 h-12 min-h-[48px] w-full rounded-xl bg-[#F6F3EA] text-[14px] font-semibold text-[#1C1917] transition-transform active:scale-[0.98]"
                >
                  Close
                </button>
              </>
            ) : (
              <>
                <p className="text-[13px] font-normal text-[#57534E]">Start New Month</p>
                <h3 className="text-[24px] font-semibold leading-tight text-[#1C1917]">
                  {startMonthPreview.billingMonth}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#57534E]">
                  This creates the rent due for every active boarder and notifies them. Bundled utilities are included.
                </p>
                <dl className="mt-4 divide-y divide-[#1C1917]/[0.06] rounded-xl bg-[#F6F3EA]/50 px-4 text-[13px]">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[#57534E]">Boarders to bill</dt>
                    <dd className="font-semibold tabular-nums text-[#1C1917]">{startMonthPreview.pendingCount}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[#57534E]">Total due</dt>
                    <dd className="font-semibold tabular-nums text-[#1C1917]">{formatPeso(startMonthPreview.totalAmount)}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-[#57534E]">Due date</dt>
                    <dd className="font-semibold tabular-nums text-[#1C1917]">{formatFullShortDate(startMonthPreview.dueDate)}</dd>
                  </div>
                </dl>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStartMonthPreview(null)}
                    className="h-12 min-h-[48px] rounded-xl bg-[#F6F3EA] text-[14px] font-semibold text-[#1C1917] transition-transform active:scale-[0.98]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateBills}
                    className="h-12 min-h-[48px] rounded-xl bg-[#1C1917] text-[14px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98]"
                  >
                    Start Month
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </Modal>

      {/* Record Cash Payment Modal (Bill OR Walk-In) */}
      <Modal
        isOpen={paymentModalOpen}
        onClose={() => {
          setPaymentModalOpen(false);
          setPaymentTarget(null);
        }}
      >
        <>
            <div className="flex items-start justify-between">
              <div>
                <p className="tabular-nums text-[13px] font-normal text-[#57534E]">
                  {paymentTarget
                    ? `Bed ${paymentTarget.bed_code} · ${paymentTarget.billing_month}`
                    : 'Desk Cash Entry'}
                </p>
                <h3 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
                  {paymentTarget ? 'Record Cash Payment' : 'Walk-In Payment'}
                </h3>
                {paymentTarget && (
                  <div className="mt-1 flex items-center gap-2">
                    <p className="text-[14px] text-[#57534E]">
                      {paymentTargetTenant
                        ? `${paymentTargetTenant.first_name} ${paymentTargetTenant.last_name}`
                        : 'Boarder'}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        paymentTarget.status === BillingStatus.OVERDUE
                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                          : 'bg-[#EBDDB8] text-[#1C1917]'
                      }`}
                    >
                      {paymentTarget.status === BillingStatus.OVERDUE ? 'Overdue' : 'Unpaid'}
                    </span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPaymentModalOpen(false);
                  setPaymentTarget(null);
                }}
                aria-label="Close payment modal"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {paymentTarget && (
              <div className="mt-4 rounded-xl bg-[#F6F3EA] p-4">
                <div className="flex items-center justify-between text-[14px]">
                  <span className="text-[#57534E]">Base Rent</span>
                  <span className="tabular-nums text-right font-semibold text-[#1C1917]">
                    {formatPeso(paymentTarget.base_rent)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[14px]">
                  <span className="text-[#57534E]">Bundled Utilities</span>
                  <span className="tabular-nums text-right font-semibold text-[#1C1917]">
                    {formatPeso(paymentTarget.bundled_utilities)}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#1C1917]/[0.06] pt-3">
                  <span className="text-[15px] font-semibold text-[#1C1917]">
                    Total Due
                  </span>
                  <span className="tabular-nums text-right text-[20px] font-semibold text-[#1C1917]">
                    {formatPeso(paymentTarget.amount_due)}
                  </span>
                </div>
              </div>
            )}

            {paymentError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-4 text-left text-[13px] font-medium text-[#991B1B]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{paymentError}</span>
              </div>
            )}

            <form onSubmit={handlePaymentSubmit} className="mt-4 space-y-4">
              {!paymentTarget && (
                <div>
                  <label
                    htmlFor="walkin-pay-tenant"
                    className="mb-2 block text-left text-[13px] font-medium text-[#1C1917]"
                  >
                    Boarder
                  </label>
                  {selectedWalkInEntry ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#1C1917]/15 bg-[#EFE9DA] p-4">
                      <div className="min-w-0 text-left">
                        <p className="truncate text-[16px] font-semibold text-[#1C1917]">
                          {selectedWalkInEntry.fullName}
                        </p>
                        <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#57534E]">
                          Bed {selectedWalkInEntry.bill.bed_code} ·{' '}
                          {selectedWalkInEntry.bill.billing_month}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span
                          className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                            selectedWalkInEntry.bill.status === BillingStatus.OVERDUE
                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                              : 'bg-[#EBDDB8] text-[#1C1917]'
                          }`}
                        >
                          {selectedWalkInEntry.bill.status === BillingStatus.OVERDUE
                            ? 'Overdue'
                            : 'Unpaid'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setWalkInBillId('');
                            setWalkInQuery('');
                            setWalkInAmount('');
                            setWalkInDropdownOpen(true);
                            setPaymentError(null);
                          }}
                          className="text-[12px] font-semibold text-[#1D63DC] hover:underline"
                        >
                          Change
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div ref={pickerRef} className="relative">
                      <div className="relative flex items-center">
                        <Search className="pointer-events-none absolute left-4 h-4 w-4 text-[#57534E]" />
                        <input
                          id="walkin-pay-tenant"
                          type="text"
                          autoComplete="off"
                          value={walkInQuery}
                          onFocus={() => setWalkInDropdownOpen(true)}
                          onClick={() => setWalkInDropdownOpen(true)}
                          onChange={(e) => {
                            setWalkInQuery(e.target.value);
                            setWalkInDropdownOpen(true);
                            setPaymentError(null);
                          }}
                          placeholder="Search boarder or bed"
                          aria-label="Search boarder or bed"
                          aria-expanded={walkInDropdownOpen}
                          className="h-12 w-full rounded-xl bg-[#EFE9DA] pl-11 pr-10 text-[14px] font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/75 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                        />
                        {walkInQuery ? (
                          <button
                            type="button"
                            onClick={() => {
                              setWalkInQuery('');
                              setWalkInDropdownOpen(true);
                              setPaymentError(null);
                            }}
                            aria-label="Clear search"
                            className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-full text-[#57534E] hover:text-[#1C1917]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        ) : (
                          <ChevronDown
                            className={`pointer-events-none absolute right-3.5 h-4 w-4 text-[#57534E] transition-transform ${
                              walkInDropdownOpen ? 'rotate-180' : ''
                            }`}
                          />
                        )}
                      </div>

                      {walkInDropdownOpen && (
                        <div
                          role="listbox"
                          aria-label="Unpaid and overdue bills"
                          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-[#1C1917]/15 bg-white shadow-lg"
                        >
                          {filteredWalkInBills.length === 0 ? (
                            <div className="px-4 py-4 text-center text-[13px] font-normal text-[#57534E]">
                              No unpaid boarders found
                            </div>
                          ) : (
                            filteredWalkInBills.map(({ bill, fullName }) => {
                              const isOverdue = bill.status === BillingStatus.OVERDUE;
                              return (
                                <button
                                  key={bill.id}
                                  type="button"
                                  role="option"
                                  aria-selected={false}
                                  onClick={() => {
                                    setWalkInBillId(bill.id);
                                    setWalkInAmount(String(bill.amount_due));
                                    setWalkInQuery('');
                                    setWalkInDropdownOpen(false);
                                    setPaymentError(null);
                                  }}
                                  className="flex w-full items-center justify-between gap-3 border-b border-[#1C1917]/[0.06] px-4 py-3 text-left last:border-b-0 hover:bg-[#F6F3EA] active:bg-[#EFE9DA]"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-[14px] font-semibold text-[#1C1917]">
                                      {fullName}
                                    </p>
                                    <p className="tabular-nums mt-0.5 text-[12px] font-normal text-[#57534E]">
                                      Bed {bill.bed_code} · {bill.billing_month}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2">
                                    <span className="tabular-nums text-[14px] font-semibold text-[#1C1917]">
                                      {formatPeso(bill.amount_due)}
                                    </span>
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                        isOverdue
                                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                                          : 'bg-[#EBDDB8] text-[#1C1917]'
                                      }`}
                                    >
                                      {isOverdue ? 'Overdue' : 'Unpaid'}
                                    </span>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="pay-amount"
                  className="mb-2 block text-left text-[13px] font-medium text-[#1C1917]"
                >
                  {paymentTarget ? 'Amount Paid' : 'Amount Paid (₱)'}
                </label>
                {paymentTarget ? (
                  <input
                    id="pay-amount"
                    type="text"
                    readOnly
                    value={formatPeso(paymentTarget.amount_due)}
                    className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-semibold text-[#1C1917] opacity-90 focus:outline-none"
                  />
                ) : (
                  <input
                    id="pay-amount"
                    type="number"
                    value={walkInAmount}
                    onChange={(e) => setWalkInAmount(e.target.value)}
                    className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-semibold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="pay-or-number"
                  className="mb-2 block text-left text-[13px] font-medium text-[#1C1917]"
                >
                  {paymentTarget ? 'OR Number' : 'Official Receipt Number'}
                </label>
                <input
                  id="pay-or-number"
                  type="text"
                  value={orNumber}
                  onChange={(e) => {
                    setOrNumber(e.target.value);
                    setPaymentError(null);
                  }}
                  placeholder="OR-2026-0155"
                  className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                />
              </div>

              <div>
                <label
                  htmlFor="pay-date"
                  className="mb-2 block text-left text-[13px] font-medium text-[#1C1917]"
                >
                  Payment Date
                </label>
                {paymentTarget ? (
                  <div className="relative flex h-12 min-h-[48px] w-full items-center rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] focus-within:ring-2 focus-within:ring-[#1C1917]">
                    <span className="tabular-nums">{formatFullShortDate(paymentDate)}</span>
                    <input
                      id="pay-date"
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>
                ) : (
                  <input
                    id="pay-date"
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="pay-remarks"
                  className="mb-2 block text-left text-[13px] font-medium text-[#1C1917]"
                >
                  {paymentTarget ? 'Notes (Optional)' : 'Remarks'}
                </label>
                <input
                  id="pay-remarks"
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={paymentTarget ? 'Add optional note' : 'Full cash payment received at desk'}
                  className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] placeholder:text-[#57534E]/60 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                />
              </div>

              {/* Mandatory Acknowledgement Checkbox (NO signature canvas on payments) */}
              <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl bg-[#F6F3EA] p-4 text-left">
                <input
                  type="checkbox"
                  checked={signatureVerified}
                  onChange={(e) => {
                    setSignatureVerified(e.target.checked);
                    setPaymentError(null);
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#1C1917]"
                />
                <span className="text-[14px] font-medium leading-snug text-[#1C1917]">
                  Cash received and OR issued to tenant
                </span>
              </label>

              <button
                type="submit"
                className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-full bg-[#1C1917] px-5 text-[15px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98]"
              >
                Confirm Cash Payment
              </button>
            </form>
        </>
      </Modal>

      {/* Printable / Downloadable Digital Receipt Modal (No staff names) */}
      <Modal
        isOpen={Boolean(receiptData)}
        onClose={() => setReceiptData(null)}
        panelClass="w-full max-w-[390px] rounded-t-3xl bg-[#FFFFFF] p-6 shadow-2xl sm:rounded-2xl"
      >
        {receiptData && (
          <>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
                  <Receipt className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <p className="text-[12px] font-normal text-[#57534E]">
                    Evelyn&apos;s Lady&apos;s Dormitory
                  </p>
                  <h3 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                    Digital Receipt
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptData(null)}
                aria-label="Close digital receipt"
                className="flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-[#F6F3EA] p-4">
              <div className="flex items-center justify-between border-b border-dashed border-[#1C1917]/15 pb-3">
                <span className="text-[12px] font-medium text-[#57534E]">OR Number</span>
                <span className="tabular-nums text-[16px] font-semibold text-[#1C1917]">
                  {receiptData.payment.or_number}
                </span>
              </div>

              <dl className="mt-3 space-y-2 text-[14px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#57534E]">Payment Date</dt>
                  <dd className="tabular-nums font-medium text-[#1C1917]">
                    {formatFullShortDate(receiptData.payment.payment_date)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#57534E]">Tenant</dt>
                  <dd className="text-right font-semibold text-[#1C1917]">
                    {receiptData.tenant
                      ? `${receiptData.tenant.first_name} ${receiptData.tenant.last_name}`
                      : receiptData.payment.tenant_name ?? 'Boarder'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#57534E]">Bed</dt>
                  <dd className="tabular-nums font-semibold text-[#1C1917]">
                    {receiptData.payment.bed_code}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#57534E]">Billing Period</dt>
                  <dd className="font-medium text-[#1C1917]">
                    {receiptData.statement?.billing_month ?? 'Walk-In Payment'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-dashed border-[#1C1917]/15 pt-3">
                  <dt className="font-semibold text-[#1C1917]">Amount Paid (Cash)</dt>
                  <dd className="tabular-nums text-right text-[17px] font-semibold text-[#15803D]">
                    {formatPeso(receiptData.payment.amount_paid)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#57534E]">Remaining Balance</dt>
                  <dd className="tabular-nums text-right font-semibold text-[#1C1917]">
                    ₱0
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-4 flex items-center rounded-xl bg-[#DCFCE7] px-4 py-3 text-[13px] font-semibold text-[#15803D]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Cash Payment Verified
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#EFE9DA] px-4 text-[14px] font-semibold text-[#1C1917]"
              >
                <Printer className="h-4 w-4" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-[#FFFFFF]"
              >
                <Download className="h-4 w-4" />
                <span>Download</span>
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};
