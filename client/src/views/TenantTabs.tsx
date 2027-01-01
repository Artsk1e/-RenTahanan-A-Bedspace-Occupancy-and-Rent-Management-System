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
  Printer,
  Receipt,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { Modal } from '../components/Modal';
import { TenantRulesModal } from '../components/TenantRulesViews';
import { useApp } from '../context/AppContext';
import { BillingStatus, Payment } from '../types/dorm';

const DORMITORY_NAME = "Evelyn Lady's Dormitory";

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
  const { currentUser, tenants, beds, rooms, contracts } = useApp();
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const bed = tenant?.bed_id ? beds.find((b) => b.id === tenant.bed_id) : null;
  const room = bed ? rooms.find((r) => r.id === bed.room_id) : null;
  const contract = tenant
    ? contracts.find((c) => c.tenant_id === tenant.id && c.status === 'ACTIVE')
    : null;
  const tenantFullName = tenant
    ? `${tenant.first_name} ${tenant.last_name}`.trim()
    : `${currentUser?.first_name ?? ''} ${currentUser?.last_name ?? ''}`.trim() || 'My Room';
  const roomSubtitle =
    bed && room
      ? `My Room · Room ${room.room_number} · Bed ${bed.bed_code}`
      : 'My Room · Pending Bed Assignment';

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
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
            Room {room.room_number} · Floor {room.floor_level} · {room.type}
          </p>

          <dl className="mt-4 space-y-2.5 border-t border-[#1C1917]/[0.06] pt-4">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Check-in date</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatDisplayDate(contract.start_date)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Stay status</dt>
              <dd className="text-right text-[14px] font-semibold text-[#1C1917]">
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
  const { currentUser, tenants, billingStatements, getTenantUnpaidTotal } = useApp();
  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const myStatements = tenant
    ? billingStatements.filter((b) => b.tenant_id === tenant.id)
    : [];
  const outstandingBalance = tenant ? getTenantUnpaidTotal(tenant.id) : 0;
  const isSettled = outstandingBalance === 0;

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
      <div className="mt-5">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          My Bills
        </h1>
        <p className="mt-0.5 text-[13px] font-normal text-[#57534E]">
          {DORMITORY_NAME} · Monthly rent and utility statements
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
        <div className="space-y-4">
          {myStatements.map((bill) => {
            const isPaid = bill.status === BillingStatus.PAID;
            const isOverdue = bill.status === BillingStatus.OVERDUE;
            const badgeStyle = isPaid
              ? 'bg-[#DCFCE7] text-[#15803D]'
              : isOverdue
              ? 'bg-[#FEE2E2] text-[#DC2626]'
              : 'bg-[#EBDDB8] text-[#1C1917]';

            return (
              <div
                key={bill.id}
                className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs"
              >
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
                    <span className="text-[13px] font-normal text-[#57534E]">Base rent</span>
                    <span className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                      {formatPeso(bill.base_rent)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[13px] font-normal text-[#57534E]">
                      Bundled utilities
                    </span>
                    <span className="tabular-nums shrink-0 text-right text-[14px] font-semibold text-[#1C1917]">
                      {formatPeso(bill.bundled_utilities)}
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
              </div>
            );
          })}
        </div>
      )}
    </div>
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
  const myPayments = tenant
    ? payments.filter((p) => p.tenant_id === tenant.id)
    : [];
  const remainingBalance = tenant ? getTenantUnpaidTotal(tenant.id) : 0;

  const selectedStatement = selectedPayment?.billing_statement_id
    ? billingStatements.find((b) => b.id === selectedPayment.billing_statement_id) ?? null
    : null;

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
      <div className={`space-y-4 pb-28 @4xl:pb-6 ${selectedPayment ? 'print:hidden' : ''}`}>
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
                  Security Deposit Held (Refundable)
                </h2>
              </div>
              <p className="mt-1 text-[13px] font-normal leading-snug text-[#57534E]">
                Held by the dorm during your stay; refundable upon move-out clearance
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
                const linkedBill = pay.billing_statement_id
                  ? billingStatements.find((b) => b.id === pay.billing_statement_id)
                  : null;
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
                          {linkedBill ? ` · ${linkedBill.billing_month}` : ''}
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

      {/* Official Digital Receipt Modal */}
      <Modal
        isOpen={selectedPayment !== null}
        onClose={() => setSelectedPayment(null)}
        backdropClass="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4 anim-fade-in print:static print:block print:bg-white print:p-0 print:backdrop-blur-none"
        panelClass="no-scrollbar max-h-[90dvh] w-full max-w-[min(440px,calc(100vw-2rem))] overflow-y-auto rounded-t-3xl bg-[#FFFFFF] p-5 shadow-2xl sm:rounded-2xl anim-scale-in print:max-h-none print:max-w-none print:w-full print:overflow-visible print:rounded-none print:p-0 print:shadow-none"
      >
        {selectedPayment && (
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
                  <Receipt className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="text-left">
                  <p className="text-[12px] font-medium text-[#57534E]">
                    {DORMITORY_NAME}
                  </p>
                  <h2 className="font-display text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
                    Official Digital Receipt
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                aria-label="Close official digital receipt"
                className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917] transition-colors hover:bg-[#EBDDB8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27] print:hidden"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-[#F6F3EA] p-4 print:border print:border-[#1C1917]/20 print:bg-white">
              <div className="flex items-center justify-between gap-3 border-b border-dashed border-[#1C1917]/15 pb-3">
                <span className="text-[12.5px] font-medium text-[#57534E]">
                  Official Receipt #
                </span>
                <span className="tabular-nums text-[16px] font-semibold text-[#1C1917]">
                  {selectedPayment.or_number}
                </span>
              </div>

              <dl className="mt-3 space-y-2.5 text-[14px]">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[13px] text-[#57534E]">Payment date</dt>
                  <dd className="tabular-nums text-right font-medium text-[#1C1917]">
                    {formatDisplayDate(selectedPayment.payment_date)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[13px] text-[#57534E]">Tenant name</dt>
                  <dd className="text-right font-semibold text-[#1C1917]">
                    {tenantDisplayName}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[13px] text-[#57534E]">Bed / Room</dt>
                  <dd className="tabular-nums text-right font-semibold text-[#1C1917]">
                    {bedRoomDisplay}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-[13px] text-[#57534E]">Months covered</dt>
                  <dd className="text-right font-semibold text-[#1C1917]">
                    {selectedPayment.remarks.startsWith('Advance rent:')
                      ? selectedPayment.remarks.replace(/^Advance rent:\s*/, '').split(' — ')[0]
                      : (selectedStatement?.billing_month ?? 'Rent payment')}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[13px] text-[#57534E]">Payment method</dt>
                  <dd className="text-right font-medium text-[#1C1917]">
                    {selectedPayment.payment_method}
                  </dd>
                </div>
                {selectedPayment.remarks.trim().length > 0 && (
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="shrink-0 text-[13px] text-[#57534E]">Remarks</dt>
                    <dd className="text-right font-normal text-[#1C1917]">
                      {selectedPayment.remarks}
                    </dd>
                  </div>
                )}

                <div className="flex items-baseline justify-between gap-4 border-t border-dashed border-[#1C1917]/15 pt-3">
                  <dt className="font-semibold text-[#1C1917]">Amount paid</dt>
                  <dd className="font-display tabular-nums text-right text-[18px] font-semibold text-[#15803D]">
                    {formatPeso(selectedPayment.amount_paid)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-[13px] text-[#57534E]">Remaining balance</dt>
                  <dd
                    className={`tabular-nums text-right font-semibold ${
                      remainingBalance > 0 ? 'text-[#DC2626]' : 'text-[#1C1917]'
                    }`}
                  >
                    {formatPeso(remainingBalance)}
                  </dd>
                </div>
              </dl>
            </div>

            {selectedPayment.signature_verified && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#DCFCE7] px-4 py-3 text-[13px] font-semibold text-[#15803D] print:border print:border-[#15803D]/30 print:bg-white">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Verified Cash Receipt · {DORMITORY_NAME}</span>
              </div>
            )}

            <div className="mt-4 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex h-12 min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#292524] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B27]"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Print / Save as PDF</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
