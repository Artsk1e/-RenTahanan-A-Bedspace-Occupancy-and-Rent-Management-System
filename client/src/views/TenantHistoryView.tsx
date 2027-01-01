import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  ChevronRight,
  CreditCard,
  Printer,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { Modal } from '../components/Modal';
import { CURRENT_DEMO_DATE, useApp } from '../context/AppContext';
import {
  BillingStatement,
  BillingStatus,
  Payment,
  TenantStatus,
  UserRole,
} from '../types/dorm';

const FORCED_REASONS = [
  'Overdue 3+ Months (Eviction)',
  'Left Without Notice',
  'Owner Approved',
] as const;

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

function parseBillingMonthLabel(
  label: string
): { year: number; monthIndex: number } | null {
  const parts = label.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const monthIndex = MONTH_NAMES.findIndex(
    (m) => m.toLowerCase() === parts[0].toLowerCase()
  );
  const year = Number(parts[1]);
  if (monthIndex < 0 || !Number.isInteger(year)) return null;
  return { year, monthIndex };
}

function getUpcomingAdvanceMonths(
  statements: BillingStatement[],
  monthsCount: number
): string[] {
  const existingMonths = new Set(statements.map((b) => b.billing_month));
  let latest: { year: number; monthIndex: number } | null = null;

  for (const stmt of statements) {
    const parsed = parseBillingMonthLabel(stmt.billing_month);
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

  const upcoming: string[] = [];
  let cursorYear = latest.year;
  let cursorMonthIndex = latest.monthIndex;

  while (upcoming.length < monthsCount) {
    cursorMonthIndex += 1;
    if (cursorMonthIndex >= 12) {
      cursorMonthIndex = 0;
      cursorYear += 1;
    }
    const label = `${MONTH_NAMES[cursorMonthIndex]} ${cursorYear}`;
    if (existingMonths.has(label)) continue;
    existingMonths.add(label);
    upcoming.push(label);
  }

  return upcoming;
}

type LedgerEntry =
  | {
      kind: 'STATEMENT';
      id: string;
      sortTime: number;
      bill: BillingStatement;
      matchedPayment: Payment | null;
    }
  | {
      kind: 'UNMATCHED_PAYMENT';
      id: string;
      sortTime: number;
      payment: Payment;
    };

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

export const TenantHistoryView: React.FC = () => {
  const {
    selectedTenantForHistory,
    setSelectedTenantForHistory,
    tenants,
    contracts,
    billingStatements,
    payments,
    beds,
    getTenantUnpaidTotal,
    processNormalMoveOut,
    processForcedMoveOut,
    recordCashPayment,
    recordAdvanceRentPayment,
    nextSuggestedOrNumber,
    currentUser,
  } = useApp();

  // Move-out modal state — independent confirmation flags
  const [moveOutOpen, setMoveOutOpen] = useState(false);
  const [normalConfirmArmed, setNormalConfirmArmed] = useState(false);
  const [forcedConfirmArmed, setForcedConfirmArmed] = useState(false);
  const [forcedReason, setForcedReason] = useState<string>(FORCED_REASONS[0]);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Record Cash Payment modal state
  const [paymentBillTarget, setPaymentBillTarget] = useState<BillingStatement | null>(null);
  const [orNumber, setOrNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(CURRENT_DEMO_DATE);
  const [paymentRemarks, setPaymentRemarks] = useState('');
  const [signatureVerified, setSignatureVerified] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Official Digital Receipt modal state
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [receiptCoveredMonths, setReceiptCoveredMonths] = useState<string[] | null>(
    null
  );

  // Pay in Advance modal state
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [advanceMonthsCount, setAdvanceMonthsCount] = useState<number>(1);
  const [advancePaymentDate, setAdvancePaymentDate] = useState(CURRENT_DEMO_DATE);
  const [advanceOrNumber, setAdvanceOrNumber] = useState('');
  const [advanceRemarks, setAdvanceRemarks] = useState('');
  const [advanceSignatureVerified, setAdvanceSignatureVerified] = useState(false);
  const [advanceError, setAdvanceError] = useState<string | null>(null);

  const tenant = useMemo(() => {
    if (!selectedTenantForHistory) return null;
    return (
      tenants.find((t) => t.id === selectedTenantForHistory.id) ??
      selectedTenantForHistory
    );
  }, [selectedTenantForHistory, tenants]);

  const tenantStatements = useMemo(() => {
    if (!tenant) return [];
    return billingStatements
      .filter((b) => b.tenant_id === tenant.id)
      .slice()
      .sort((a, b) => Date.parse(b.due_date) - Date.parse(a.due_date));
  }, [billingStatements, tenant]);

  const tenantPayments = useMemo(() => {
    if (!tenant) return [];
    return payments
      .filter((p) => p.tenant_id === tenant.id)
      .slice()
      .sort((a, b) => {
        const dateDiff = Date.parse(b.payment_date) - Date.parse(a.payment_date);
        if (dateDiff !== 0) return dateDiff;
        return Date.parse(b.paid_at) - Date.parse(a.paid_at);
      });
  }, [payments, tenant]);

  const unifiedLedger = useMemo<LedgerEntry[]>(() => {
    const paymentByStatementId = new Map<string, Payment>();
    tenantPayments.forEach((p) => {
      if (p.billing_statement_id && !paymentByStatementId.has(p.billing_statement_id)) {
        paymentByStatementId.set(p.billing_statement_id, p);
      }
    });

    const matchedPaymentIds = new Set<string>();
    const entries: LedgerEntry[] = [];

    tenantStatements.forEach((bill) => {
      let matched = paymentByStatementId.get(bill.id) ?? null;
      if (!matched && bill.status === BillingStatus.PAID) {
        matched =
          tenantPayments.find((p) => p.remarks.includes(bill.billing_month)) ?? null;
      }
      if (matched) {
        matchedPaymentIds.add(matched.id);
      }
      entries.push({
        kind: 'STATEMENT',
        id: `stmt-${bill.id}`,
        sortTime: Date.parse(bill.due_date) || 0,
        bill,
        matchedPayment: matched,
      });
    });

    tenantPayments.forEach((payment) => {
      if (!matchedPaymentIds.has(payment.id)) {
        entries.push({
          kind: 'UNMATCHED_PAYMENT',
          id: `pay-${payment.id}`,
          sortTime: Date.parse(payment.payment_date) || Date.parse(payment.paid_at) || 0,
          payment,
        });
      }
    });

    return entries.sort((a, b) => b.sortTime - a.sortTime);
  }, [tenantStatements, tenantPayments]);

  const safeAdvanceMonths = Math.max(1, Math.min(6, Math.floor(advanceMonthsCount || 1)));
  const upcomingAdvanceMonths = useMemo(
    () => getUpcomingAdvanceMonths(tenantStatements, safeAdvanceMonths),
    [tenantStatements, safeAdvanceMonths]
  );

  if (!tenant) {
    return null;
  }

  const activeContract = contracts.find(
    (c) => c.tenant_id === tenant.id && c.status === 'ACTIVE'
  );

  const isOwner = currentUser?.role === UserRole.OWNER;
  const bedCode = tenant.bed_id
    ? beds.find((b) => b.id === tenant.bed_id)?.bed_code ?? '—'
    : '—';
  const unpaidTotal = getTenantUnpaidTotal(tenant.id);
  const depositPaid = activeContract?.deposit_paid ?? 0;
  const netDelta = depositPaid - unpaidTotal;
  const caretakerLockedByUnpaid = !isOwner && unpaidTotal > 0;
  const normalMoveOutDisabled = unpaidTotal > 0;

  const isPending =
    (tenant.status === TenantStatus.ACTIVE ||
      tenant.status === TenantStatus.UNASSIGNED) &&
    !tenant.bed_id;

  const statusMeta =
    tenant.status === TenantStatus.FLAGGED_DEBT
      ? { label: 'Flagged Debt', cls: 'bg-[#FEE2E2] text-[#DC2626]' }
      : isPending
      ? { label: 'Pending', cls: 'bg-[#FEF3C7] text-[#92400E]' }
      : tenant.status === TenantStatus.MOVED_OUT
      ? { label: 'Moved Out', cls: 'bg-[#EFE9DA] text-[#57534E]' }
      : { label: 'Active', cls: 'bg-[#DCFCE7] text-[#15803D]' };

  const openMoveOutModal = () => {
    setForcedReason(
      tenant.eviction_eligible_date ? FORCED_REASONS[0] : FORCED_REASONS[2]
    );
    setCheckoutError(null);
    setNormalConfirmArmed(false);
    setForcedConfirmArmed(false);
    setMoveOutOpen(true);
  };

  const closeMoveOutModal = () => {
    setMoveOutOpen(false);
    setNormalConfirmArmed(false);
    setForcedConfirmArmed(false);
  };

  const handleNormalMoveOut = () => {
    if (normalMoveOutDisabled) return;
    setForcedConfirmArmed(false);
    if (!normalConfirmArmed) {
      setNormalConfirmArmed(true);
      return;
    }
    setNormalConfirmArmed(false);
    setCheckoutError(null);
    const res = processNormalMoveOut(tenant.id);
    if (!res.ok) {
      setCheckoutError(
        res.error ?? 'Pay-before-leave rule: settle unpaid bills first'
      );
      return;
    }
    setActionBanner(
      `${tenant.first_name} ${tenant.last_name} moved out cleanly. Deposit refund: ${formatPeso(res.refundAmount ?? 0)}.`
    );
    closeMoveOutModal();
  };

  const handleForcedMoveOut = () => {
    if (!isOwner) return;
    setNormalConfirmArmed(false);
    if (!forcedConfirmArmed) {
      setForcedConfirmArmed(true);
      return;
    }
    setForcedConfirmArmed(false);
    setCheckoutError(null);
    const res = processForcedMoveOut(tenant.id, forcedReason);
    if (!res.ok) {
      setCheckoutError(res.error ?? 'Unable to complete forced move-out.');
      return;
    }
    setActionBanner(
      (res.remainingDebt ?? 0) > 0
        ? `Forced move-out (${forcedReason}): ${tenant.first_name} ${tenant.last_name} flagged with ${formatPeso(res.remainingDebt ?? 0)} remaining exit debt.`
        : `Forced move-out (${forcedReason}): deposit covered unpaid bills; net refund ${formatPeso(res.refundAmount ?? 0)}.`
    );
    closeMoveOutModal();
  };

  const openPaymentModal = (bill: BillingStatement) => {
    setPaymentBillTarget(bill);
    setOrNumber(nextSuggestedOrNumber);
    setPaymentDate(CURRENT_DEMO_DATE);
    setPaymentRemarks(`Cash rent for ${bill.billing_month}`);
    setSignatureVerified(false);
    setPaymentError(null);
  };

  const closePaymentModal = () => {
    setPaymentBillTarget(null);
    setPaymentError(null);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentBillTarget) return;
    setPaymentError(null);

    const res = recordCashPayment({
      billing_statement_id: paymentBillTarget.id,
      tenant_id: tenant.id,
      bed_code: paymentBillTarget.bed_code,
      amount_paid: paymentBillTarget.amount_due,
      or_number: orNumber,
      payment_date: paymentDate,
      remarks: paymentRemarks,
      signature_verified: signatureVerified,
    });

    if (!res.ok) {
      setPaymentError(res.error ?? 'Could not record cash payment.');
      return;
    }

    setActionBanner(
      `Recorded ${formatPeso(paymentBillTarget.amount_due)} cash payment (${res.payment?.or_number ?? orNumber.trim()}) for ${paymentBillTarget.billing_month}.`
    );
    closePaymentModal();
    if (res.payment) {
      setReceiptCoveredMonths([paymentBillTarget.billing_month]);
      setReceiptPayment(res.payment);
    }
  };

  const openAdvanceModal = () => {
    setAdvanceMonthsCount(1);
    setAdvanceOrNumber(nextSuggestedOrNumber);
    setAdvanceRemarks('');
    setAdvanceSignatureVerified(false);
    setAdvanceError(null);
    setAdvanceModalOpen(true);
  };

  const closeAdvanceModal = () => {
    setAdvanceModalOpen(false);
    setAdvanceError(null);
  };

  const handleRecordAdvancePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContract) return;
    setAdvanceError(null);

    if (!advanceSignatureVerified) {
      setAdvanceError(
        'Please confirm that the tenant acknowledged the advance cash payment and Official Receipt.'
      );
      return;
    }

    const res = recordAdvanceRentPayment({
      tenant_id: tenant.id,
      months_count: safeAdvanceMonths,
      or_number: advanceOrNumber,
      payment_date: advancePaymentDate,
      signature_verified: advanceSignatureVerified,
      remarks: advanceRemarks.trim() || undefined,
    });

    if (!res.ok) {
      setAdvanceError(res.error ?? 'Could not record advance rent payment.');
      return;
    }

    const covered = res.coveredMonths ?? upcomingAdvanceMonths;
    const totalAdvance = activeContract.monthly_rate * safeAdvanceMonths;
    setActionBanner(
      `Recorded ${formatPeso(totalAdvance)} advance rent (${res.payment?.or_number ?? advanceOrNumber.trim()}) covering ${covered.join(', ')}.`
    );
    closeAdvanceModal();
    if (res.payment) {
      setReceiptCoveredMonths(covered);
      setReceiptPayment(res.payment);
    }
  };

  const openReceiptForPayment = (payment: Payment, coveredMonths?: string[] | null) => {
    setReceiptCoveredMonths(coveredMonths ?? null);
    setReceiptPayment(payment);
  };

  const closeReceiptModal = () => {
    setReceiptPayment(null);
    setReceiptCoveredMonths(null);
  };

  const handlePrintReceipt = () => {
    try {
      window.print();
    } catch {
      // Ignore if print dialog is blocked in embedded frames
    }
  };

  const handleBack = () => {
    setSelectedTenantForHistory(null);
  };

  return (
    <>
      <div
        className={`space-y-4 pb-28 @4xl:pb-6 ${
          receiptPayment ? 'print:hidden' : ''
        }`}
      >
        {/* Header with Back Button */}
        <div className="mt-5 grid min-w-0 grid-cols-[auto_1fr_auto] items-center gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] active:bg-[#EFE9DA]"
            aria-label="Back to Users"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="min-w-0 truncate text-center font-display text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            {tenant.first_name} {tenant.last_name}
          </h1>
          <div className="min-w-[44px]" />
        </div>

        {/* Compact Tenant Info Bar */}
        <section className="rounded-2xl bg-[#FFFFFF] p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-[14px] font-semibold text-[#1C1917]">
                {tenant.bed_id ? `Bed ${bedCode}` : 'Unassigned'}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.cls}`}
              >
                {statusMeta.label}
              </span>
            </div>
            <span
              className={`tabular-nums text-[13px] font-semibold ${
                unpaidTotal > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
              }`}
            >
              {unpaidTotal > 0 ? `${formatPeso(unpaidTotal)} unpaid` : 'Cleared'}
            </span>
          </div>

          <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-[#1C1917]/[0.06] pt-3 text-left sm:grid-cols-2">
            <div>
              <dt className="text-[11.5px] font-medium text-[#57534E]">Contact</dt>
              <dd className="tabular-nums mt-0.5 text-[13px] font-semibold text-[#1C1917]">
                {tenant.contact_number || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-medium text-[#57534E]">
                Emergency Contact
              </dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-[#1C1917]">
                {tenant.emergency_contact || '—'}
              </dd>
            </div>
          </dl>
        </section>

        {actionBanner && (
          <div className="flex items-start justify-between gap-2 rounded-2xl bg-[#DCFCE7] px-4 py-3 text-left text-[13px] font-medium text-[#15803D] shadow-xs anim-slide-down">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              aria-label="Dismiss notification"
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] -my-2 -mr-2 shrink-0 items-center justify-center text-[#15803D]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Security Deposit Card */}
        <section className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
              Security Deposit
            </h2>
            <ShieldCheck className="h-4 w-4 text-[#15803D]" />
          </div>
          <div className="mt-4 space-y-2.5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[13px] font-normal text-[#57534E]">
                Security Deposit
              </span>
              <span className="tabular-nums text-right text-[14px] font-semibold text-[#15803D]">
                {formatPeso(activeContract?.deposit_paid ?? 0)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[13px] font-normal text-[#57534E]">
                Advance Rent
              </span>
              <span className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatPeso(activeContract?.advance_rent_paid ?? 0)}
              </span>
            </div>
            <p className="border-t border-[#1C1917]/[0.06] pt-2.5 text-left text-[13px] font-normal text-[#57534E]">
              Refundable upon move-out clearance
            </p>
          </div>
        </section>

        {/* Unified Monthly Ledger */}
        <section className="space-y-3">
          <div className="space-y-3">
            <div className="text-left">
              <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                Monthly Ledger
              </h2>
              <p className="text-[12px] text-[#57534E]">
                {unpaidTotal > 0
                  ? 'Tap an unpaid or overdue month to record cash · Settle current balance before paying in advance'
                  : 'All current bills cleared · Tap a paid month for receipt or record advance rent below'}
              </p>
            </div>
            {tenant.status === TenantStatus.ACTIVE &&
              Boolean(activeContract) &&
              unpaidTotal === 0 && (
                <button
                  type="button"
                  onClick={openAdvanceModal}
                  className="flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-white shadow-xs transition-colors hover:bg-[#292524] active:scale-[0.99]"
                >
                  <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Record Advance Rent</span>
                </button>
              )}
          </div>

          {unifiedLedger.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
              <Receipt className="h-5 w-5 text-[#57534E]" />
              <p className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                No Ledger Entries Yet
              </p>
              <p className="mt-1 text-[13px] font-normal text-[#57534E]">
                Monthly billing statements and Official Receipts will appear here once
                billing cycles begin.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {unifiedLedger.map((entry) => {
                if (entry.kind === 'UNMATCHED_PAYMENT') {
                  const pay = entry.payment;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => openReceiptForPayment(pay)}
                      className="block w-full rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs ring-1 ring-[#1C1917]/[0.05] transition-colors hover:bg-[#EFE9DA]/40 active:scale-[0.99]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="tabular-nums text-[15px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                              {pay.or_number}
                            </p>
                            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                              Paid
                            </span>
                          </div>
                          <p className="tabular-nums mt-0.5 text-[12.5px] font-normal text-[#57534E]">
                            Paid {formatDisplayDate(pay.payment_date)} · {pay.payment_method}
                          </p>
                          {pay.remarks && (
                            <p className="mt-1 truncate text-[12px] text-[#57534E]">
                              {pay.remarks}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="tabular-nums text-right text-[17px] font-semibold text-[#15803D]">
                            {formatPeso(pay.amount_paid)}
                          </span>
                          <ChevronRight className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
                        </div>
                      </div>
                    </button>
                  );
                }

                const { bill, matchedPayment } = entry;
                const isPaid = bill.status === BillingStatus.PAID;
                const isOverdue = bill.status === BillingStatus.OVERDUE;

                if (isPaid) {
                  const fallbackReceipt: Payment = matchedPayment ?? {
                    id: `receipt-${bill.id}`,
                    billing_statement_id: bill.id,
                    tenant_id: tenant.id,
                    tenant_name: `${tenant.first_name} ${tenant.last_name}`,
                    bed_code: bill.bed_code,
                    or_number: `OR-${bill.id.slice(-6).toUpperCase()}`,
                    amount_paid: bill.amount_paid || bill.amount_due,
                    payment_method: 'Cash',
                    payment_date: bill.due_date,
                    remarks: `Cash rent for ${bill.billing_month}`,
                    signature_verified: true,
                    paid_at: bill.due_date,
                    logged_by_user_id: currentUser?.id ?? 'usr-owner-1',
                    recorded_by_role: currentUser?.role ?? UserRole.OWNER,
                  };

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() =>
                        openReceiptForPayment(fallbackReceipt, [bill.billing_month])
                      }
                      className="block w-full rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs ring-1 ring-[#1C1917]/[0.05] transition-colors hover:bg-[#EFE9DA]/40 active:scale-[0.99]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                              {bill.billing_month}
                            </p>
                            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                              PAID
                            </span>
                          </div>
                          <p className="tabular-nums mt-1 text-[12.5px] font-normal text-[#57534E]">
                            {matchedPayment ? (
                              <>
                                <span className="font-semibold text-[#1C1917]">
                                  {matchedPayment.or_number}
                                </span>
                                {' · Paid '}
                                {formatDisplayDate(matchedPayment.payment_date)}
                              </>
                            ) : (
                              <>
                                Bed {bill.bed_code} · Settled{' '}
                                {formatDisplayDate(bill.due_date)}
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <div className="text-right">
                            <p className="tabular-nums text-[17px] font-semibold text-[#15803D]">
                              {formatPeso(
                                bill.amount_paid > 0
                                  ? bill.amount_paid
                                  : matchedPayment?.amount_paid ?? bill.amount_due
                              )}
                            </p>
                            <p className="text-[11px] font-medium text-[#57534E]">
                              View Receipt
                            </p>
                          </div>
                          <ChevronRight className="h-4 w-4 text-[#57534E]" aria-hidden="true" />
                        </div>
                      </div>

                      {matchedPayment?.signature_verified && (
                        <div className="mt-3 flex items-center gap-1.5 border-t border-[#1C1917]/[0.06] pt-2.5 text-[12px] font-semibold text-[#15803D]">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Verified Cash Receipt</span>
                        </div>
                      )}
                    </button>
                  );
                }

                const badgeStyle = isOverdue
                  ? 'bg-[#FEE2E2] text-[#DC2626]'
                  : 'bg-[#EBDDB8] text-[#1C1917]';

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => openPaymentModal(bill)}
                    className="block w-full rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs ring-1 ring-[#1C1917]/[0.06] transition-colors hover:bg-[#EFE9DA]/40 active:scale-[0.99]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-left">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                            {bill.billing_month}
                          </p>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyle}`}
                          >
                            {isOverdue ? 'OVERDUE' : 'UNPAID'}
                          </span>
                        </div>
                        <p className="tabular-nums mt-0.5 text-[12.5px] font-normal text-[#57534E]">
                          Bed {bill.bed_code} · Due {formatDisplayDate(bill.due_date)}
                        </p>
                      </div>
                      <span className="font-display tabular-nums text-right text-[20px] font-semibold text-[#1C1917]">
                        {formatPeso(bill.amount_due)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[#1C1917]/[0.06] pt-2.5 text-[12.5px] text-[#57534E]">
                      <span className="tabular-nums">
                        Rent {formatPeso(bill.base_rent)}
                        {bill.bundled_utilities > 0
                          ? ` + Utilities ${formatPeso(bill.bundled_utilities)}`
                          : ''}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#C59B27]">
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Record Cash</span>
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Move-Out — active assigned boarders only */}
        {tenant.status === TenantStatus.ACTIVE && Boolean(tenant.bed_id) && (
          <section className="space-y-2">
            <button
              type="button"
              onClick={openMoveOutModal}
              className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1C1917] px-5 text-[15px] font-semibold text-white transition-transform active:scale-[0.98]"
            >
              Move Out {tenant.first_name}
            </button>
            {unpaidTotal > 0 && (
              <p className="text-center text-[12px] font-normal text-[#DC2626]">
                Pay-before-leave rule: settle {formatPeso(unpaidTotal)} in unpaid
                bills before normal move-out.
              </p>
            )}
          </section>
        )}

        {/* Move-Out Clearance Modal */}
        <Modal isOpen={moveOutOpen} onClose={closeMoveOutModal}>
          <div className="flex items-start justify-between">
            <div>
              <p className="tabular-nums text-[12px] font-normal text-[#57534E]">
                Bed {bedCode}
              </p>
              <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                Move-Out
              </h3>
              <p className="text-[14px] text-[#57534E]">
                {tenant.first_name} {tenant.last_name}
              </p>
            </div>
            <button
              type="button"
              onClick={closeMoveOutModal}
              aria-label="Close clearance modal"
              className="flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Deposit Reconciliation Card */}
          <div className="mt-4 space-y-2 rounded-xl bg-[#F6F3EA] p-4">
            <div className="flex items-center justify-between text-[14px]">
              <span className="text-[#57534E]">Unpaid Balance</span>
              <span
                className={`tabular-nums text-right font-semibold ${
                  unpaidTotal > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
                }`}
              >
                {formatPeso(unpaidTotal)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[14px]">
              <span className="text-[#57534E]">Security Deposit</span>
              <span className="tabular-nums text-right font-semibold text-[#1C1917]">
                {formatPeso(depositPaid)}
              </span>
            </div>

            {tenant.eviction_eligible_date && (
              <div className="text-left text-[12px] font-medium text-[#DC2626]">
                Final Deadline:{' '}
                <span className="tabular-nums font-semibold">
                  {formatDisplayDate(tenant.eviction_eligible_date)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[#1C1917]/[0.06] pt-3">
              <span className="text-[15px] font-semibold text-[#1C1917]">
                {netDelta >= 0 ? 'Deposit Refund' : 'Remaining Debt'}
              </span>
              <span
                className={`font-display tabular-nums text-right text-[20px] font-semibold ${
                  netDelta >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                }`}
              >
                {formatPeso(Math.abs(netDelta))}
              </span>
            </div>
          </div>

          {checkoutError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-4 text-left text-[13px] font-medium text-[#991B1B]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <span>{checkoutError}</span>
            </div>
          )}

          <div className="mt-4 space-y-4">
            <div>
              <button
                type="button"
                onClick={handleNormalMoveOut}
                disabled={normalMoveOutDisabled}
                className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1C1917] px-5 text-[15px] font-semibold text-white transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 data-[armed=true]:bg-[#B45309]"
                data-armed={normalConfirmArmed}
              >
                {normalConfirmArmed
                  ? `Yes, Move Out ${tenant.first_name}`
                  : 'Confirm Move-Out'}
              </button>
              {!normalMoveOutDisabled && normalConfirmArmed && (
                <p className="mt-2 text-center text-[12px] font-medium text-[#B45309]">
                  Final check — tapping again moves {tenant.first_name} out and
                  vacates the bed. This cannot be undone.
                </p>
              )}
              {caretakerLockedByUnpaid && (
                <p className="mt-2 text-center text-[12px] font-normal text-[#DC2626]">
                  Settle unpaid bills first before normal move-out
                </p>
              )}
              {isOwner && unpaidTotal > 0 && (
                <p className="mt-2 text-center text-[12px] font-normal text-[#57534E]">
                  Settle unpaid bills first before normal move-out, or use Forced
                  Move-Out below.
                </p>
              )}
            </div>

            {/* Forced Move-Out Override — OWNER ONLY */}
            {isOwner && (
              <div className="space-y-2 rounded-xl bg-[#FEE2E2]/70 p-4">
                <label
                  htmlFor="forced-reason-select"
                  className="block text-left text-[12px] font-semibold text-[#991B1B]"
                >
                  Force Move-Out Reason
                </label>
                <select
                  id="forced-reason-select"
                  value={forcedReason}
                  onChange={(e) => setForcedReason(e.target.value)}
                  className="h-12 min-h-[48px] w-full rounded-xl bg-[#FFFFFF] px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                >
                  {FORCED_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleForcedMoveOut}
                  className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#DC2626] px-5 text-[14px] font-semibold text-white transition-transform active:scale-[0.98] data-[armed=true]:bg-[#991B1B]"
                  data-armed={forcedConfirmArmed}
                >
                  {forcedConfirmArmed
                    ? `Yes, Force Move Out ${tenant.first_name}`
                    : 'Confirm Forced Move-Out'}
                </button>
                {forcedConfirmArmed && (
                  <p className="text-center text-[12px] font-medium text-[#991B1B]">
                    Final check — tapping again terminates the contract and applies
                    the deposit to unpaid bills. This cannot be undone.
                  </p>
                )}
              </div>
            )}
          </div>
        </Modal>

        {/* Record Cash Payment Modal */}
        <Modal isOpen={Boolean(paymentBillTarget)} onClose={closePaymentModal}>
          {paymentBillTarget && (
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="text-left">
                  <p className="tabular-nums text-[12px] font-normal text-[#57534E]">
                    Bed {paymentBillTarget.bed_code} ·{' '}
                    {paymentBillTarget.billing_month}
                  </p>
                  <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                    Record Cash Payment
                  </h3>
                  <p className="text-[14px] text-[#57534E]">
                    {tenant.first_name} {tenant.last_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closePaymentModal}
                  aria-label="Close payment modal"
                  className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="rounded-xl bg-[#F6F3EA] p-4">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[13px] text-[#57534E]">
                    Exact Amount Due
                  </span>
                  <span className="font-display tabular-nums text-[22px] font-semibold text-[#1C1917]">
                    {formatPeso(paymentBillTarget.amount_due)}
                  </span>
                </div>
                <p className="mt-1 text-left text-[12px] text-[#57534E]">
                  Full cash settlement required (no partial payments)
                </p>
              </div>

              {paymentError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <span>{paymentError}</span>
                </div>
              )}

              <div className="space-y-3 text-left">
                <div>
                  <label
                    htmlFor="th-or-number"
                    className="mb-1 block text-[13px] font-semibold text-[#57534E]"
                  >
                    Official Receipt (OR) Number
                  </label>
                  <input
                    id="th-or-number"
                    type="text"
                    required
                    value={orNumber}
                    onChange={(e) => setOrNumber(e.target.value)}
                    placeholder={nextSuggestedOrNumber}
                    className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="th-payment-date"
                    className="mb-1 block text-[13px] font-semibold text-[#57534E]"
                  >
                    Payment Date
                  </label>
                  <input
                    id="th-payment-date"
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="th-payment-remarks"
                    className="mb-1 block text-[13px] font-semibold text-[#57534E]"
                  >
                    Remarks
                  </label>
                  <input
                    id="th-payment-remarks"
                    type="text"
                    value={paymentRemarks}
                    onChange={(e) => setPaymentRemarks(e.target.value)}
                    placeholder="Optional note"
                    className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                  />
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl bg-[#F6F3EA] p-3">
                  <input
                    type="checkbox"
                    checked={signatureVerified}
                    onChange={(e) => setSignatureVerified(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#1C1917]"
                  />
                  <span className="text-[13px] leading-snug text-[#1C1917]">
                    Boarder confirmed cash payment and Official Receipt issuance
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closePaymentModal}
                  className="flex h-12 min-h-[48px] items-center justify-center rounded-xl border border-[#1C1917]/15 bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1C1917]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex h-12 min-h-[48px] items-center justify-center rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
                >
                  Save Payment
                </button>
              </div>
            </form>
          )}
        </Modal>

        {/* Pay in Advance Modal */}
        <Modal isOpen={advanceModalOpen} onClose={closeAdvanceModal}>
          {activeContract && (
            <form onSubmit={handleRecordAdvancePayment} className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="text-left">
                  <p className="tabular-nums text-[12px] font-normal text-[#57534E]">
                    Bed {bedCode} · {formatPeso(activeContract.monthly_rate)}/mo
                  </p>
                  <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                    Pay in Advance
                  </h3>
                  <p className="text-[14px] text-[#57534E]">
                    {tenant.first_name} {tenant.last_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeAdvanceModal}
                  aria-label="Close pay in advance modal"
                  className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-2 text-left">
                <p className="text-[13px] font-semibold text-[#57534E]">
                  Months to Cover
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3, 4, 5, 6] as const).map((count) => {
                    const selected = safeAdvanceMonths === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          setAdvanceMonthsCount(count);
                          setAdvanceError(null);
                        }}
                        className={`h-10 min-h-[40px] rounded-xl text-[13px] transition-colors ${
                          selected
                            ? 'bg-[#EBDDB8] font-semibold text-[#1C1917] ring-1 ring-[#1C1917]/20'
                            : 'bg-[#F6F3EA] font-medium text-[#57534E] hover:bg-[#EFE9DA] hover:text-[#1C1917]'
                        }`}
                      >
                        {count} {count === 1 ? 'mo' : 'mos'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="text-left">
                <label
                  htmlFor="th-adv-payment-date"
                  className="mb-1 block text-[13px] font-semibold text-[#57534E]"
                >
                  Date of Payment
                </label>
                <input
                  id="th-adv-payment-date"
                  type="date"
                  required
                  value={advancePaymentDate}
                  onChange={(e) => setAdvancePaymentDate(e.target.value)}
                  className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                />
              </div>

              <div className="space-y-2.5 rounded-xl bg-[#F6F3EA] p-4 text-left">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[13px] text-[#57534E]">
                    Total Advance Amount
                  </span>
                  <span className="font-display tabular-nums text-[22px] font-semibold text-[#1C1917]">
                    {formatPeso(activeContract.monthly_rate * safeAdvanceMonths)}
                  </span>
                </div>
                <p className="tabular-nums text-[12px] text-[#57534E]">
                  {formatPeso(activeContract.monthly_rate)} × {safeAdvanceMonths}{' '}
                  {safeAdvanceMonths === 1 ? 'month' : 'months'} · Paid on{' '}
                  <span className="font-semibold text-[#1C1917]">{formatDisplayDate(advancePaymentDate)}</span>
                </p>
                <div className="border-t border-[#1C1917]/[0.06] pt-2.5">
                  <p className="text-[12px] font-semibold text-[#1C1917]">
                    Months Covered ({upcomingAdvanceMonths.length}):{' '}
                    <span className="font-normal text-[#57534E]">
                      {upcomingAdvanceMonths.join(', ')}
                    </span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {upcomingAdvanceMonths.map((monthLabel) => (
                      <span
                        key={monthLabel}
                        className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[12px] font-semibold text-[#1C1917] ring-1 ring-[#1C1917]/[0.08]"
                      >
                        {monthLabel}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-[11.5px] leading-snug text-[#57534E]">
                    These months will be marked <strong className="text-[#15803D]">PAID</strong> now and automatically skipped when staff clicks &ldquo;Start New Month&rdquo;.
                  </p>
                </div>
              </div>

              {advanceError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <span>{advanceError}</span>
                </div>
              )}

              <div className="space-y-3 text-left">
                <div>
                  <label
                    htmlFor="th-adv-or-number"
                    className="mb-1 block text-[13px] font-semibold text-[#57534E]"
                  >
                    Official Receipt (OR) Number
                  </label>
                  <input
                    id="th-adv-or-number"
                    type="text"
                    required
                    value={advanceOrNumber}
                    onChange={(e) => {
                      setAdvanceOrNumber(e.target.value);
                      setAdvanceError(null);
                    }}
                    placeholder={nextSuggestedOrNumber}
                    className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="th-adv-remarks"
                    className="mb-1 block text-[13px] font-semibold text-[#57534E]"
                  >
                    Remarks
                  </label>
                  <input
                    id="th-adv-remarks"
                    type="text"
                    value={advanceRemarks}
                    onChange={(e) => setAdvanceRemarks(e.target.value)}
                    placeholder="Optional note (e.g. Paid in full at reception)"
                    className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                  />
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl bg-[#F6F3EA] p-3">
                  <input
                    type="checkbox"
                    checked={advanceSignatureVerified}
                    onChange={(e) => {
                      setAdvanceSignatureVerified(e.target.checked);
                      setAdvanceError(null);
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#1C1917]"
                  />
                  <span className="text-[13px] leading-snug text-[#1C1917]">
                    Boarder confirmed advance cash payment and Official Receipt issuance
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closeAdvanceModal}
                  className="flex h-12 min-h-[48px] items-center justify-center rounded-xl border border-[#1C1917]/15 bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1C1917]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex h-12 min-h-[48px] items-center justify-center rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
                >
                  Record Advance
                </button>
              </div>
            </form>
          )}
        </Modal>
      </div>

      {/* Official Digital Receipt Modal (Printable) */}
      <Modal
        isOpen={Boolean(receiptPayment)}
        onClose={closeReceiptModal}
        backdropClass="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4 anim-fade-in print:static print:block print:bg-white print:p-0 print:backdrop-blur-none"
        panelClass="no-scrollbar max-h-[90dvh] w-full max-w-[min(420px,calc(100vw-2rem))] overflow-y-auto rounded-t-3xl bg-[#FFFFFF] p-5 shadow-2xl sm:rounded-2xl anim-scale-in print:max-h-none print:max-w-none print:w-full print:overflow-visible print:rounded-none print:p-6 print:shadow-none"
      >
        {receiptPayment && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#1C1917]/10 pb-3.5">
              <div className="text-left">
                <p className="text-[12px] font-medium text-[#57534E]">
                  Evelyn&apos;s Lady&apos;s Dormitory · RenTahanan
                </p>
                <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                  Official Digital Receipt
                </h3>
                <p className="tabular-nums mt-0.5 text-[14px] font-semibold text-[#C59B27]">
                  {receiptPayment.or_number}
                </p>
              </div>
              <button
                type="button"
                onClick={closeReceiptModal}
                aria-label="Close receipt modal"
                className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917] print:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F6F3EA] p-4 text-center print:border print:border-[#1C1917]/15 print:bg-white">
              <p className="text-[12px] font-medium text-[#57534E]">
                Amount Paid
              </p>
              <p className="font-display tabular-nums mt-1 text-[28px] font-semibold text-[#15803D]">
                {formatPeso(receiptPayment.amount_paid)}
              </p>
              {receiptPayment.signature_verified && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-0.5 text-[12px] font-semibold text-[#15803D]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Verified Cash Receipt</span>
                </div>
              )}
            </div>

            <dl className="space-y-2.5 text-left text-[13.5px]">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#57534E]">Boarder</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {receiptPayment.tenant_name ||
                    `${tenant.first_name} ${tenant.last_name}`}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#57534E]">Bed</dt>
                <dd className="tabular-nums text-right font-semibold text-[#1C1917]">
                  Bed {receiptPayment.bed_code}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#57534E]">Payment Date</dt>
                <dd className="tabular-nums text-right font-semibold text-[#1C1917]">
                  {formatDisplayDate(receiptPayment.payment_date)}
                </dd>
              </div>
              {receiptCoveredMonths && receiptCoveredMonths.length > 0 && (
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-[#57534E]">
                    {receiptCoveredMonths.length > 1 ? 'Months Covered' : 'Billing Month'}
                  </dt>
                  <dd className="text-right font-semibold text-[#1C1917]">
                    {receiptCoveredMonths.join(', ')}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#57534E]">Payment Method</dt>
                <dd className="text-right font-semibold text-[#1C1917]">
                  {receiptPayment.payment_method}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#57534E]">Remaining Balance</dt>
                <dd
                  className={`tabular-nums text-right font-semibold ${
                    unpaidTotal > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
                  }`}
                >
                  {formatPeso(unpaidTotal)}
                </dd>
              </div>
              <div className="border-t border-[#1C1917]/[0.06] pt-2.5">
                <dt className="text-[#57534E]">Remarks</dt>
                <dd className="mt-0.5 font-medium text-[#1C1917]">
                  {receiptPayment.remarks || '—'}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2.5 pt-2 print:hidden">
              <button
                type="button"
                onClick={closeReceiptModal}
                className="flex h-12 min-h-[48px] items-center justify-center rounded-xl border border-[#1C1917]/15 bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1C1917]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handlePrintReceipt}
                className="flex h-12 min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
              >
                <Printer className="h-4 w-4 shrink-0" />
                <span>Print / Save as PDF</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
