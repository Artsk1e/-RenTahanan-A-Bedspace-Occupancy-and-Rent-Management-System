import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { PageDots } from '../components/PageDots';
import { SidePagers } from '../components/SidePagers';
import { Modal } from '../components/Modal';
import { useApp } from '../context/AppContext';
import { useSwipePages } from '../hooks/useSwipePages';
import { Tenant, TenantStatus, UserRole } from '../types/dorm';

const FORCED_REASONS = [
  'Overdue 3+ Months (Eviction)',
  'Left Without Notice',
  'Owner Approved',
] as const;

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

export const MoveOutView: React.FC = () => {
  const {
    currentUser,
    tenants,
    beds,
    contracts,
    billingStatements,
    getTenantUnpaidTotal,
    processNormalMoveOut,
    processForcedMoveOut,
    settleFlaggedDebt,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ACTIVE' | 'DEBTS'>('ACTIVE');
  const [listPage, setListPage] = useState(1);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [forcedReason, setForcedReason] = useState<string>(FORCED_REASONS[0]);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  // Two-step confirmation: first tap arms the button, second tap executes.
  const [confirmArmed, setConfirmArmed] = useState(false);

  const isOwner = currentUser?.role === UserRole.OWNER;

  const bedMap = useMemo(() => {
    const map = new Map<string, string>();
    beds.forEach((b) => map.set(b.id, b.bed_code));
    return map;
  }, [beds]);

  const activeContractMap = useMemo(() => {
    const map = new Map<string, (typeof contracts)[number]>();
    contracts.forEach((c) => {
      if (c.status === 'ACTIVE') map.set(c.tenant_id, c);
    });
    return map;
  }, [contracts]);

  const allActiveBoarders = useMemo(
    () => tenants.filter((t) => t.status === TenantStatus.ACTIVE && Boolean(t.bed_id)),
    [tenants]
  );

  const activeBoarders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allActiveBoarders;
    return allActiveBoarders.filter((t) => {
      const fullName = `${t.first_name} ${t.last_name}`.toLowerCase();
      const bedCode = t.bed_id ? (bedMap.get(t.bed_id) ?? '').toLowerCase() : '';
      return fullName.includes(q) || bedCode.includes(q);
    });
  }, [allActiveBoarders, bedMap, searchQuery]);

  const flaggedTenants = useMemo(
    () => tenants.filter((t) => t.status === TenantStatus.FLAGGED_DEBT),
    [tenants]
  );

  const filteredFlaggedTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return flaggedTenants;
    return flaggedTenants.filter((t) => {
      const fullName = `${t.first_name} ${t.last_name}`.toLowerCase();
      return fullName.includes(q) || t.contact_number.toLowerCase().includes(q);
    });
  }, [flaggedTenants, searchQuery]);

  // Swipe paging: 10 cards per page, whichever list is showing.
  const LIST_PAGE_SIZE = 10;
  const shownList =
    activeFilter === 'ACTIVE'
      ? activeBoarders.map((t) => ({ kind: 'boarder' as const, tenant: t }))
      : filteredFlaggedTenants.map((t) => ({ kind: 'debt' as const, tenant: t }));
  const totalListPages = Math.max(1, Math.ceil(shownList.length / LIST_PAGE_SIZE));
  const safeListPage = Math.min(listPage, totalListPages);
  const pagedList = shownList.slice(
    (safeListPage - 1) * LIST_PAGE_SIZE,
    safeListPage * LIST_PAGE_SIZE
  );

  // Jump back to page 1 whenever the search or filter changes.
  useEffect(() => {
    setListPage(1);
  }, [searchQuery, activeFilter]);

  const goListPage = (next: number) => {
    setListPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const swipeListPages = useSwipePages(
    () => safeListPage < totalListPages && goListPage(safeListPage + 1),
    () => safeListPage > 1 && goListPage(safeListPage - 1)
  );

  const getDebtMetaLine = (person: Tenant): string => {
    const latestBill = billingStatements.find((b) => b.tenant_id === person.id);
    const latestContract = contracts.find((c) => c.tenant_id === person.id);
    const bedMatch = person.flagged_reason?.match(/\bBed\s+([A-Za-z0-9-]+)\b/i);
    const bedCode =
      latestBill?.bed_code ??
      (latestContract ? bedMap.get(latestContract.bed_id) : undefined) ??
      bedMatch?.[1] ??
      null;

    const monthMatch = person.flagged_reason?.match(
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/i
    );
    const rawMonth =
      latestBill?.billing_month ??
      (monthMatch ? `${monthMatch[1]} ${monthMatch[2]}` : null);
    const shortMonth = rawMonth
      ? rawMonth.replace(/^([A-Za-z]{3})[a-z]+/, '$1')
      : null;

    return [bedCode ? `Bed ${bedCode}` : null, shortMonth, person.contact_number]
      .filter(Boolean)
      .join(' · ');
  };

  const openClearanceModal = (tenant: Tenant) => {
    setSelectedTenant(tenant);
    setForcedReason(
      tenant.eviction_eligible_date ? FORCED_REASONS[0] : FORCED_REASONS[2]
    );
    setCheckoutError(null);
    setConfirmArmed(false);
  };

  const selectedDeposit = selectedTenant
    ? activeContractMap.get(selectedTenant.id)?.deposit_paid ?? 0
    : 0;
  const selectedBalance = selectedTenant
    ? getTenantUnpaidTotal(selectedTenant.id)
    : 0;
  const netDelta = selectedDeposit - selectedBalance;
  const remainingDebt = netDelta < 0 ? Math.abs(netDelta) : 0;
  const caretakerLockedByDebt = !isOwner && remainingDebt > 0;

  const handleNormalMoveOut = () => {
    if (!selectedTenant) return;
    if (!confirmArmed) {
      setConfirmArmed(true);
      return;
    }
    setConfirmArmed(false);
    setCheckoutError(null);
    const res = processNormalMoveOut(selectedTenant.id);
    if (!res.ok) {
      setCheckoutError(res.error ?? 'Pay-before-leave rule: settle unpaid bills first');
      return;
    }
    setActionBanner(
      `${selectedTenant.first_name} ${selectedTenant.last_name} moved out cleanly. Deposit refund: ${formatPeso(res.refundAmount ?? 0)}.`
    );
    setSelectedTenant(null);
  };

  const handleForcedMoveOut = () => {
    if (!selectedTenant || !isOwner) return;
    if (!confirmArmed) {
      setConfirmArmed(true);
      return;
    }
    setConfirmArmed(false);
    setCheckoutError(null);
    const res = processForcedMoveOut(selectedTenant.id, forcedReason);
    if (!res.ok) {
      setCheckoutError(res.error ?? 'Unable to complete forced move-out.');
      return;
    }

    if ((res.remainingDebt ?? 0) > 0) {
      setActionBanner(
        `Forced move-out (${forcedReason}): ${selectedTenant.first_name} ${selectedTenant.last_name} flagged with ${formatPeso(res.remainingDebt ?? 0)} remaining exit debt.`
      );
    } else {
      setActionBanner(
        `Forced move-out (${forcedReason}): deposit covered unpaid bills; net refund ${formatPeso(res.refundAmount ?? 0)}.`
      );
    }
    setSelectedTenant(null);
  };

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
      <div className="mt-5">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Move-Out
        </h1>
      </div>

      {actionBanner && (
        <div className="flex items-start justify-between gap-2 rounded-2xl bg-[#DCFCE7] px-4 py-3 text-left text-[13px] font-medium text-[#15803D] shadow-xs anim-slide-down">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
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

      {/* Search Bar */}
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-4 h-4 w-4 text-[#57534E]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search boarder or bed"
          aria-label="Search boarder or bed"
          className="h-12 min-h-[48px] w-full rounded-xl bg-[#EFE9DA] pl-11 pr-12 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E]/75 focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-0 flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-full text-[#57534E]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveFilter('ACTIVE')}
          className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] transition-colors ${
            activeFilter === 'ACTIVE'
              ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
              : 'bg-white font-medium text-[#57534E] shadow-xs hover:text-[#1C1917]'
          }`}
        >
          Active Boarders ({allActiveBoarders.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('DEBTS')}
          className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] transition-colors ${
            activeFilter === 'DEBTS'
              ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
              : 'bg-white font-medium text-[#57534E] shadow-xs hover:text-[#1C1917]'
          }`}
        >
          Unpaid Debts (
          <span
            className={
              flaggedTenants.length > 0 ? 'font-semibold text-[#DC2626]' : ''
            }
          >
            {flaggedTenants.length}
          </span>
          )
        </button>
      </div>

      {activeFilter === 'ACTIVE' ? (
        <section
          key={safeListPage}
          className={`relative space-y-4 ${
            swipeListPages.direction === 'prev' ? 'anim-page-prev' : 'anim-page-next'
          }`}
          {...swipeListPages.handlers}
        >
          <SidePagers
            onPrev={() => goListPage(safeListPage - 1)}
            onNext={() => goListPage(safeListPage + 1)}
            canPrev={safeListPage > 1}
            canNext={safeListPage < totalListPages}
          />
          {activeBoarders.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] p-4 text-left text-[14px] text-[#57534E] shadow-xs">
              No matching active boarders.
            </div>
          ) : (
            pagedList
              .filter((item) => item.kind === 'boarder')
              .map(({ tenant: boarder }) => {
              const bedCode = boarder.bed_id ? bedMap.get(boarder.bed_id) ?? '—' : '—';
              const depositPaid = activeContractMap.get(boarder.id)?.deposit_paid ?? 0;
              const unpaidTotal = getTenantUnpaidTotal(boarder.id);

              return (
                <button
                  key={boarder.id}
                  type="button"
                  onClick={() => openClearanceModal(boarder)}
                  className="flex min-h-[64px] w-full items-center justify-between rounded-2xl bg-[#FFFFFF] p-4 text-left shadow-xs transition-transform active:scale-[0.99]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                      {boarder.first_name} {boarder.last_name}
                    </p>
                    <p className="tabular-nums mt-0.5 text-[12px] font-normal text-[#57534E]">
                      Bed {bedCode} · Deposit {formatPeso(depositPaid)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <span
                      className={`tabular-nums text-[14px] font-semibold ${
                        unpaidTotal > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
                      }`}
                    >
                      {unpaidTotal > 0 ? `Due ${formatPeso(unpaidTotal)}` : 'Cleared'}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </section>
      ) : (
        <section
          key={safeListPage}
          className={`relative space-y-4 ${
            swipeListPages.direction === 'prev' ? 'anim-page-prev' : 'anim-page-next'
          }`}
          {...swipeListPages.handlers}
        >
          <SidePagers
            onPrev={() => goListPage(safeListPage - 1)}
            onNext={() => goListPage(safeListPage + 1)}
            canPrev={safeListPage > 1}
            canNext={safeListPage < totalListPages}
          />
          {filteredFlaggedTenants.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFFFF] p-4 text-left text-[14px] text-[#57534E] shadow-xs">
              No unpaid move-out debts
            </div>
          ) : (
            pagedList
              .filter((item) => item.kind === 'debt')
              .map(({ tenant: person }) => (
              <div
                key={person.id}
                className="rounded-2xl bg-[#FEE2E2] p-4 shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] text-[#DC2626]">
                    <ShieldAlert className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[16px] font-semibold tracking-[-0.01em] text-[#991B1B]">
                        {person.first_name} {person.last_name}
                      </p>
                      <p className="tabular-nums shrink-0 text-right text-[16px] font-semibold text-[#DC2626]">
                        {formatPeso(person.unpaid_balance)}
                      </p>
                    </div>
                    <p className="tabular-nums mt-0.5 truncate text-[13px] font-normal text-[#57534E]">
                      {getDebtMetaLine(person)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    settleFlaggedDebt(person.id);
                    setActionBanner(
                      `Settled ${formatPeso(person.unpaid_balance)} debt for ${person.first_name} ${person.last_name}. Account cleared.`
                    );
                  }}
                  className="mt-4 flex h-11 min-h-[44px] w-full items-center justify-center rounded-full bg-[#1C1917] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
                >
                  Settle Debt
                </button>
              </div>
            ))
          )}
        </section>
      )}

      <PageDots page={safeListPage} totalPages={totalListPages} onPageChange={goListPage} />

      {/* Move-Out Clearance Modal */}
      <Modal
        isOpen={Boolean(selectedTenant)}
        onClose={() => {
          setSelectedTenant(null);
          setConfirmArmed(false);
        }}
      >
        {selectedTenant && (
          <>
            <div className="flex items-start justify-between">
              <div>
                <p className="tabular-nums text-[12px] font-normal text-[#57534E]">
                  Bed {selectedTenant.bed_id ? bedMap.get(selectedTenant.bed_id) : '—'}
                </p>
                <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                  Move-Out
                </h3>
                <p className="text-[14px] text-[#57534E]">
                  {selectedTenant.first_name} {selectedTenant.last_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedTenant(null);
                  setConfirmArmed(false);
                }}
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
                    selectedBalance > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
                  }`}
                >
                  {formatPeso(selectedBalance)}
                </span>
              </div>

              <div className="flex items-center justify-between text-[14px]">
                <span className="text-[#57534E]">Security Deposit</span>
                <span className="tabular-nums text-right font-semibold text-[#1C1917]">
                  {formatPeso(selectedDeposit)}
                </span>
              </div>

              {selectedTenant.eviction_eligible_date && (
                <div className="text-left text-[12px] font-medium text-[#DC2626]">
                  Final Deadline:{' '}
                  <span className="tabular-nums font-semibold">
                    {formatFullShortDate(selectedTenant.eviction_eligible_date)}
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
                  disabled={caretakerLockedByDebt}
                  className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl px-5 text-[15px] font-semibold text-white transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 bg-[#1C1917] data-[armed=true]:bg-[#B45309]"
                  data-armed={confirmArmed}
                >
                  {confirmArmed
                    ? `Yes, Move Out ${selectedTenant.first_name}`
                    : 'Confirm Move-Out'}
                </button>
                {!caretakerLockedByDebt && confirmArmed && (
                  <p className="text-center text-[12px] font-medium text-[#B45309]">
                    Final check — tapping again moves {selectedTenant.first_name} out and
                    vacates the bed. This cannot be undone.
                  </p>
                )}
                {caretakerLockedByDebt && (
                  <p className="mt-2 text-center text-[12px] font-normal text-[#DC2626]">
                    Owner approval needed — boarder still owes {formatPeso(remainingDebt)}.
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
                    className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl px-5 text-[14px] font-semibold text-white transition-transform active:scale-[0.98] bg-[#DC2626] data-[armed=true]:bg-[#991B1B]"
                    data-armed={confirmArmed}
                  >
                    {confirmArmed
                      ? `Yes, Force Move Out ${selectedTenant.first_name}`
                      : 'Confirm Forced Move-Out'}
                  </button>
                  {confirmArmed && (
                    <p className="text-center text-[12px] font-medium text-[#991B1B]">
                      Final check — tapping again terminates the contract and applies the
                      deposit to unpaid bills. This cannot be undone.
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};
