import React from 'react';
import {
  ArrowLeft,
  CreditCard,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { useApp } from '../context/AppContext';
import { BillingStatus, Tenant, Contract, BillingStatement, Payment } from '../types/dorm';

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
  } = useApp();

  if (!selectedTenantForHistory) {
    return null;
  }

  const tenant = tenants.find((t) => t.id === selectedTenantForHistory.id) ?? selectedTenantForHistory;

  const activeContract = contracts.find(
    (c) => c.tenant_id === tenant.id && c.status === 'ACTIVE'
  );

  const tenantStatements = billingStatements.filter(
    (b) => b.tenant_id === tenant.id
  );

  const tenantPayments = payments.filter(
    (p) => p.tenant_id === tenant.id
  );

  const handleBack = () => {
    setSelectedTenantForHistory(null);
  };

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
      {/* Header with Back Button */}
      <div className="mt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-2 text-[16px] font-normal text-[#57534E]"
          aria-label="Back to Users"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="hidden sm:inline">Back</span>
        </button>
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          {tenant.first_name} {tenant.last_name}
        </h1>
        <div className="w-10" />
      </div>

      <p className="mt-0.5 text-[13px] font-normal text-[#57534E]">
        Payment history, billing statements & deposit record
      </p>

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

      {/* Billing Statements */}
      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Billing Statements
        </h2>

        {tenantStatements.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
            <CreditCard className="h-6 w-6 text-[#57534E]" />
            <p className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
              No Billing Statements Yet
            </p>
            <p className="mt-1 text-[13px] font-normal text-[#57534E]">
              Statements appear here once the boarder has active billing cycles.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {tenantStatements.map((bill) => {
              const isPaid = bill.status === BillingStatus.PAID;
              const isOverdue = bill.status === BillingStatus.OVERDUE;
              const isUnpaid = bill.status === BillingStatus.UNPAID;

              const badgeStyle = isPaid
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : isOverdue
                ? 'bg-[#FEE2E2] text-[#DC2626]'
                : 'bg-[#EBDDB8] text-[#1C1917]';

              const badgeLabel = isPaid
                ? 'PAID'
                : isOverdue
                ? 'OVERDUE'
                : 'UNPAID';

              return (
                <div key={bill.id} className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-left">
                      <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                        {bill.billing_month}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[13px] font-normal text-[#57534E]">
                        Bed {bill.bed_code} · Due {formatDisplayDate(bill.due_date)}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-0.5 text-[12px] font-semibold ${badgeStyle}`}>
                      {badgeLabel}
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
                        <CreditCard className="h-4 w-4 text-[#15803D]" />
                      ) : isOverdue ? (
                        <CreditCard className="h-4 w-4 text-[#DC2626]" />
                      ) : (
                        <CreditCard className="h-4 w-4 text-[#57534E]" />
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
      </section>

      {/* Payment History */}
      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
          Payment History
        </h2>

        {tenantPayments.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left shadow-xs">
            <Receipt className="h-6 w-6 text-[#57534E]" />
            <p className="mt-2 text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
              No Payments Recorded
            </p>
            <p className="mt-1 text-[13px] font-normal text-[#57534E]">
              Official Receipts will be listed here after the first cash rent payment.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {tenantPayments.map((pay) => (
              <div key={pay.id} className="rounded-2xl bg-[#FFFFFF] p-5 shadow-xs">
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
      </section>
    </div>
  );
};