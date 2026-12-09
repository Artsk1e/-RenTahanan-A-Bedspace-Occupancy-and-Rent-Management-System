import React, { useState } from 'react';
import {
  AlertCircle,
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
import { TenantRulesModal } from '../components/TenantRulesViews';
import { useApp } from '../context/AppContext';
import { BillingStatus } from '../types/dorm';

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

export const MyRoomTab: React.FC = () => {
  const { currentUser, tenants, beds, rooms, contracts } = useApp();
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const bed = tenant?.bed_id ? beds.find((b) => b.id === tenant.bed_id) : null;
  const room = bed ? rooms.find((r) => r.id === bed.room_id) : null;
  const contract = tenant
    ? contracts.find((c) => c.tenant_id === tenant.id && c.status === 'ACTIVE')
    : null;

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
      <div className="mt-5">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          My Room
        </h1>
        <p className="mt-0.5 text-[13px] font-normal text-[#57534E]">
          Evelyn&apos;s Lady&apos;s Dormitory
        </p>
      </div>

      {bed && room && contract ? (
        <section className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[12px] font-semibold text-[#15803D]">
              ACTIVE CONTRACT
            </span>
            <UserCheck className="h-5 w-5 text-[#15803D]" />
          </div>

          <p className="font-display tabular-nums mt-4 text-[24px] font-semibold leading-none tracking-[-0.02em] text-[#1C1917]">
            Bed {bed.bed_code}
          </p>
          <p className="mt-1 text-[13px] font-normal text-[#57534E]">
            Room {room.room_number} · Floor {room.floor_level} · {room.type}
          </p>

          <dl className="mt-4 space-y-2.5 border-t border-[#1C1917]/[0.06] pt-4">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Check-In Date</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatDisplayDate(contract.start_date)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Stay Status</dt>
              <dd className="text-right text-[14px] font-semibold text-[#1C1917]">
                {contract.end_date ? formatDisplayDate(contract.end_date) : 'Open-Ended'}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-[#1C1917]/[0.06] pt-2.5">
              <dt className="text-[13px] font-normal text-[#57534E]">Monthly Rate</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatPeso(contract.monthly_rate)}/mo
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Advance Paid</dt>
              <dd className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                {formatPeso(contract.advance_rent_paid)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[13px] font-normal text-[#57534E]">Deposit Paid</dt>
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
            <Clock className="h-5 w-5 text-[#1D63DC]" />
          </div>
          <p className="font-display mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
            Awaiting On-Site Bed Assignment
          </p>
          <p className="mt-2 text-[14px] font-normal leading-snug text-[#1C1917]/85">
            Your boarder profile is registered. Visit the dormitory desk with a valid ID to pick your bedspace and sign your contract on-site.
          </p>
        </div>
      )}

      {/* Boarder Profile Card */}
      <section className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
            Boarder Details
          </h2>
          <FileText className="h-4 w-4 text-[#57534E]" />
        </div>
        <dl className="mt-4 space-y-2.5 text-left">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[13px] font-normal text-[#57534E]">Full Name</dt>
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
              Emergency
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
        className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs transition-colors hover:bg-[#F9F8F4] active:scale-[0.99]"
      >
        <div className="min-w-0">
          <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#2C221E]">
            Rules and Regulations
          </p>
          <p className="mt-0.5 text-[12px] font-normal text-[#57534E]">
            Evelyn Lady&apos;s Dormitory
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
          Monthly rent and utility statements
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

      {myStatements.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
          <CreditCard className="h-6 w-6 text-[#57534E]" />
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
                    {bill.status}
                  </span>
                </div>

                <div className="mt-4 space-y-2 border-t border-[#1C1917]/[0.06] pt-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[13px] font-normal text-[#57534E]">Base Rent</span>
                    <span className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
                      {formatPeso(bill.base_rent)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[13px] font-normal text-[#57534E]">
                      Bundled Utilities
                    </span>
                    <span className="tabular-nums shrink-0 text-right text-[14px] font-semibold text-[#1C1917]">
                      {formatPeso(bill.bundled_utilities)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#1C1917]/[0.06] pt-3">
                  <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1C1917]">
                    {isPaid ? (
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                    ) : (
                      <AlertCircle
                        className={`h-4 w-4 ${isOverdue ? 'text-[#DC2626]' : 'text-[#57534E]'}`}
                      />
                    )}
                    Total Due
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
  const { currentUser, tenants, contracts, payments } = useApp();
  const tenant = tenants.find((t) => t.user_id === currentUser?.id);
  const activeContract = tenant
    ? contracts.find((c) => c.tenant_id === tenant.id && c.status === 'ACTIVE')
    : null;
  const myPayments = tenant
    ? payments.filter((p) => p.tenant_id === tenant.id)
    : [];

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
      <div className="mt-5">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Payment History
        </h1>
        <p className="mt-0.5 text-[13px] font-normal text-[#57534E]">
          Cash receipts and deposit record
        </p>
      </div>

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
            <span className="text-[13px] font-normal text-[#57534E]">Security Deposit</span>
            <span className="tabular-nums text-right text-[14px] font-semibold text-[#15803D]">
              {formatPeso(activeContract?.deposit_paid ?? 0)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-[13px] font-normal text-[#57534E]">Advance Rent</span>
            <span className="tabular-nums text-right text-[14px] font-semibold text-[#1C1917]">
              {formatPeso(activeContract?.advance_rent_paid ?? 0)}
            </span>
          </div>
          <p className="border-t border-[#1C1917]/[0.06] pt-2.5 text-left text-[13px] font-normal text-[#57534E]">
            Refundable upon move-out clearance
          </p>
        </div>
      </section>

      {/* Verified Cash Payments */}
      {myPayments.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
          <Receipt className="h-6 w-6 text-[#57534E]" />
          <p className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
            No Payments Recorded
          </p>
          <p className="mt-1 text-[13px] font-normal text-[#57534E]">
            Your Official Receipts will be listed here after your first cash rent payment.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {myPayments.map((pay) => (
            <div
              key={pay.id}
              className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-left">
                  <p className="tabular-nums text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                    {pay.or_number}
                  </p>
                  <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#57534E]">
                    {formatDisplayDate(pay.payment_date)} · {pay.payment_method}
                  </p>
                </div>
                <p className="tabular-nums text-right text-[18px] font-semibold text-[#15803D]">
                  {formatPeso(pay.amount_paid)}
                </p>
              </div>
              {pay.signature_verified && (
                <div className="mt-3 flex items-center gap-2 border-t border-[#1C1917]/[0.06] pt-2.5 text-[13px] font-semibold text-[#15803D]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Verified Cash Receipt</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
