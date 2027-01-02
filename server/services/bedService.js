// server/services/bedService.js
// Bed business logic: assignment, vacancy/clearance, transfers, maintenance (pure ERD + RLS)

const {
    BedRepository,
    RoomRepository,
    TenantRepository,
    ContractRepository,
    BillingRepository,
    NotificationRepository
} = require('../repositories');
const { withRls, resolveTenantIdForUser } = require('../utils/transaction');

function addMonthsIso(dateStr, months) {
    const d = new Date(`${dateStr}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + months);
    return d.toISOString().slice(0, 10);
}

class BedService {
    constructor(pool) {
        this.bedRepo = new BedRepository(pool);
        this.roomRepo = new RoomRepository(pool);
        this.tenantRepo = new TenantRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.billingRepo = new BillingRepository(pool);
        this.notifRepo = new NotificationRepository(pool);
    }

    async getAll(userContext = {}) {
        return withRls(userContext, async (client) => {
            const beds = await this.bedRepo.findAll(client);
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                return beds.map((b) => ({
                    ...b,
                    tenant_id: b.tenant_id && b.tenant_id === ownTenantId ? b.tenant_id : null
                }));
            }
            return beds;
        });
    }

    async getVacant({ limit = 100 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.bedRepo.findVacant({ limit }, client)
        );
    }

    async getByRoom(roomId, { includeVacantOnly = false } = {}, userContext = {}) {
        return withRls(userContext, async (client) => {
            const room = await this.roomRepo.findById(roomId, client);
            if (!room) {
                throw new Error('Room not found');
            }
            if (userContext.role === 'TENANT' && room.status !== 'ACTIVE') {
                throw new Error('Room not found');
            }
            const beds = await this.bedRepo.findByRoomId(roomId, { includeVacantOnly }, client);
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                return beds.map((b) => ({
                    ...b,
                    tenant_id: b.tenant_id && b.tenant_id === ownTenantId ? b.tenant_id : null
                }));
            }
            return beds;
        });
    }

    async getById(bedId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const bed = await this.bedRepo.findWithRoom(bedId, client);
            if (!bed) {
                throw new Error('Bed not found');
            }
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                return {
                    ...bed,
                    tenant_id: bed.tenant_id && bed.tenant_id === ownTenantId ? bed.tenant_id : null
                };
            }
            return bed;
        });
    }

    async create({ roomId, bedCode }, userContext = {}) {
        return withRls(userContext, async (client) => {
            const room = await this.roomRepo.findById(roomId, client);
            if (!room) {
                throw new Error('Room not found');
            }
            if (!/^R[0-9]{3}-[A-Z]$/.test(bedCode)) {
                throw new Error('Bed code must match format R###-X (e.g., R201-A)');
            }
            const existingBeds = await this.bedRepo.findByRoomId(roomId, {}, client);
            if (existingBeds.some((b) => b.bed_code === bedCode)) {
                throw new Error('Bed code already exists in this room');
            }
            return this.bedRepo.create({ roomId, bedCode }, client);
        });
    }

    async updateStatus(bedId, status, userContext = {}) {
        const validStatuses = ['VACANT', 'OVERDUE', 'UNAVAILABLE'];
        if (!validStatuses.includes(status)) {
            throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
        }

        return withRls(userContext, async (client) => {
            const bed = await this.bedRepo.lockForAssignment(client, bedId);
            if (!bed) {
                throw new Error('Bed not found');
            }
            const activeContract = await this.contractRepo.findActiveByBedId(bedId, client);
            if (activeContract && status !== 'OVERDUE') {
                throw new Error('Cannot change status of an occupied bed with an active contract');
            }
            return this.bedRepo.updateStatus(bedId, status, client);
        });
    }

    async delete(bedId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const bed = await this.bedRepo.lockForAssignment(client, bedId);
            if (!bed) {
                throw new Error('Bed not found');
            }
            const activeContract = await this.contractRepo.findActiveByBedId(bedId, client);
            if (bed.status !== 'VACANT' || activeContract) {
                throw new Error('Cannot delete occupied or non-vacant bed');
            }
            return this.bedRepo.delete(bedId, client);
        });
    }

    async assignTenant(payload, userContext = {}) {
        const {
            bedId,
            tenantId,
            monthlyRate,
            advanceRentPaid = 0,
            depositPaid = 0,
            startDate,
            endDate,
            signatureBase64 = null
        } = payload;

        if (!monthlyRate || Number(monthlyRate) <= 0) {
            throw new Error('Monthly rate must be positive');
        }
        if (Number(advanceRentPaid) < 0 || Number(depositPaid) < 0) {
            throw new Error('Advance rent and deposit must be non-negative');
        }

        const effectiveStart = startDate || new Date().toISOString().slice(0, 10);
        const effectiveEnd = endDate || addMonthsIso(effectiveStart, 6);

        return withRls(userContext, async (client) => {
            // Canonical lock order: tenant FIRST, then bed (prevents deadlocks)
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

            const existingTenantContract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (existingTenantContract) {
                throw new Error('Tenant already assigned to a bed');
            }

            const openStatements = await this.billingRepo.findOpenByTenantId(tenantId, client);
            if (openStatements.length > 0) {
                throw new Error('Tenant has unpaid or overdue bills that must be settled before bed assignment');
            }

            const bed = await this.bedRepo.lockForAssignment(client, bedId);
            if (!bed) {
                throw new Error('Bed not found');
            }
            if (bed.status !== 'VACANT') {
                throw new Error('Bed is not available for assignment');
            }

            const existingBedContract = await this.contractRepo.findActiveByBedId(bedId, client);
            if (existingBedContract) {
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
                    monthlyRate: Number(monthlyRate),
                    advanceRentPaid: Number(advanceRentPaid),
                    depositPaid: Number(depositPaid),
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

            return {
                bed: await this.bedRepo.findWithRoom(bedId, client),
                tenant: await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true }, client),
                contract
            };
        });
    }

    /**
     * Normal move-out clearance (pay-before-leave rule).
     * Sets contract -> COMPLETED, bed -> VACANT, tenant -> MOVED_OUT.
     */
    async vacateByTenant(tenantId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant) {
                throw new Error('Tenant not found');
            }

            const contract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (!contract) {
                throw new Error('Tenant not assigned to a bed');
            }

            await this.bedRepo.lockForAssignment(client, contract.bed_id);
            await this.contractRepo.lockForUpdate(client, contract.contract_id);

            const openStatements = await this.billingRepo.findOpenByTenantId(tenantId, client);
            const unpaidTotal = openStatements.reduce((sum, s) => sum + Number(s.amount_due), 0);
            if (unpaidTotal > 0) {
                throw new Error(
                    `Pay-before-leave rule: settle unpaid bills (₱${unpaidTotal.toFixed(2)}) before normal move-out`
                );
            }

            const today = new Date().toISOString().slice(0, 10);
            const completedContract = await this.contractRepo.complete(client, contract.contract_id, today);
            const updatedBed = await this.bedRepo.updateStatus(contract.bed_id, 'VACANT', client);
            await this.tenantRepo.updateStatus(client, tenantId, 'MOVED_OUT');

            const refundAmount = Number(contract.deposit_paid || 0);

            if (tenant.user_id) {
                await this.notifRepo.create(
                    {
                        userId: tenant.user_id,
                        title: 'Move-Out Cleared',
                        message: `Your move-out from Bed ${contract.bed_code} is cleared. Refundable deposit: ₱${refundAmount.toFixed(2)}.`,
                        type: 'SYSTEM',
                        linkedEntityType: 'contracts',
                        linkedEntityId: contract.contract_id
                    },
                    client
                );
            }

            return {
                bed: updatedBed,
                tenant: await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true }, client),
                contract: completedContract,
                refundAmount,
                newStatus: 'MOVED_OUT'
            };
        });
    }

    async transferTenant(tenantId, newBedId, userContext = {}) {
        return withRls(userContext, async (client) => {
            // Canonical lock order: tenant FIRST, then beds sorted ascending
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant || tenant.status !== 'ACTIVE') {
                throw new Error('Tenant not found or not active');
            }

            const currentContract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (!currentContract) {
                throw new Error('No active contract found');
            }

            const bedIds = [currentContract.bed_id, newBedId];
            const lockedBeds = await this.bedRepo.lockMultipleForAssignment(client, bedIds);
            const newBed = lockedBeds.find((b) => b.bed_id === Number(newBedId));
            if (!newBed || newBed.status !== 'VACANT') {
                throw new Error('New bed is not available');
            }

            const activeOnNew = await this.contractRepo.findActiveByBedId(newBedId, client);
            if (activeOnNew) {
                throw new Error('New bed already has an active contract');
            }

            const today = new Date().toISOString().slice(0, 10);
            await this.contractRepo.complete(client, currentContract.contract_id, today);
            await this.bedRepo.updateStatus(currentContract.bed_id, 'VACANT', client);

            const newContract = await this.contractRepo.create(
                {
                    tenantId,
                    bedId: newBedId,
                    createdByUserId: userContext.userId || null,
                    monthlyRate: Number(currentContract.monthly_rate),
                    advanceRentPaid: 0,
                    depositPaid: Number(currentContract.deposit_paid || 0),
                    startDate: today,
                    endDate: currentContract.end_date,
                    signatureBase64: currentContract.signature_base64 || null,
                    status: 'ACTIVE'
                },
                client
            );

            await this.bedRepo.updateStatus(newBedId, 'OCCUPIED', client);

            return {
                bed: await this.bedRepo.findWithRoom(newBedId, client),
                tenant: await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true }, client),
                contract: newContract
            };
        });
    }
}

module.exports = BedService;
