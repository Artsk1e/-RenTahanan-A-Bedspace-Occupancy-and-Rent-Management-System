import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShieldCheck,
  Users as UsersIcon,
  X,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { Modal } from '../components/Modal';
import { PageDots } from '../components/PageDots';
import { SidePagers } from '../components/SidePagers';
import { useApp } from '../context/AppContext';
import { useSwipePages } from '../hooks/useSwipePages';
import { Tenant, TenantStatus, UserRole } from '../types/dorm';

type BoarderFilter = 'ALL' | 'ACTIVE' | 'PENDING' | 'FLAGGED_DEBT' | 'MOVED_OUT';

function isAssignedActive(t: Tenant): boolean {
  return t.status === TenantStatus.ACTIVE && Boolean(t.bed_id);
}

function isPendingBoarder(t: Tenant): boolean {
  return (
    t.status === TenantStatus.ACTIVE &&
    !t.bed_id
  );
}

export const UsersView: React.FC = () => {
  const {
    currentUser,
    tenants,
    beds,
    contracts,
    getTenantUnpaidTotal,
    setSelectedTenantForHistory,
    settleFlaggedDebt,
  } = useApp();

  const isOwner = currentUser?.role === UserRole.OWNER;

  const [statusFilter, setStatusFilter] = useState<BoarderFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [listPage, setListPage] = useState(1);
  const [settleTarget, setSettleTarget] = useState<Tenant | null>(null);
  const [settleError, setSettleError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    setSettleError(null);
  }, [settleTarget]);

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

  const statusCounts = useMemo(() => {
    let active = 0;
    let pending = 0;
    let flaggedDebt = 0;
    let movedOut = 0;

    tenants.forEach((t) => {
      if (isAssignedActive(t)) active += 1;
      else if (isPendingBoarder(t)) pending += 1;
      else if (t.status === TenantStatus.FLAGGED_DEBT) flaggedDebt += 1;
      else if (t.status === TenantStatus.MOVED_OUT) movedOut += 1;
    });

    return {
      ALL: tenants.length,
      ACTIVE: active,
      PENDING: pending,
      FLAGGED_DEBT: flaggedDebt,
      MOVED_OUT: movedOut,
    };
  }, [tenants]);

  const filteredBoarders = useMemo(() => {
    const byStatus = tenants.filter((t) => {
      switch (statusFilter) {
        case 'ACTIVE':
          return isAssignedActive(t);
        case 'PENDING':
          return isPendingBoarder(t);
        case 'FLAGGED_DEBT':
          return t.status === TenantStatus.FLAGGED_DEBT;
        case 'MOVED_OUT':
          return t.status === TenantStatus.MOVED_OUT;
        case 'ALL':
        default:
          return true;
      }
    });

    const q = searchQuery.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter((t) => {
      const fullName = `${t.first_name} ${t.last_name}`.toLowerCase();
      const bedCode = t.bed_id ? (bedMap.get(t.bed_id) ?? '').toLowerCase() : '';
      const contact = (t.contact_number ?? '').toLowerCase();
      return fullName.includes(q) || bedCode.includes(q) || contact.includes(q);
    });
  }, [tenants, statusFilter, bedMap, searchQuery]);

  // Swipe paging: 10 cards per page
  const LIST_PAGE_SIZE = 10;
  const totalListPages = Math.max(1, Math.ceil(filteredBoarders.length / LIST_PAGE_SIZE));
  const safeListPage = Math.min(listPage, totalListPages);
  const pagedBoarders = filteredBoarders.slice(
    (safeListPage - 1) * LIST_PAGE_SIZE,
    safeListPage * LIST_PAGE_SIZE
  );

  // Jump back to page 1 whenever search or status filter changes
  useEffect(() => {
    setListPage(1);
  }, [searchQuery, statusFilter]);

  const goListPage = (next: number) => {
    setListPage(next);
    window.dispatchEvent(new Event('rentahanan:scroll-top'));
  };

  const swipeListPages = useSwipePages(
    () => safeListPage < totalListPages && goListPage(safeListPage + 1),
    () => safeListPage > 1 && goListPage(safeListPage - 1)
  );

  const handleBoarderSelect = (tenant: Tenant) => {
    setSelectedTenantForHistory(tenant);
  };

  const handleConfirmSettleDebt = async () => {
    if (!settleTarget || !isOwner) return;
    setSettleError(null);
    const settledName = `${settleTarget.first_name} ${settleTarget.last_name}`;
    const settledAmount = settleTarget.unpaid_balance;
    const res = await settleFlaggedDebt(settleTarget.id);
    if (!res.ok) {
      setSettleError(res.error ?? 'Could not settle flagged exit debt.');
      return;
    }
    setSettleTarget(null);
    setBanner(
      `Cleared ${formatPeso(settledAmount)} exit debt for ${settledName}. Boarder is now eligible for bed assignment.`
    );
  };

  const filterTabs: { id: BoarderFilter; label: string; count: number }[] = [
    { id: 'ALL', label: 'All', count: statusCounts.ALL },
    { id: 'ACTIVE', label: 'Active', count: statusCounts.ACTIVE },
    { id: 'PENDING', label: 'Pending', count: statusCounts.PENDING },
    { id: 'FLAGGED_DEBT', label: 'Flagged Debt', count: statusCounts.FLAGGED_DEBT },
    { id: 'MOVED_OUT', label: 'Moved Out', count: statusCounts.MOVED_OUT },
  ];

  return (
    <div className="min-w-0 space-y-4 pb-4">
      <div className="mt-5 flex items-center justify-between">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Boarders
        </h1>
        <UsersIcon className="h-5 w-5 text-[#57534E]" aria-hidden="true" />
      </div>

      {banner && (
        <div className="flex items-start justify-between gap-2 rounded-2xl bg-[#DCFCE7] px-4 py-3 text-left text-[13px] font-medium text-[#15803D] shadow-xs anim-slide-down">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="flex h-11 min-h-[44px] w-11 min-w-[44px] -my-2 -mr-2 shrink-0 items-center justify-center text-[#15803D]"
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

      {/* Status Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter boarders by status"
        className="flex w-full max-w-full items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(tab.id)}
              className={`inline-flex h-10 min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[13px] transition-colors ${
                active
                  ? 'bg-[#EBDDB8] font-semibold text-[#1C1917] ring-1 ring-[#1C1917]/15'
                  : 'bg-[#FFFFFF] font-medium text-[#57534E] shadow-xs hover:text-[#1C1917]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums ml-1.5 text-[12px] opacity-80">
                ({tab.count})
              </span>
            </button>
          );
        })}
      </div>

      <section
        key={`${statusFilter}-${safeListPage}`}
        className={`relative space-y-3 ${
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
        {filteredBoarders.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFFFF] p-5 text-left text-[14px] text-[#57534E] shadow-xs">
            {searchQuery
              ? 'No matching boarders in this view.'
              : 'No boarders in this category.'}
          </div>
        ) : (
          pagedBoarders.map((boarder) => {
            const assigned = isAssignedActive(boarder);
            const pending = isPendingBoarder(boarder);
            const flagged = boarder.status === TenantStatus.FLAGGED_DEBT;
            const movedOut = boarder.status === TenantStatus.MOVED_OUT;

            const bedCode = boarder.bed_id ? bedMap.get(boarder.bed_id) ?? '—' : null;
            const depositPaid = activeContractMap.get(boarder.id)?.deposit_paid ?? 0;
            const unpaidTotal = getTenantUnpaidTotal(boarder.id);

            const statusBadge = flagged
              ? { label: 'Flagged Debt', cls: 'bg-[#FEE2E2] text-[#DC2626]' }
              : pending
              ? { label: 'Pending', cls: 'bg-[#FEF3C7] text-[#92400E]' }
              : movedOut
              ? { label: 'Moved Out', cls: 'bg-[#EFE9DA] text-[#57534E]' }
              : { label: 'Active', cls: 'bg-[#DCFCE7] text-[#15803D]' };

            return (
              <div
                key={boarder.id}
                className="rounded-2xl bg-[#FFFFFF] shadow-xs transition-colors"
              >
                <div className="flex items-center justify-between gap-3 p-4">
                  <button
                    type="button"
                    onClick={() => handleBoarderSelect(boarder)}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-3 text-left transition-transform active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                          {boarder.first_name} {boarder.last_name}
                        </p>
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <p className="tabular-nums mt-1 text-[12.5px] font-normal text-[#57534E]">
                        {assigned && bedCode
                          ? `Bed ${bedCode} · Deposit ${formatPeso(depositPaid)}`
                          : pending
                          ? `Awaiting bed assignment · ${boarder.contact_number}`
                          : flagged
                          ? boarder.flagged_reason || 'Unsettled exit balance'
                          : `Moved out · ${boarder.contact_number}`}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      {flagged ? (
                        <span className="tabular-nums text-[14px] font-semibold text-[#DC2626]">
                          {formatPeso(boarder.unpaid_balance)}
                        </span>
                      ) : assigned ? (
                        <span
                          className={`tabular-nums text-[14px] font-semibold ${
                            unpaidTotal > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
                          }`}
                        >
                          {unpaidTotal > 0 ? formatPeso(unpaidTotal) : 'Cleared'}
                        </span>
                      ) : (
                        <span className="text-[12.5px] font-medium text-[#57534E]">
                          History
                        </span>
                      )}
                    </div>
                  </button>

                  {flagged && isOwner && (
                    <button
                      type="button"
                      onClick={() => setSettleTarget(boarder)}
                      className="inline-flex h-10 min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#1C1917] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#1C1917]/90 active:scale-[0.98]"
                    >
                      Settle Debt
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      <PageDots page={safeListPage} totalPages={totalListPages} onPageChange={goListPage} />

      {/* Settle Flagged Debt Confirmation Modal — OWNER ONLY */}
      <Modal
        isOpen={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
      >
        {settleTarget && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="text-left">
                <p className="text-[12px] font-medium text-[#57534E]">
                  Exit Debt Clearance
                </p>
                <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                  Settle Flagged Debt
                </h3>
                <p className="mt-0.5 text-[14px] text-[#57534E]">
                  {settleTarget.first_name} {settleTarget.last_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                aria-label="Close settle debt modal"
                className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-xl bg-[#F6F3EA] p-4 text-left">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[13px] text-[#57534E]">Outstanding Exit Debt</span>
                <span className="font-display tabular-nums text-[20px] font-semibold text-[#DC2626]">
                  {formatPeso(settleTarget.unpaid_balance)}
                </span>
              </div>
              {settleTarget.flagged_reason && (
                <p className="border-t border-[#1C1917]/[0.06] pt-2 text-[12.5px] text-[#57534E]">
                  {settleTarget.flagged_reason}
                </p>
              )}
            </div>

            <p className="mt-3 text-left text-[13px] text-[#57534E]">
              Confirming settlement clears this boarder&apos;s flagged balance to ₱0 and
              restores eligibility to re-register or be assigned a bed.
            </p>

            {settleError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{settleError}</span>
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="flex h-12 min-h-[48px] items-center justify-center rounded-xl border border-[#1C1917]/15 bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#1C1917]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSettleDebt}
                className="flex h-12 min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-[14px] font-semibold text-white transition-transform active:scale-[0.98]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Confirm Settlement</span>
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};
