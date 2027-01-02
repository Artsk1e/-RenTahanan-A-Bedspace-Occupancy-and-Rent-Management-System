import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Check,
  Plus,
  Search,
  Settings,
  Wrench,
  X,
} from 'lucide-react';
import { formatPeso } from '../components/BrandMark';
import { PageDots } from '../components/PageDots';
import { SidePagers } from '../components/SidePagers';
import { Modal } from '../components/Modal';
import { ViewSelect } from '../components/ViewSelect';
import { SignaturePad } from '../components/SignaturePad';
import { useSwipePages } from '../hooks/useSwipePages';
import { getTodayIsoDate, useApp } from '../context/AppContext';

function addSixMonths(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1 + 6, d || 1));
  return dt.toISOString().slice(0, 10);
}
import {
  Bed,
  BedStatus,
  Room,
  RoomStatus,
  RoomType,
  TenantStatus,
  UserRole,
  formatRoomType,
} from '../types/dorm';

type FloorFilter = 'ALL' | 2 | 3;
type RoomTypeFilter = 'ALL' | RoomType;
type StatusFilter = 'ALL' | BedStatus.OCCUPIED | BedStatus.VACANT | BedStatus.OVERDUE;

function getRoomStatusLabel(status: RoomStatus): string {
  switch (status) {
    case RoomStatus.ACTIVE:
      return 'Active';
    case RoomStatus.UNDER_MAINTENANCE:
      return 'Under Maintenance';
    case RoomStatus.DECOMMISSIONED:
      return 'Closed';
  }
}

interface OccupancyViewProps {
  pendingAssignPicker?: boolean;
  onConsumeAssignPicker?: () => void;
}

export const OccupancyView: React.FC<OccupancyViewProps> = ({
  pendingAssignPicker = false,
  onConsumeAssignPicker,
}) => {
  const {
    currentUser,
    rooms,
    beds,
    tenants,
    contracts,
    updateRoomStatus,
    toggleBedAvailability,
    assignBedWithContract,
    getTenantUnpaidTotal,
    setSelectedTenantForHistory,
    setActiveTab,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [floorFilter, setFloorFilter] = useState<FloorFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [roomPage, setRoomPage] = useState(1);

  const [roomControlTarget, setRoomControlTarget] = useState<Room | null>(null);
  const [roomControlError, setRoomControlError] = useState<string | null>(null);
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null);
  const [bedActionError, setBedActionError] = useState<string | null>(null);

  useEffect(() => {
    setRoomControlError(null);
  }, [roomControlTarget]);

  useEffect(() => {
    setBedActionError(null);
  }, [selectedBed]);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [viewType, setViewType] = useState<'cards' | 'table' | 'grid'>('cards');
  const [assignModalOrigin, setAssignModalOrigin] = useState<'PICKER' | 'BED_TILE'>('PICKER');
  const [bedTypeFilter, setBedTypeFilter] = useState<RoomTypeFilter>('ALL');
  const [bedFloorFilter, setBedFloorFilter] = useState<FloorFilter>('ALL');
  const [pickerRoomId, setPickerRoomId] = useState('');
  const [pickerBedId, setPickerBedId] = useState('');
  const [pickerTenantId, setPickerTenantId] = useState('');
  const [startDate, setStartDate] = useState(() => getTodayIsoDate());
  const [endDate, setEndDate] = useState(() => addSixMonths(getTodayIsoDate()));
  const [monthlyRate, setMonthlyRate] = useState(2800);
  const [advancePaid, setAdvancePaid] = useState(2800);
  const [depositPaid, setDepositPaid] = useState(2800);
  const [signatureBase64, setSignatureBase64] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);

  const isOwner = currentUser?.role === UserRole.OWNER;

  const vacantBedOptions = useMemo(() => {
    const activeRoomMap = new Map<string, Room>();
    rooms.forEach((r) => {
      if (r.status === RoomStatus.ACTIVE) {
        activeRoomMap.set(r.id, r);
      }
    });

    return beds
      .map((bed) => {
        const room = activeRoomMap.get(bed.room_id);
        if (!room || bed.status !== BedStatus.VACANT) return null;
        return { bed, room };
      })
      .filter((entry): entry is { bed: Bed; room: Room } => entry !== null)
      .sort((a, b) => {
        const roomDiff = Number(a.room.room_number) - Number(b.room.room_number);
        if (roomDiff !== 0) return roomDiff;
        return a.bed.bed_code.localeCompare(b.bed.bed_code);
      });
  }, [rooms, beds]);

  const filteredVacantRoomGroups = useMemo(() => {
    const filtered = vacantBedOptions.filter(({ room }) => {
      const matchesType = bedTypeFilter === 'ALL' || room.type === bedTypeFilter;
      const matchesFloor = bedFloorFilter === 'ALL' || room.floor_level === bedFloorFilter;
      return matchesType && matchesFloor;
    });

    const groups: Array<{ room: Room; beds: Bed[] }> = [];
    filtered.forEach(({ bed, room }) => {
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.room.id === room.id) {
        lastGroup.beds.push(bed);
      } else {
        groups.push({ room, beds: [bed] });
      }
    });
    return groups;
  }, [vacantBedOptions, bedTypeFilter, bedFloorFilter]);

  const filteredVacantBedCount = useMemo(
    () => filteredVacantRoomGroups.reduce((sum, group) => sum + group.beds.length, 0),
    [filteredVacantRoomGroups]
  );

  const tenantMap = useMemo(() => {
    const map = new Map<string, (typeof tenants)[number]>();
    tenants.forEach((t) => map.set(t.id, t));
    return map;
  }, [tenants]);

  const roomStatusMap = useMemo(() => {
    const map = new Map<string, RoomStatus>();
    rooms.forEach((r) => map.set(r.id, r.status));
    return map;
  }, [rooms]);

  const occupiedCount = beds.filter((b) => b.status === BedStatus.OCCUPIED).length;
  const vacantCount = beds.filter((b) => b.status === BedStatus.VACANT).length;
  const overdueCount = beds.filter((b) => b.status === BedStatus.OVERDUE).length;
  const unavailableCount = beds.filter(
    (b) =>
      b.status === BedStatus.UNAVAILABLE ||
      (!b.tenant_id && roomStatusMap.get(b.room_id) !== RoomStatus.ACTIVE)
  ).length;
  const totalOccupiedCount = occupiedCount + overdueCount;
  const totalBeds = beds.length;
  const occupancyPct = totalBeds > 0 ? Math.round((totalOccupiedCount / totalBeds) * 100) : 0;

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const entries = rooms
      .filter((r) => (floorFilter === 'ALL' ? true : r.floor_level === floorFilter))
      .map((room) => {
        const roomBeds = beds.filter((b) => b.room_id === room.id);
        
        // Always show all beds in the room. 
        // We will style them differently if they don't match search/status filters.
        const bedsWithMatchStatus = roomBeds.map(bed => {
            const matchesStatus = statusFilter === 'ALL' ? true : bed.status === statusFilter;
            const occupant = bed.tenant_id ? tenantMap.get(bed.tenant_id) : null;
            const occupantName = occupant ? `${occupant.first_name} ${occupant.last_name}`.toLowerCase() : '';
            const matchesSearch = !q || room.room_number.toLowerCase().includes(q) || bed.bed_code.toLowerCase().includes(q) || occupantName.includes(q);
            return { bed, isVisible: matchesStatus && matchesSearch };
        });

        // When a status filter is active, only show rooms that have at least one matching bed.
        const hasMatchingBed = bedsWithMatchStatus.some((b) => b.isVisible);
        const isRoomVisible =
          statusFilter !== 'ALL'
            ? hasMatchingBed
            : !q || room.room_number.toLowerCase().includes(q) || hasMatchingBed;

        return {
          room,
          bedsWithMatchStatus,
          isRoomVisible
        };
      })
      .filter(e => e.isRoomVisible);

    entries.sort((a, b) => Number(a.room.room_number) - Number(b.room.room_number));
    return entries;
  }, [rooms, beds, tenantMap, searchQuery, floorFilter, statusFilter]);

  // Swipe paging: 4 rooms per page, shared by grid, table and cards views.
  const ROOMS_PER_PAGE = 4;
  const totalRoomPages = Math.max(1, Math.ceil(filteredRooms.length / ROOMS_PER_PAGE));
  const safeRoomPage = Math.min(roomPage, totalRoomPages);
  const pagedRooms = filteredRooms.slice(
    (safeRoomPage - 1) * ROOMS_PER_PAGE,
    safeRoomPage * ROOMS_PER_PAGE
  );

  // Jump back to page 1 whenever the filters change.
  useEffect(() => {
    setRoomPage(1);
  }, [searchQuery, floorFilter, statusFilter]);

  const goRoomPage = (next: number) => {
    setRoomPage(next);
    window.dispatchEvent(new Event('rentahanan:scroll-top'));
  };

  const swipeRoomPages = useSwipePages(
    () => safeRoomPage < totalRoomPages && goRoomPage(safeRoomPage + 1),
    () => safeRoomPage > 1 && goRoomPage(safeRoomPage - 1)
  );

  const openPickerAssignModal = useCallback(() => {
    setSelectedBed(null);
    setAssignModalOrigin('PICKER');
    setBedTypeFilter('ALL');
    setBedFloorFilter('ALL');
    setPickerRoomId('');
    setPickerBedId('');
    setPickerTenantId('');
    setStartDate(getTodayIsoDate());
    setEndDate(addSixMonths(getTodayIsoDate()));
    setMonthlyRate(2800);
    setAdvancePaid(2800);
    setDepositPaid(2800);
    setSignatureBase64('');
    setAssignError(null);
    setAssignModalOpen(true);
  }, []);

  useEffect(() => {
    if (pendingAssignPicker) {
      openPickerAssignModal();
      onConsumeAssignPicker?.();
    }
  }, [pendingAssignPicker, openPickerAssignModal, onConsumeAssignPicker]);

  const handleSelectVacantBed = useCallback((bed: Bed, room: Room) => {
    setPickerBedId(bed.id);
    setPickerRoomId(room.id);
    setMonthlyRate(room.monthly_rate);
    setAdvancePaid(room.monthly_rate);
    setDepositPaid(room.monthly_rate);
    setAssignError(null);
  }, []);

  const openBedModal = (bed: Bed) => {
    const room = rooms.find((r) => r.id === bed.room_id);
    if (bed.status === BedStatus.VACANT && room?.status === RoomStatus.ACTIVE) {
      const rate = room.monthly_rate ?? 2800;
      setSelectedBed(null);
      setAssignModalOrigin('BED_TILE');
      setBedTypeFilter('ALL');
      setBedFloorFilter('ALL');
      setPickerRoomId(room.id);
      setPickerBedId(bed.id);
      setPickerTenantId('');
      setStartDate(getTodayIsoDate());
      setEndDate(addSixMonths(getTodayIsoDate()));
      setMonthlyRate(rate);
      setAdvancePaid(rate);
      setDepositPaid(rate);
      setSignatureBase64('');
      setAssignError(null);
      setAssignModalOpen(true);
      return;
    }

    setAssignModalOpen(false);
    setSelectedBed(bed);
  };

  const pickerRoom = useMemo(
    () => (pickerRoomId ? rooms.find((r) => r.id === pickerRoomId) ?? null : null),
    [rooms, pickerRoomId]
  );

  const pickerBed = useMemo(
    () => (pickerBedId ? beds.find((b) => b.id === pickerBedId) ?? null : null),
    [beds, pickerBedId]
  );

  // Eligible boarders: Pending (new ACTIVE signup awaiting bed) or Returning (MOVED_OUT with ₱0 unpaid).
  const activeTenantIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of contracts) {
      if (c.status === 'ACTIVE') set.add(c.tenant_id);
    }
    return set;
  }, [contracts]);

  const unassignedBoarders = useMemo(
    () =>
      tenants
        .filter(
          (t) =>
            !t.bed_id &&
            !activeTenantIds.has(t.id) &&
            (t.status === TenantStatus.ACTIVE || t.status === TenantStatus.MOVED_OUT) &&
            (t.unpaid_balance ?? 0) <= 0 &&
            getTenantUnpaidTotal(t.id) <= 0
        )
        .sort((a, b) => {
          const rankA = a.status === TenantStatus.ACTIVE ? 0 : 1;
          const rankB = b.status === TenantStatus.ACTIVE ? 0 : 1;
          if (rankA !== rankB) return rankA - rankB;
          return `${a.first_name} ${a.last_name}`.localeCompare(
            `${b.first_name} ${b.last_name}`
          );
        }),
    [tenants, activeTenantIds, getTenantUnpaidTotal]
  );

  const selectedBoarder = useMemo(
    () => unassignedBoarders.find((t) => t.id === pickerTenantId) ?? null,
    [unassignedBoarders, pickerTenantId]
  );

  const hasValidAdvance = Number.isFinite(advancePaid) && advancePaid >= 0;
  const hasValidDeposit = Number.isFinite(depositPaid) && depositPaid >= 0;

  const canConfirmAssignment = Boolean(
    pickerBed &&
      pickerBed.status === BedStatus.VACANT &&
      pickerRoom?.status === RoomStatus.ACTIVE &&
      pickerTenantId &&
      selectedBoarder &&
      startDate &&
      Number.isFinite(monthlyRate) &&
      monthlyRate > 0 &&
      hasValidAdvance &&
      hasValidDeposit &&
      signatureBase64
  );

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickerBed || pickerBed.status !== BedStatus.VACANT || !selectedBoarder) return;
    setAssignError(null);

    const res = await assignBedWithContract({
      bed_id: pickerBed.id,
      mode: 'PENDING',
      tenant_id: selectedBoarder.id,
      start_date: startDate,
      end_date: endDate || addSixMonths(startDate),
      monthly_rate: Number(monthlyRate),
      advance_rent_paid: Number(advancePaid),
      deposit_paid: Number(depositPaid),
      signature_base64: signatureBase64,
    });

    if (!res.ok) {
      setAssignError(res.error ?? 'Could not complete bed assignment.');
      return;
    }

    setPickerTenantId('');
    setAssignModalOpen(false);
  };

  const selectedRoom = selectedBed
    ? rooms.find((r) => r.id === selectedBed.room_id) ?? null
    : null;
  const selectedTenant = selectedBed?.tenant_id
    ? tenantMap.get(selectedBed.tenant_id) ?? null
    : null;
  const selectedContract = selectedBed
    ? contracts.find((c) => c.bed_id === selectedBed.id && c.status === 'ACTIVE') ?? null
    : null;
  const roomControlOccupiedCount = roomControlTarget
    ? beds.filter(
        (b) =>
          b.room_id === roomControlTarget.id &&
          (b.status === BedStatus.OCCUPIED || b.status === BedStatus.OVERDUE)
      ).length
    : 0;

  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Page Header: title + live counts + assign action + view select */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
            Occupancy
          </h1>
          <p className="mt-1 text-[13px] tabular-nums text-[#57534E]">
            {rooms.length} rooms · {totalOccupiedCount} occupied · {vacantCount} vacant
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={openPickerAssignModal}
            className="inline-flex h-11 min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#1C1917]/90 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>Assign Bed</span>
          </button>
          <ViewSelect view={viewType} onChange={setViewType} />
        </div>
      </div>

      {/* Pure Occupancy KPI Card (Static Outer Container) */}
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        {/* Top Row: Stacked Occupancy Metric */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display tabular-nums text-[28px] font-semibold leading-none tracking-[-0.02em] text-[#1C1917]">
              {occupancyPct}%
            </p>
            <p className="tabular-nums mt-1.5 text-[13px] font-normal text-[#57534E]">
              {totalOccupiedCount} of {totalBeds} beds occupied
            </p>
          </div>
          {unavailableCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E7E5E4] px-2.5 py-1 text-[12px] font-semibold tabular-nums text-[#57534E]">
              <span>{unavailableCount}</span>
              <span>Unavailable</span>
            </span>
          )}
        </div>

        {/* Occupancy Progress Bar */}
        <div className="my-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DA]">
          <div
            className="h-full rounded-full bg-[#15803D] transition-[background-color,color,transform]"
            style={{ width: `${occupancyPct}%` }}
          />
        </div>

        {/* Bottom Row: 3 Interactive Clickable Status Filter Tiles */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === BedStatus.OCCUPIED ? 'ALL' : BedStatus.OCCUPIED
              )
            }
            className={`inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border bg-[#DCFCE7] px-2 py-2.5 transition-transform active:scale-[0.98] ${
              statusFilter === BedStatus.OCCUPIED
                ? 'border-[#1C1917]'
                : 'border-transparent'
            }`}
          >
            <span className="tabular-nums text-[14px] font-semibold leading-none text-[#15803D]">
              {occupiedCount}
            </span>
            <span
              className={`whitespace-nowrap text-[12px] leading-none text-[#15803D] ${
                statusFilter === BedStatus.OCCUPIED ? 'font-semibold' : 'font-medium'
              }`}
            >
              On-Time
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === BedStatus.VACANT ? 'ALL' : BedStatus.VACANT
              )
            }
            className={`inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border bg-[#DBEAFE] px-2 py-2.5 transition-transform active:scale-[0.98] ${
              statusFilter === BedStatus.VACANT
                ? 'border-[#1C1917]'
                : 'border-transparent'
            }`}
          >
            <span className="tabular-nums text-[14px] font-semibold leading-none text-[#1D63DC]">
              {vacantCount}
            </span>
            <span
              className={`whitespace-nowrap text-[12px] leading-none text-[#1D63DC] ${
                statusFilter === BedStatus.VACANT ? 'font-semibold' : 'font-medium'
              }`}
            >
              Vacant
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === BedStatus.OVERDUE ? 'ALL' : BedStatus.OVERDUE
              )
            }
            className={`inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border bg-[#FEE2E2] px-2 py-2.5 transition-transform active:scale-[0.98] ${
              statusFilter === BedStatus.OVERDUE
                ? 'border-[#1C1917]'
                : 'border-transparent'
            }`}
          >
            <span className="tabular-nums text-[14px] font-semibold leading-none text-[#DC2626]">
              {overdueCount}
            </span>
            <span
              className={`whitespace-nowrap text-[12px] leading-none text-[#DC2626] ${
                statusFilter === BedStatus.OVERDUE ? 'font-semibold' : 'font-medium'
              }`}
            >
              Overdue
            </span>
          </button>
        </div>
      </div>

      {/* #EFE9DA Search Bar (16px input, h-11) */}
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-4 h-4 w-4 text-[#57534E]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search tenant, room, or bed..."
          aria-label="Search tenant, room, or bed"
          className="h-11 w-full rounded-xl bg-[#EFE9DA] pl-11 pr-11 text-base font-normal text-[#1C1917] placeholder:font-normal placeholder:text-[#57534E] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-0 flex h-11 w-11 items-center justify-center rounded-full text-[#57534E] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Single-Row Floor Filter Pills */}
      <div className="flex items-center gap-2">
        {(
          [
            { label: 'All', value: 'ALL' },
            { label: '2nd Floor', value: 2 },
            { label: '3rd Floor', value: 3 },
          ] as const
        ).map((item) => {
          const active = floorFilter === item.value;
          return (
            <button
              key={String(item.value)}
              type="button"
              onClick={() => setFloorFilter(item.value)}
              className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] transition-colors ${
                active
                  ? 'bg-[#EBDDB8] font-semibold text-[#1C1917]'
                  : 'bg-white font-medium text-[#57534E] shadow-xs hover:text-[#1C1917]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Room Display (Cards, Grid, or High-Density Table) */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFFFF] p-6 text-center shadow-xs">
          <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#1C1917]">
            No matching rooms or beds
          </p>
          <p className="mt-2 text-[14px] font-normal text-[#57534E]">
            Try clearing your search or adjusting floor and status filters.
          </p>
        </div>
      ) : viewType === 'table' ? (
        <div className="overflow-x-auto rounded-2xl bg-white border border-[#1C1917]/[0.06]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#1C1917]/10 text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Bed</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Occupant</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {pagedRooms.map(({ room, bedsWithMatchStatus }, roomIdx) => {
                const isRoomActive = room.status === RoomStatus.ACTIVE;
                return bedsWithMatchStatus.map(({ bed, isVisible }, bedIdx) => {
                  const occupant = bed.tenant_id ? tenantMap.get(bed.tenant_id) : null;
                  const effectiveUnavailable =
                    bed.status === BedStatus.UNAVAILABLE ||
                    (!bed.tenant_id && !isRoomActive);
                  const badgeClass = effectiveUnavailable
                    ? 'bg-[#E7E5E4] text-[#57534E]'
                    : bed.status === BedStatus.OCCUPIED
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : bed.status === BedStatus.VACANT
                    ? 'bg-[#DBEAFE] text-[#1D63DC]'
                    : 'bg-[#FEE2E2] text-[#DC2626]';
                  const badgeLabel = effectiveUnavailable
                    ? 'Unavailable'
                    : bed.status === BedStatus.OCCUPIED
                    ? 'Occupied'
                    : bed.status === BedStatus.VACANT
                    ? 'Vacant'
                    : 'Overdue';
                  return (
                    <tr
                      key={bed.id}
                      className={`hover:bg-[#F6F3EA]/50 ${!isVisible ? 'opacity-40' : ''} ${
                        bedIdx > 0 ? 'border-t border-[#1C1917]/[0.06]' : ''
                      } ${bedIdx === 0 && roomIdx > 0 ? 'border-t-2 border-[#1C1917]/[0.12]' : ''}`}
                    >
                      {bedIdx === 0 && (
                        <td
                          rowSpan={bedsWithMatchStatus.length}
                          className="px-4 py-2.5 align-top bg-[#F6F3EA]/40"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-semibold text-[#1C1917]">Rm {room.room_number}</p>
                                {!isRoomActive && (
                                  <span className="whitespace-nowrap rounded-full bg-[#E7E5E4] px-2 py-0.5 text-[10px] font-semibold text-[#57534E]">
                                    {getRoomStatusLabel(room.status)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 whitespace-nowrap text-[11px] tabular-nums text-[#57534E]">
                                Floor {room.floor_level} · {formatPeso(room.monthly_rate)}/mo
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setRoomControlTarget(room)}
                              aria-label={`Manage Room ${room.room_number} status`}
                              title={`Manage Room ${room.room_number} status`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#57534E] shadow-xs transition-colors hover:bg-[#EBDDB8] hover:text-[#1C1917]"
                            >
                              <Settings className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-2.5 font-semibold">Bed {bed.bed_code}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                        >
                          {badgeLabel}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[#1C1917]">
                        {occupant ? (
                          `${occupant.first_name} ${occupant.last_name}`
                        ) : (
                          <span className="text-[#57534E]">
                            {effectiveUnavailable ? 'Unavailable' : 'Vacant'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openBedModal(bed)}
                          className="text-[12px] font-semibold text-[#1D63DC] hover:underline"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      ) : viewType === 'cards' ? (
        <div
          key={safeRoomPage}
          className={`relative flex flex-col gap-4 ${
            swipeRoomPages.direction === 'prev' ? 'anim-page-prev' : 'anim-page-next'
          }`}
          {...swipeRoomPages.handlers}
        >
          <SidePagers
            onPrev={() => goRoomPage(safeRoomPage - 1)}
            onNext={() => goRoomPage(safeRoomPage + 1)}
            canPrev={safeRoomPage > 1}
            canNext={safeRoomPage < totalRoomPages}
          />
          {pagedRooms.map(({ room, bedsWithMatchStatus }) => {
            const isRoomActive = room.status === RoomStatus.ACTIVE;
            return (
              <section
                key={room.id}
                className={`rounded-2xl bg-[#FFFFFF] p-4 shadow-xs ${
                  !isRoomActive ? 'border border-[#E7E5E4]' : ''
                }`}
              >
                {/* Room Card Header Row 1 */}
                <div className="flex items-center justify-between gap-2">
                  <h2 className="tabular-nums whitespace-nowrap text-[17px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                    Room {room.room_number}
                  </h2>

                  <div className="flex shrink-0 items-center gap-2">
                    <p className="tabular-nums text-[15px] font-semibold text-[#1C1917]">
                      {formatPeso(room.monthly_rate)}/mo
                    </p>
                    <button
                      type="button"
                      onClick={() => setRoomControlTarget(room)}
                      aria-label={`Manage Room ${room.room_number} status`}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F3EA] text-[#57534E] transition-colors hover:bg-[#EBDDB8] hover:text-[#1C1917]"
                    >
                      <Settings className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Room Card Metadata Row 2 */}
                <div className="mt-1 mb-3 flex items-center justify-between gap-2">
                  <p className="tabular-nums text-[13px] font-normal text-[#57534E]">
                    {room.type ? formatRoomType(room.type) : room.type} ({room.capacity} {room.capacity === 1 ? 'bed' : 'beds'}) · Floor{' '}
                    {room.floor_level}
                  </p>
                  {!isRoomActive && (
                    <span className="whitespace-nowrap rounded-full bg-[#F3F2EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#57534E]">
                      {getRoomStatusLabel(room.status)}
                    </span>
                  )}
                </div>

                {/* 2-Column Grid of Pastel Square Bed Tiles (wider frames get more columns) */}
                <div className="grid grid-cols-2 gap-2 @4xl:grid-cols-4">
                  {bedsWithMatchStatus.map(({ bed, isVisible }) => {
                    const occupant = bed.tenant_id ? tenantMap.get(bed.tenant_id) : null;

                    const effectiveUnavailable =
                      bed.status === BedStatus.UNAVAILABLE ||
                      (!bed.tenant_id && !isRoomActive);

                    const tileStyles = effectiveUnavailable
                      ? 'bg-[#F3F2EE] text-[#78716C]'
                      : bed.status === BedStatus.OCCUPIED
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : bed.status === BedStatus.VACANT
                      ? 'bg-[#DBEAFE] text-[#1D63DC]'
                      : 'bg-[#FEE2E2] text-[#DC2626]';

                    const iconColor = effectiveUnavailable
                      ? 'text-[#78716C]'
                      : bed.status === BedStatus.OCCUPIED
                      ? 'text-[#15803D]'
                      : bed.status === BedStatus.VACANT
                      ? 'text-[#1D63DC]'
                      : 'text-[#DC2626]';

                    return (
                      <button
                        key={bed.id}
                        type="button"
                        onClick={() => openBedModal(bed)}
                        className={`relative flex h-24 flex-col justify-between rounded-xl p-3 text-left transition-transform active:scale-[0.98] ${tileStyles} ${
                          !isVisible ? 'opacity-40' : ''
                        }`}
                      >
                        <div className="flex w-full items-start justify-end">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-full bg-[#FFFFFF] shadow-xs ${iconColor}`}
                          >
                            {effectiveUnavailable ? (
                              <Ban className="h-4 w-4" />
                            ) : bed.status === BedStatus.OCCUPIED ? (
                              <Check className="h-4 w-4 stroke-[2.5]" />
                            ) : bed.status === BedStatus.VACANT ? (
                              <Plus className="h-4 w-4 stroke-[2.5]" />
                            ) : (
                              <AlertCircle className="h-4 w-4 stroke-[2.5]" />
                            )}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <p className="tabular-nums text-[15px] font-semibold leading-tight text-[#1C1917]">
                            {bed.bed_code}
                          </p>
                          <p
                            className={`mt-0.5 truncate text-[13px] ${
                              effectiveUnavailable || !occupant
                                ? 'font-normal text-[#57534E]'
                                : 'font-semibold text-[#1C1917]'
                            }`}
                          >
                            {effectiveUnavailable
                              ? 'Unavailable'
                              : occupant
                              ? `${occupant.first_name} ${occupant.last_name}`
                              : 'Vacant'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div
          key={safeRoomPage}
          className={`relative flex flex-col gap-2 ${
            swipeRoomPages.direction === 'prev' ? 'anim-page-prev' : 'anim-page-next'
          }`}
          {...swipeRoomPages.handlers}
        >
          <SidePagers
            onPrev={() => goRoomPage(safeRoomPage - 1)}
            onNext={() => goRoomPage(safeRoomPage + 1)}
            canPrev={safeRoomPage > 1}
            canNext={safeRoomPage < totalRoomPages}
          />
          {pagedRooms.map(({ room, bedsWithMatchStatus }) => {
            const isRoomActive = room.status === RoomStatus.ACTIVE;
            return (
              <section
                key={room.id}
                className={`rounded-2xl bg-[#FFFFFF] border overflow-hidden ${
                  !isRoomActive ? 'border-[#E7E5E4]' : 'border-[#1C1917]/[0.06]'
                }`}
              >
                {/* Room Header */}
                <div className="px-4 py-3 flex items-center justify-between gap-2 bg-[#F6F3EA]/30 border-b border-[#1C1917]/[0.06]">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h2 className="text-[14px] font-semibold text-[#1C1917]">
                      Room {room.room_number}{' '}
                      <span className="tabular-nums text-[12px] font-normal text-[#57534E]">
                        · Floor {room.floor_level} · {formatPeso(room.monthly_rate)}/mo
                      </span>
                    </h2>
                    {!isRoomActive && (
                      <span className="whitespace-nowrap rounded-full bg-[#E7E5E4] px-2.5 py-0.5 text-[11px] font-semibold text-[#57534E]">
                        {getRoomStatusLabel(room.status)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoomControlTarget(room)}
                    aria-label={`Manage Room ${room.room_number}`}
                    className="shrink-0 text-[12px] font-medium text-[#1D63DC] hover:underline"
                  >
                    Manage
                  </button>
                </div>

                {/* Bed Slots */}
                <div className="divide-y divide-[#1C1917]/[0.06]">
                  {bedsWithMatchStatus.map(({ bed, isVisible }) => {
                    const occupant = bed.tenant_id ? tenantMap.get(bed.tenant_id) : null;
                    const effectiveUnavailable =
                      bed.status === BedStatus.UNAVAILABLE ||
                      (!bed.tenant_id && !isRoomActive);
                    const badgeClass = effectiveUnavailable
                      ? 'bg-[#E7E5E4] text-[#57534E]'
                      : bed.status === BedStatus.OCCUPIED
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : bed.status === BedStatus.VACANT
                      ? 'bg-[#DBEAFE] text-[#1D63DC]'
                      : 'bg-[#FEE2E2] text-[#DC2626]';
                    const badgeLabel = effectiveUnavailable
                      ? 'Unavailable'
                      : bed.status === BedStatus.OCCUPIED
                      ? 'Occupied'
                      : bed.status === BedStatus.VACANT
                      ? 'Vacant'
                      : 'Overdue';

                    return (
                      <button
                        key={bed.id}
                        type="button"
                        onClick={() => openBedModal(bed)}
                        className={`flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left hover:bg-[#F6F3EA]/50 ${
                          !isVisible ? 'opacity-40' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-12 tabular-nums text-[13px] font-semibold text-[#1C1917]">
                            Bed {bed.bed_code}
                          </span>
                          {occupant ? (
                            <span className="text-[13px] text-[#1C1917]">
                              {occupant.first_name} {occupant.last_name}
                            </span>
                          ) : (
                            <span className="text-[13px] text-[#57534E]">
                              {effectiveUnavailable ? 'Unavailable' : 'Vacant'}
                            </span>
                          )}
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                        >
                          {badgeLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <PageDots page={safeRoomPage} totalPages={totalRoomPages} onPageChange={goRoomPage} />

      {/* Room Status Control Modal */}
      <Modal
        isOpen={Boolean(roomControlTarget)}
        onClose={() => setRoomControlTarget(null)}
        panelClass="w-full max-w-[390px] rounded-t-3xl bg-[#FFFFFF] p-5 shadow-2xl sm:rounded-2xl"
      >
        {roomControlTarget && (
          <>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[12px] font-normal text-[#57534E]">
                  {formatRoomType(roomControlTarget.type)} ({roomControlTarget.capacity}{' '}
                  {roomControlTarget.capacity === 1 ? 'bed' : 'beds'}) · Floor{' '}
                  {roomControlTarget.floor_level}
                </p>
                <h3 className="font-display tabular-nums text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                  Room {roomControlTarget.room_number} Status
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRoomControlTarget(null)}
                aria-label="Close room status controls"
                className="flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {roomControlOccupiedCount > 0 && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>
                  Room {roomControlTarget.room_number} has {roomControlOccupiedCount} occupied{' '}
                  {roomControlOccupiedCount === 1 ? 'bed' : 'beds'}. Move out or reassign boarders
                  before changing status away from Active.
                </span>
              </div>
            )}

            {roomControlError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                <span>{roomControlError}</span>
              </div>
            )}

            <div className="mt-4 space-y-2">
              {(isOwner
                ? [
                    {
                      status: RoomStatus.ACTIVE,
                      label: 'Active',
                      desc: 'Open for boarders',
                    },
                    {
                      status: RoomStatus.UNDER_MAINTENANCE,
                      label: 'Under Maintenance',
                      desc: 'Closed for repairs',
                    },
                    {
                      status: RoomStatus.DECOMMISSIONED,
                      label: 'Closed',
                      desc: 'Room not in use',
                    },
                  ]
                : [
                    {
                      status: RoomStatus.ACTIVE,
                      label: 'Active',
                      desc: 'Open for boarders',
                    },
                    {
                      status: RoomStatus.UNDER_MAINTENANCE,
                      label: 'Under Maintenance',
                      desc: 'Temporarily closed for maintenance',
                    },
                  ]
              ).map((opt) => {
                const selected = roomControlTarget.status === opt.status;
                const isBlocked =
                  opt.status !== RoomStatus.ACTIVE && roomControlOccupiedCount > 0;
                return (
                  <button
                    key={opt.status}
                    type="button"
                    disabled={isBlocked}
                    onClick={async () => {
                      if (isBlocked) return;
                      setRoomControlError(null);
                      const res = await updateRoomStatus(roomControlTarget.id, opt.status);
                      if (!res.ok) {
                        setRoomControlError(res.error ?? 'Could not update room status.');
                        return;
                      }
                      setRoomControlTarget(null);
                    }}
                    className={`flex min-h-[56px] w-full items-center justify-between rounded-xl px-4 py-3 text-left transition-colors ${
                      selected
                        ? 'bg-[#EBDDB8]'
                        : isBlocked
                        ? 'cursor-not-allowed bg-[#F6F3EA]/60 opacity-50'
                        : 'bg-[#F6F3EA] hover:bg-[#EFE9DA]'
                    }`}
                  >
                    <div>
                      <p className="text-[14px] font-semibold text-[#1C1917]">{opt.label}</p>
                      <p className="text-[12px] text-[#57534E]">
                        {isBlocked ? 'Requires all beds vacant first' : opt.desc}
                      </p>
                    </div>
                    {selected && <Check className="h-5 w-5 shrink-0 text-[#1C1917]" />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </Modal>

      {/* Unified ERD-Compliant Assign Bed Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        panelClass="flex max-h-[90dvh] w-full max-w-[390px] sm:max-w-[520px] flex-col overflow-hidden rounded-t-3xl bg-[#FFFFFF] shadow-2xl sm:rounded-2xl"
      >
            {/* Fixed Modal Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#1C1917]/[0.06] px-5 pt-5 pb-3.5">
              <div className="min-w-0">
                <p className="text-[13px] font-normal text-[#57534E]">
                  {pickerRoom
                    ? `Room ${pickerRoom.room_number} · ${formatRoomType(pickerRoom.type)} (${pickerRoom.capacity} ${pickerRoom.capacity === 1 ? 'bed' : 'beds'}) · Floor ${pickerRoom.floor_level}`
                    : 'New Boarder Check-In'}
                </p>
                <h3 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#1C1917]">
                  Assign Bed
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                aria-label="Close modal"
                className="flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917] transition-colors hover:bg-[#EBDDB8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="flex min-h-0 flex-1 flex-col">
              {/* Scrollable Form Content */}
              <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-5 pt-4 pb-6">
                {assignError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-4 text-left text-[13px] font-medium text-[#991B1B]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                    <span>{assignError}</span>
                  </div>
                )}

                {/* Section 1 — Bed Selection / Bed Assignment */}
                <section className="rounded-2xl bg-[#F6F3EA]/80 border border-[#1C1917]/[0.08] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#1C1917]/[0.06] pb-2">
                    <h4 className="text-[13px] font-bold uppercase tracking-[0.04em] text-[#1C1917]">
                      {assignModalOrigin === 'PICKER' ? 'Bed Selection' : 'Bed Assignment'}
                    </h4>
                    {assignModalOrigin === 'PICKER' && (
                      <span className="tabular-nums text-[12px] font-medium text-[#57534E]">
                        {filteredVacantBedCount}{' '}
                        {filteredVacantBedCount === 1 ? 'vacant bed' : 'vacant beds'}
                      </span>
                    )}
                  </div>

                  {assignModalOrigin === 'PICKER' ? (
                    <div className="space-y-3">
                      {/* Horizontal Filter Chips: Room Type & Floor */}
                      <div className="space-y-2.5">
                        <div className="space-y-1.5">
                          <span className="block text-[12px] font-medium text-[#57534E]">
                            Room Type
                          </span>
                          <div
                            role="group"
                            aria-label="Filter vacant beds by room type"
                            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
                          >
                            {(
                              [
                                { label: 'All', value: 'ALL' },
                                { label: 'Single', value: RoomType.SINGLE },
                                { label: 'Double', value: RoomType.DOUBLE },
                                { label: 'Quad', value: RoomType.QUAD },
                              ] as const
                            ).map((chip) => {
                              const active = bedTypeFilter === chip.value;
                              return (
                                <button
                                  key={chip.value}
                                  type="button"
                                  onClick={() => setBedTypeFilter(chip.value)}
                                  aria-pressed={active}
                                  className={`h-10 min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[13px] transition-colors ${
                                    active
                                      ? 'bg-[#EBDDB8] font-semibold text-[#1C1917] ring-1 ring-[#1C1917]/20'
                                      : 'bg-white border border-[#1C1917]/12 font-medium text-[#57534E] hover:bg-[#EFE9DA] hover:text-[#1C1917]'
                                  }`}
                                >
                                  {chip.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className="block text-[12px] font-medium text-[#57534E]">
                            Floor
                          </span>
                          <div
                            role="group"
                            aria-label="Filter vacant beds by floor"
                            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
                          >
                            {(
                              [
                                { label: 'All', value: 'ALL' },
                                { label: '2nd Floor', value: 2 },
                                { label: '3rd Floor', value: 3 },
                              ] as const
                            ).map((chip) => {
                              const active = bedFloorFilter === chip.value;
                              return (
                                <button
                                  key={String(chip.value)}
                                  type="button"
                                  onClick={() => setBedFloorFilter(chip.value)}
                                  aria-pressed={active}
                                  className={`h-10 min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[13px] transition-colors ${
                                    active
                                      ? 'bg-[#EBDDB8] font-semibold text-[#1C1917] ring-1 ring-[#1C1917]/20'
                                      : 'bg-white border border-[#1C1917]/12 font-medium text-[#57534E] hover:bg-[#EFE9DA] hover:text-[#1C1917]'
                                  }`}
                                >
                                  {chip.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Room-Grouped Vacant Bed Selector */}
                      <div className="no-scrollbar max-h-[244px] space-y-2.5 overflow-y-auto rounded-xl border border-[#1C1917]/[0.08] bg-[#EFE9DA]/50 p-2.5">
                        {vacantBedOptions.length === 0 ? (
                          <div className="rounded-xl bg-white border border-[#1C1917]/[0.08] px-4 py-5 text-center">
                            <p className="text-[14px] font-semibold text-[#1C1917]">
                              No vacant beds available
                            </p>
                            <p className="mt-1 text-[12px] text-[#57534E]">
                              All active dormitory beds are currently occupied or unavailable.
                            </p>
                          </div>
                        ) : filteredVacantRoomGroups.length === 0 ? (
                          <div className="rounded-xl bg-white border border-[#1C1917]/[0.08] px-4 py-5 text-center">
                            <p className="text-[14px] font-semibold text-[#1C1917]">
                              No matching vacant beds
                            </p>
                            <p className="mt-1 text-[12px] text-[#57534E]">
                              Try switching room type or floor filters.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setBedTypeFilter('ALL');
                                setBedFloorFilter('ALL');
                              }}
                              className="mt-3 inline-flex h-10 min-h-[40px] items-center justify-center rounded-full bg-[#EBDDB8] px-4 text-[13px] font-semibold text-[#1C1917] transition-colors hover:bg-[#E0CE9E]"
                            >
                              Reset Filters
                            </button>
                          </div>
                        ) : (
                          filteredVacantRoomGroups.map(({ room, beds: roomVacantBeds }) => {
                            const roomHasSelected = roomVacantBeds.some(
                              (b) => b.id === pickerBedId
                            );
                            return (
                              <div
                                key={room.id}
                                className={`rounded-xl bg-white p-3 transition-shadow ${
                                  roomHasSelected
                                    ? 'border border-[#1C1917]/25 shadow-sm'
                                    : 'border border-[#1C1917]/[0.08] shadow-xs'
                                }`}
                              >
                                <div className="mb-2 flex items-baseline justify-between gap-2">
                                  <p className="tabular-nums min-w-0 text-[13px] font-semibold leading-snug text-[#1C1917]">
                                    Room {room.room_number} · {formatRoomType(room.type)} —{' '}
                                    {formatPeso(room.monthly_rate)}/mo
                                  </p>
                                  <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[#57534E]">
                                    {room.floor_level === 2 ? '2nd Flr' : '3rd Flr'}
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  {roomVacantBeds.map((bed) => {
                                    const isSelected = pickerBedId === bed.id;
                                    return (
                                      <button
                                        key={bed.id}
                                        type="button"
                                        onClick={() => handleSelectVacantBed(bed, room)}
                                        aria-pressed={isSelected}
                                        className={`flex min-h-[44px] w-full items-center justify-between gap-1.5 rounded-xl px-3 py-2 text-left transition-[background-color,color,transform] active:scale-[0.98] ${
                                          isSelected
                                            ? 'bg-[#1C1917] text-white shadow-sm'
                                            : 'bg-[#F6F3EA] border border-[#1C1917]/[0.08] text-[#1C1917] hover:bg-[#EBDDB8]'
                                        }`}
                                      >
                                        <span className="tabular-nums truncate text-[13px] font-semibold">
                                          Bed {bed.bed_code}
                                        </span>
                                        {isSelected && (
                                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EBDDB8] text-[#1C1917]">
                                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  ) : (
                    pickerRoom &&
                    pickerBed && (
                      <div className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#1C1917]/12 p-3.5">
                        <div className="min-w-0">
                          <p className="font-display tabular-nums text-[16px] font-semibold text-[#1C1917]">
                            Bed {pickerBed.bed_code}
                          </p>
                          <p className="tabular-nums text-[13px] font-normal text-[#57534E]">
                            Room {pickerRoom.room_number} · {formatRoomType(pickerRoom.type)} ·{' '}
                            {formatPeso(pickerRoom.monthly_rate)}/mo
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#DBEAFE] px-2.5 py-1 text-[11px] font-semibold text-[#1D63DC]">
                          Vacant
                        </span>
                      </div>
                    )
                  )}
                </section>

                {/* Section 2 — Boarder Selection */}
                <section className="rounded-2xl bg-[#F6F3EA]/80 border border-[#1C1917]/[0.08] p-4 space-y-3">
                  <div className="border-b border-[#1C1917]/[0.06] pb-2">
                    <h4 className="text-[13px] font-bold uppercase tracking-[0.04em] text-[#1C1917]">
                      Boarder Selection
                    </h4>
                  </div>

                  <div>
                    <label
                      htmlFor="assign-boarder"
                      className="mb-1.5 block text-left text-[12px] font-medium text-[#57534E]"
                    >
                      Registered Boarder
                    </label>
                    <select
                      id="assign-boarder"
                      value={pickerTenantId}
                      onChange={(e) => {
                        setPickerTenantId(e.target.value);
                        setAssignError(null);
                      }}
                      className="h-12 min-h-[48px] w-full rounded-xl bg-white border border-[#1C1917]/12 px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                    >
                      <option value="">
                        {unassignedBoarders.length
                          ? 'Select a boarder…'
                          : 'No eligible pending or returning boarders'}
                      </option>
                      {unassignedBoarders.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.first_name} {t.last_name} —{' '}
                          {t.status === TenantStatus.MOVED_OUT ? 'Returning' : 'Pending'} ·{' '}
                          {t.contact_number}
                        </option>
                      ))}
                    </select>
                  </div>
                </section>

                {/* Section 3 — Check-in & Financial Terms */}
                <section className="rounded-2xl bg-[#F6F3EA]/80 border border-[#1C1917]/[0.08] p-4 space-y-3">
                  <div className="border-b border-[#1C1917]/[0.06] pb-2">
                    <h4 className="text-[13px] font-bold uppercase tracking-[0.04em] text-[#1C1917]">
                      Check-in and Financial Terms
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contract-checkin-date"
                        className="mb-1.5 block text-left text-[12px] font-medium text-[#57534E]"
                      >
                        Check-in Date
                      </label>
                      <input
                        id="contract-checkin-date"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-white border border-[#1C1917]/12 px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contract-end-date"
                        className="mb-1.5 block text-left text-[12px] font-medium text-[#57534E]"
                      >
                        Contract End Date (Optional)
                      </label>
                      <input
                        id="contract-end-date"
                        type="date"
                        min={startDate || undefined}
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-white border border-[#1C1917]/12 px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contract-monthly-rate"
                      className="mb-1.5 block text-left text-[12px] font-medium text-[#57534E]"
                    >
                      Monthly Rate (₱)
                    </label>
                    <input
                      id="contract-monthly-rate"
                      type="number"
                      min={1}
                      value={monthlyRate}
                      onChange={(e) => setMonthlyRate(Number(e.target.value))}
                      className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-white border border-[#1C1917]/12 px-4 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="contract-advance"
                        className="mb-1.5 block text-left text-[12px] font-medium text-[#57534E]"
                      >
                        Advance Rent (₱)
                      </label>
                      <input
                        id="contract-advance"
                        type="number"
                        min={0}
                        value={advancePaid}
                        onChange={(e) => setAdvancePaid(Number(e.target.value))}
                        className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-white border border-[#1C1917]/12 px-3 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="contract-deposit"
                        className="mb-1.5 block text-left text-[12px] font-medium text-[#57534E]"
                      >
                        Security Deposit (₱)
                      </label>
                      <input
                        id="contract-deposit"
                        type="number"
                        min={0}
                        value={depositPaid}
                        onChange={(e) => setDepositPaid(Number(e.target.value))}
                        className="tabular-nums h-12 min-h-[48px] w-full rounded-xl bg-white border border-[#1C1917]/12 px-3 text-base text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1C1917]"
                      />
                    </div>
                  </div>
                  {(!Number.isFinite(monthlyRate) || monthlyRate <= 0) && (
                    <p role="alert" className="text-[12px] font-medium text-[#DC2626]">
                      Monthly rate must be greater than ₱0.
                    </p>
                  )}
                  {(!hasValidAdvance || !hasValidDeposit) && (
                    <p role="alert" className="text-[12px] font-medium text-[#DC2626]">
                      Advance and deposit amounts must be ₱0 or greater.
                    </p>
                  )}
                </section>

                {/* Section 4 — Tenant Signature */}
                <section className="rounded-2xl bg-[#F6F3EA]/80 border border-[#1C1917]/[0.08] p-4 space-y-3">
                  <div className="border-b border-[#1C1917]/[0.06] pb-2">
                    <h4 className="text-[13px] font-bold uppercase tracking-[0.04em] text-[#1C1917]">
                      Tenant Signature
                    </h4>
                  </div>
                  <div className="rounded-xl bg-white border border-[#1C1917]/12 p-3">
                    <SignaturePad value={signatureBase64} onChange={setSignatureBase64} />
                  </div>
                </section>
              </div>

              {/* Sticky Bottom Summary Bar & Actions */}
              <div className="relative z-10 shrink-0 space-y-2.5 border-t border-[#1C1917]/[0.08] bg-[#FFFFFF] px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(28,25,23,0.06)]">
                {pickerRoom && pickerBed ? (
                  <div className="rounded-xl bg-[#EFE9DA] px-3.5 py-2.5 text-left">
                    <p className="tabular-nums text-[12.5px] leading-snug text-[#1C1917]">
                      <span className="font-semibold text-[#57534E]">Selected: </span>
                      <span className="font-semibold">Bed {pickerBed.bed_code}</span>
                      {' · '}
                      Room {pickerRoom.room_number} ({formatRoomType(pickerRoom.type)}) —{' '}
                      <span className="font-semibold">
                        {formatPeso(pickerRoom.monthly_rate)}/mo
                      </span>
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F6F3EA] px-3.5 py-2.5 text-left">
                    <p className="text-[12.5px] font-medium text-[#57534E]">
                      No bed selected — tap a vacant bed above to continue.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!canConfirmAssignment}
                  className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-full bg-[#1C1917] px-5 text-[15px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Confirm Assignment
                </button>
                {assignModalOrigin === 'BED_TILE' && pickerBed && (
                  <button
                    type="button"
                    onClick={async () => {
                      setAssignError(null);
                      const res = await toggleBedAvailability(pickerBed.id);
                      if (!res.ok) {
                        setAssignError(res.error ?? 'Could not update bed availability.');
                        return;
                      }
                      setAssignModalOpen(false);
                    }}
                    className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-full border border-[#1C1917]/20 bg-white px-4 text-[14px] font-semibold text-[#57534E] transition-colors hover:bg-[#F3F2EE]"
                  >
                    Mark Bed Unavailable
                  </button>
                )}
              </div>
            </form>
      </Modal>

      {/* Selected Occupied / Overdue / Unavailable Bed Modal */}
      <Modal
        isOpen={Boolean(selectedBed && selectedRoom)}
        onClose={() => setSelectedBed(null)}
        panelClass="no-scrollbar max-h-[90dvh] w-full max-w-[390px] overflow-y-auto rounded-t-3xl bg-[#FFFFFF] p-5 shadow-2xl sm:rounded-2xl anim-scale-in"
      >
        {selectedBed && selectedRoom && (
          <>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[12px] font-normal text-[#57534E]">
                  Room {selectedRoom.room_number} · {formatRoomType(selectedRoom.type)} ({selectedRoom.capacity}{' '}
                  {selectedRoom.capacity === 1 ? 'bed' : 'beds'}) · Floor{' '}
                  {selectedRoom.floor_level}
                </p>
                <h3 className="font-display tabular-nums text-[22px] font-semibold tracking-[-0.02em] text-[#1C1917]">
                  Bed {selectedBed.bed_code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBed(null)}
                aria-label="Close modal"
                className="flex h-12 min-h-[48px] w-12 min-w-[48px] items-center justify-center rounded-full bg-[#EFE9DA] text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedBed.status === BedStatus.UNAVAILABLE ||
              (!selectedBed.tenant_id && selectedRoom.status !== RoomStatus.ACTIVE) ? (
              <div className="mt-4 space-y-4">
                <div className="flex items-start gap-3 rounded-xl bg-[#F3F2EE] p-4 text-left text-[#78716C]">
                  <Wrench className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="text-[15px] font-semibold text-[#1C1917]">Bed Unavailable</p>
                    <p className="mt-1 text-[14px]">
                      {selectedRoom.status !== RoomStatus.ACTIVE
                        ? `Room ${selectedRoom.room_number} is currently ${getRoomStatusLabel(selectedRoom.status)}.`
                        : 'This bed is manually marked unavailable for assignment.'}
                    </p>
                  </div>
                </div>
                {bedActionError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl bg-[#FEE2E2] p-3.5 text-left text-[13px] font-medium text-[#991B1B]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                    <span>{bedActionError}</span>
                  </div>
                )}
                {selectedRoom.status === RoomStatus.ACTIVE && (
                  <button
                    type="button"
                    onClick={async () => {
                      setBedActionError(null);
                      const res = await toggleBedAvailability(selectedBed.id);
                      if (!res.ok) {
                        setBedActionError(res.error ?? 'Could not update bed availability.');
                        return;
                      }
                      setSelectedBed(null);
                    }}
                    className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1C1917] px-5 text-[15px] font-semibold text-[#FFFFFF]"
                  >
                    Restore Bed to Vacant
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="space-y-2 rounded-xl bg-[#F6F3EA] p-4 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-normal text-[#57534E]">Occupant</span>
                    <span
                      className={`rounded-full px-3 py-0.5 text-[12px] font-semibold ${
                        selectedBed.status === BedStatus.OVERDUE
                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                          : 'bg-[#DCFCE7] text-[#15803D]'
                      }`}
                    >
                      {selectedBed.status}
                    </span>
                  </div>
                  <p className="text-[17px] font-semibold tracking-[-0.01em] text-[#1C1917]">
                    {selectedTenant?.first_name} {selectedTenant?.last_name}
                  </p>
                  <p className="tabular-nums text-[14px] text-[#57534E]">
                    Contact: {selectedTenant?.contact_number}
                  </p>
                  <p className="text-[14px] text-[#57534E]">
                    Emergency: {selectedTenant?.emergency_contact}
                  </p>
                  {selectedContract && (
                    <div className="mt-2 border-t border-[#1C1917]/[0.06] pt-2 text-[12px] font-normal text-[#57534E]">
                      <p className="tabular-nums">
                        Contract: {selectedContract.start_date}
                        {selectedContract.end_date ? ` – ${selectedContract.end_date}` : ' (Ongoing)'}
                      </p>
                      <p className="tabular-nums mt-1">
                        Advance: {formatPeso(selectedContract.advance_rent_paid)} · Deposit:{' '}
                        {formatPeso(selectedContract.deposit_paid)}
                      </p>
                      {selectedContract.signature_base64 && (
                        <div className="mt-2">
                          <p className="mb-1 text-[12px] font-normal text-[#57534E]">
                            Signed Contract Signature
                          </p>
                          <img
                            src={selectedContract.signature_base64}
                            alt="Tenant contract signature"
                            className="h-14 rounded-xl bg-[#FFFFFF] p-1 shadow-xs"
                          />
                        </div>
                      )}
                    </div>
                  )}
                  {selectedTenant && selectedTenant.unpaid_balance > 0 && (
                    <p className="tabular-nums pt-1 text-[14px] font-semibold text-[#DC2626]">
                      Unpaid Balance: {formatPeso(selectedTenant.unpaid_balance)}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  {selectedBed.status === BedStatus.OVERDUE && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBed(null);
                        setActiveTab('Billing');
                      }}
                      className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1C1917] px-5 text-[15px] font-semibold text-[#FFFFFF] transition-transform active:scale-[0.98]"
                    >
                      Go to Billing to Settle
                    </button>
                  )}

                  {selectedTenant && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTenantForHistory(selectedTenant);
                        setSelectedBed(null);
                        setActiveTab('Boarders');
                      }}
                      className="flex h-12 min-h-[48px] w-full items-center justify-center rounded-xl bg-[#EFE9DA] px-5 text-[14px] font-semibold text-[#1C1917] transition-colors hover:bg-[#EBDDB8] active:scale-[0.98]"
                    >
                      View Tenant History and Ledger
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
};
