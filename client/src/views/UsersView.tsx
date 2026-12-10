import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  X,
  Users as UsersIcon,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { PageDots } from '../components/PageDots';
import { SidePagers } from '../components/SidePagers';
import { useApp } from '../context/AppContext';
import { useSwipePages } from '../hooks/useSwipePages';
import { Tenant, TenantStatus, UserRole } from '../types/dorm';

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

export const UsersView: React.FC = () => {
  const {
    currentUser,
    tenants,
    beds,
    contracts,
    billingStatements,
    payments,
    getTenantUnpaidTotal,
    selectedTenantForHistory,
    setSelectedTenantForHistory,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [listPage, setListPage] = useState(1);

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

  // Swipe paging: 10 cards per page
  const LIST_PAGE_SIZE = 10;
  const totalListPages = Math.max(1, Math.ceil(activeBoarders.length / LIST_PAGE_SIZE));
  const safeListPage = Math.min(listPage, totalListPages);
  const pagedBoarders = activeBoarders.slice(
    (safeListPage - 1) * LIST_PAGE_SIZE,
    safeListPage * LIST_PAGE_SIZE
  );

  // Jump back to page 1 whenever the search changes
  useEffect(() => {
    setListPage(1);
  }, [searchQuery]);

  const goListPage = (next: number) => {
    setListPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const swipeListPages = useSwipePages(
    () => safeListPage < totalListPages && goListPage(safeListPage + 1),
    () => safeListPage > 1 && goListPage(safeListPage - 1)
  );

  const handleBoarderSelect = (tenant: Tenant) => {
    setSelectedTenantForHistory(tenant);
  };

  return (
    <div className="space-y-4 pb-28 @4xl:pb-6">
      <div className="mt-5 flex items-center justify-between">
        <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
          Users
        </h1>
        <UsersIcon className="h-6 w-6 text-[#57534E]" />
      </div>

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

      {/* Filter Pill - Single Active Boarders */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold bg-[#EBDDB8] text-[#1C1917]"
          disabled
        >
          Active Boarders ({allActiveBoarders.length})
        </button>
      </div>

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
            {searchQuery ? 'No matching active boarders.' : 'No active boarders.'}
          </div>
        ) : (
          pagedBoarders.map((boarder) => {
            const bedCode = boarder.bed_id ? bedMap.get(boarder.bed_id) ?? '—' : '—';
            const depositPaid = activeContractMap.get(boarder.id)?.deposit_paid ?? 0;
            const unpaidTotal = getTenantUnpaidTotal(boarder.id);

            return (
              <button
                key={boarder.id}
                type="button"
                onClick={() => handleBoarderSelect(boarder)}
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
                    {unpaidTotal > 0 ? formatPeso(unpaidTotal) : 'Cleared'}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </section>

      <PageDots page={safeListPage} totalPages={totalListPages} onPageChange={goListPage} />
    </div>
  );
};