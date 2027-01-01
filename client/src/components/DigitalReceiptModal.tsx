import React from 'react';
import { CheckCircle2, Printer, X } from 'lucide-react';
import { Payment } from '../types/dorm';
import { Modal } from './Modal';

export interface DigitalReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: Payment | null;
  tenantName: string;
  bedRoomDisplay: string;
  coveredMonths?: string[];
  remainingBalance: number;
}

export const DigitalReceiptModal: React.FC<DigitalReceiptModalProps> = ({
  isOpen,
  onClose,
  payment,
  tenantName,
  bedRoomDisplay,
  coveredMonths = [],
  remainingBalance,
}) => {
  if (!payment) return null;

  const monthsToDisplay =
    coveredMonths.length > 0
      ? coveredMonths
      : payment.covered_months && payment.covered_months.length > 0
      ? payment.covered_months
      : [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      backdropClass="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4 anim-fade-in print:static print:bg-transparent print:p-0 print:backdrop-blur-none"
      panelClass="no-scrollbar max-h-[92dvh] w-full max-w-[min(440px,calc(100vw-2rem))] overflow-y-auto rounded-t-3xl bg-[#FFFFFF] p-6 shadow-2xl sm:rounded-2xl anim-scale-in print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:p-0 print:shadow-none"
    >
      <div className="space-y-5 text-left text-[#1C1917]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#1C1917]/15 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#C59B27]">
              Evelyn Lady&apos;s Dormitory
            </p>
            <h2 className="font-display mt-0.5 text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
              Official Digital Receipt
            </h2>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-semibold text-[#166534]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Verified Cash Settlement</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917] transition-colors hover:bg-[#EBDDB8] print:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Receipt Details */}
        <dl className="space-y-2.5 text-[13px]">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[#57534E]">Official Receipt No.</dt>
            <dd className="tabular-nums font-semibold text-[#1C1917]">{payment.or_number}</dd>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[#57534E]">Payment Date</dt>
            <dd className="tabular-nums font-medium text-[#1C1917]">{payment.payment_date}</dd>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[#57534E]">Tenant</dt>
            <dd className="text-right font-medium text-[#1C1917]">{tenantName}</dd>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[#57534E]">Bed / Room</dt>
            <dd className="text-right font-medium text-[#1C1917]">{bedRoomDisplay}</dd>
          </div>

          <div className="flex items-start justify-between gap-4">
            <dt className="shrink-0 text-[#57534E]">Months Covered</dt>
            <dd className="flex flex-wrap justify-end gap-1.5 text-right">
              {monthsToDisplay.length > 0 ? (
                monthsToDisplay.map((month) => (
                  <span
                    key={month}
                    className="rounded-full bg-[#F6F3EA] px-2.5 py-0.5 text-[12px] font-medium text-[#1C1917]"
                  >
                    {month}
                  </span>
                ))
              ) : (
                <span className="font-medium text-[#1C1917]">General Settlement</span>
              )}
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[#57534E]">Payment Method</dt>
            <dd className="font-medium text-[#1C1917]">{payment.payment_method}</dd>
          </div>

          {payment.remarks && (
            <div className="rounded-xl bg-[#F6F3EA] px-3.5 py-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57534E]">
                Remarks
              </dt>
              <dd className="mt-1 text-[12.5px] leading-snug text-[#1C1917]">
                {payment.remarks}
              </dd>
            </div>
          )}
        </dl>

        {/* Financial Summary */}
        <div className="space-y-2 rounded-2xl bg-[#F6F3EA] p-4">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-[13px] font-medium text-[#57534E]">Amount Paid</span>
            <span className="tabular-nums text-[20px] font-semibold text-[#1C1917]">
              ₱{payment.amount_paid.toLocaleString()}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-[#1C1917]/10 pt-2">
            <span className="text-[12.5px] text-[#57534E]">Remaining Balance</span>
            <span className="tabular-nums text-[14px] font-semibold text-[#1C1917]">
              ₱{Math.max(0, remainingBalance).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 pt-1 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex h-11 min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#292524] active:scale-[0.99]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 min-h-[44px] items-center justify-center rounded-xl bg-[#EFE9DA] px-4 text-[14px] font-semibold text-[#1C1917] transition-colors hover:bg-[#EBDDB8]"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};
