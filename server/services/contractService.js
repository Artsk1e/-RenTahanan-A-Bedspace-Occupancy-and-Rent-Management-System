// server/services/contractService.js
// Contract business logic: lifecycle, termination, billing coordination (pure ERD + RLS)

const {
    ContractRepository,
    TenantRepository,
    BedRepository,
    RoomRepository,
    BillingRepository,
    NotificationRepository
} = require('../repositories');
const { withRls, applyRlsContext, resolveTenantIdForUser } = require('../utils/transaction');

function addMonthsIso(dateStr, months) {
    const d = new Date(`${dateStr}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + months);
    return d.toISOString().slice(0, 10);
}

class ContractService {
    constructor(pool) {
        this.contractRepo = new ContractRepository(pool);
        this.tenantRepo = new TenantRepository(pool);
        this.bedRepo = new BedRepository(pool);
        this.roomRepo = new RoomRepository(pool);
        this.billingRepo = new BillingRepository(pool);
        this.notifRepo = new NotificationRepository(pool);
    }

    async getActiveByTenant(tenantId, userContext = {}) {
        return withRls(userContext, async (client) => {
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                if (!ownTenantId || ownTenantId !== Number(tenantId)) {
                    throw new Error('Forbidden');
                }
            }
            return this.contractRepo.findActiveByTenantId(tenantId, client);
        });
    }

    async getAllByTenant(tenantId, userContext = {}) {
        return withRls(userContext, async (client) => {
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                if (!ownTenantId || ownTenantId !== Number(tenantId)) {
                    throw new Error('Forbidden');
                }
                // Transaction-local OWNER context lets a cleared tenant read her own COMPLETED/TERMINATED history
                // even when contracts_tenant RLS restricts tenants to status = 'ACTIVE' (zero-schema pattern).
                await applyRlsContext(client, { role: 'OWNER', userId: userContext.userId });
            }
            return this.contractRepo.findByTenantId(tenantId, client);
        });
    }

    async getActiveByBed(bedId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const contract = await this.contractRepo.findActiveByBedId(bedId, client);
            if (!contract) return null;
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                if (!ownTenantId || contract.tenant_id !== ownTenantId) {
                    throw new Error('Forbidden');
                }
            }
            return contract;
        });
    }

    async getById(contractId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const contract = await this.contractRepo.findWithDetails(contractId, client);
            if (!contract) {
                throw new Error('Contract not found');
            }
            return contract;
        });
    }

    async getAllActive({ limit = 100, offset = 0, includeHistory = false } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            includeHistory
                ? this.contractRepo.findAll({ limit, offset }, client)
                : this.contractRepo.findAllActive({ limit, offset }, client)
        );
    }

    async updateActiveRatesByRoomType({ quad, double, single }, userContext = {}) {
        if (userContext.role !== 'OWNER') {
            throw new Error('Forbidden');
        }
        const q = Number(quad);
        const d = Number(double);
        const s = Number(single);
        if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(d) || d <= 0 || !Number.isFinite(s) || s <= 0) {
            throw new Error('All room rates must be positive numbers');
        }
        return withRls(userContext, (client) =>
            this.contractRepo.updateActiveRatesByRoomType({ quad: q, double: d, single: s }, client)
        );
    }

    async create({
        tenantId,
        bedId,
        monthlyRate,
        advanceRentPaid = 0,
        depositPaid = 0,
        startDate,
        endDate,
        signatureBase64 = null
    }, userContext = {}) {
        if (monthlyRate <= 0) {
            throw new Error('Monthly rate must be positive');
        }
        if (advanceRentPaid < 0 || depositPaid < 0) {
            throw new Error('Advance rent and deposit must be non-negative');
        }

        const effectiveStart = startDate || new Date().toISOString().slice(0, 10);
        const effectiveEnd = endDate || addMonthsIso(effectiveStart, 6);

        return withRls(userContext, async (client) => {
            // Canonical lock order: tenant FIRST, then bed
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant) {
                throw new Error('Tenant not found');
            }
            if (tenant.status === 'FLAGGED_DEBT') {
                throw new Error('Tenant has flagged debt and cannot be assigned until settled');
            }
            if (tenant.status !== 'ACTIVE' && tenant.status !== 'MOVED_OUT') {
                throw new Error('Tenant is not eligible for bed assignment');
            }

            const existingContract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (existingContract) {
                throw new Error('Tenant already has an active contract');
            }

            const openStatements = await this.billingRepo.findOpenByTenantId(tenantId, client);
            if (openStatements.length > 0) {
                throw new Error('Tenant has unpaid or overdue bills that must be settled before bed assignment');
            }

            const bed = await this.bedRepo.lockForAssignment(client, bedId);
            if (!bed || bed.status !== 'VACANT') {
                throw new Error('Bed not available');
            }

            const bedContract = await this.contractRepo.findActiveByBedId(bedId, client);
            if (bedContract) {
                throw new Error('Bed already has an active contract');
            }

            const room = await this.roomRepo.findById(bed.room_id, client);
            if (!room || room.status !== 'ACTIVE') {
                throw new Error('Room is not active');
            }

            if (tenant.status === 'MOVED_OUT') {
                await this.tenantRepo.updateStatus(client, tenantId, 'ACTIVE');
            }

            const contract = await this.contractRepo.create(
                {
                    tenantId,
                    bedId,
                    createdByUserId: userContext.userId || null,
                    monthlyRate,
                    advanceRentPaid,
                    depositPaid,
                    startDate: effectiveStart,
                    endDate: effectiveEnd,
                    signatureBase64,
                    status: 'ACTIVE'
                },
                client
            );

            await this.bedRepo.updateStatus(bedId, 'OCCUPIED', client);

            if (tenant.user_id) {
                await this.notifRepo.create(
                    {
                        userId: tenant.user_id,
                        title: 'Bed Assigned',
                        message: `You have been assigned to Room ${room.room_number}, Bed ${bed.bed_code} starting ${effectiveStart}.`,
                        type: 'SYSTEM',
                        linkedEntityType: 'contracts',
                        linkedEntityId: contract.contract_id
                    },
                    client
                );
            }

            return contract;
        });
    }

    async terminate(contractId, userContext = {}) {
        if (userContext.role !== 'OWNER') {
            throw new Error('Forbidden: Only the owner can terminate contracts');
        }
        return withRls(userContext, async (client) => {
            const contract = await this.contractRepo.lockForUpdate(client, contractId);
            if (!contract) {
                throw new Error('Contract not found');
            }
            if (contract.status !== 'ACTIVE') {
                throw new Error('Contract is not active');
            }

            await this.tenantRepo.lockForUpdate(client, contract.tenant_id);
            await this.bedRepo.lockForAssignment(client, contract.bed_id);

            const today = new Date().toISOString().slice(0, 10);
            const terminated = await this.contractRepo.terminate(client, contractId, today);
            await this.bedRepo.updateStatus(contract.bed_id, 'VACANT', client);

            const openStatements = await this.billingRepo.findOpenByTenantId(contract.tenant_id, client);
            const nextStatus = openStatements.length > 0 ? 'FLAGGED_DEBT' : 'MOVED_OUT';
            await this.tenantRepo.updateStatus(client, contract.tenant_id, nextStatus);

            return { ...terminated, tenantStatus: nextStatus };
        });
    }
}

module.exports = ContractService;
