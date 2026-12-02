// server/services/bedService.js
// Bed business logic: assignment, vacancy, transfers, maintenance

const { 
    BedRepository, 
    RoomRepository, 
    TenantRepository, 
    ContractRepository, 
    BillingRepository 
} = require('../repositories');
const { withTransaction, lockBedForAssignment, lockTenantForUpdate } = require('../utils/transaction');

class BedService {
    constructor(pool) {
        this.bedRepo = new BedRepository(pool);
        this.roomRepo = new RoomRepository(pool);
        this.tenantRepo = new TenantRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.billingRepo = new BillingRepository(pool);
    }

    async getVacant({ limit = 50 } = {}) {
        return this.bedRepo.findVacant({ limit });
    }

    async getByRoom(roomId, { includeVacantOnly = false } = {}) {
        const room = await this.roomRepo.findById(roomId);
        if (!room) {
            throw new Error('Room not found');
        }
        return this.bedRepo.findByRoomId(roomId, { includeVacantOnly });
    }

    async getById(bedId) {
        const bed = await this.bedRepo.findWithRoom(bedId);
        if (!bed) {
            throw new Error('Bed not found');
        }
        return bed;
    }

    async create({ roomId, bedCode }) {
        // Validate room exists
        const room = await this.roomRepo.findById(roomId);
        if (!room) {
            throw new Error('Room not found');
        }

        // Validate bed code format
        if (!/^R[0-9]{3}-[A-Z]$/.test(bedCode)) {
            throw new Error('Bed code must match format R###-X (e.g., R201-A)');
        }

        // Check if bed code already exists in room
        const existingBeds = await this.bedRepo.findByRoomId(roomId);
        if (existingBeds.some(b => b.bed_code === bedCode)) {
            throw new Error('Bed code already exists in this room');
        }

        return this.bedRepo.create({ roomId, bedCode });
    }

    async updateStatus(bedId, status) {
        const validStatuses = ['VACANT', 'OCCUPIED', 'MAINTENANCE', 'RESERVED'];
        if (!validStatuses.includes(status)) {
            throw new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
        }

        const bed = await this.bedRepo.findById(bedId);
        if (!bed) {
            throw new Error('Bed not found');
        }

        // Prevent setting OCCUPIED directly - must go through assignment
        if (status === 'OCCUPIED') {
            throw new Error('Cannot set status to OCCUPIED directly. Use assignTenant.');
        }

        return this.bedRepo.updateStatus(bedId, status);
    }

    async delete(bedId) {
        const bed = await this.bedRepo.findById(bedId);
        if (!bed) {
            throw new Error('Bed not found');
        }

        if (bed.status !== 'VACANT' || bed.tenant_id) {
            throw new Error('Cannot delete occupied or non-vacant bed');
        }

        return this.bedRepo.delete(bedId);
    }

    async assignTenant(bedId, tenantId, userId, role, encryptionKey) {
        return withTransaction(async (client) => {
            // Set RLS context for all repositories
            await this.bedRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.tenantRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.contractRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.billingRepo.setRlsContext(client, { userId, role, encryptionKey });

            // 1. Lock bed FOR UPDATE (prevents double-booking)
            const bed = await this.bedRepo.lockForAssignment(client, bedId);
            if (!bed) {
                throw new Error('Bed not found');
            }
            if (bed.status !== 'VACANT') {
                throw new Error('Bed is not available for assignment');
            }

            // 2. Lock tenant FOR UPDATE (prevents concurrent balance/status changes)
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant) {
                throw new Error('Tenant not found');
            }
            if (tenant.status !== 'ACTIVE') {
                throw new Error('Tenant is not active');
            }
            if (tenant.bed_id) {
                throw new Error('Tenant already assigned to a bed');
            }

            // 3. Get room for monthly rate
            const room = await this.roomRepo.findById(bed.room_id, client);
            if (!room) {
                throw new Error('Room not found');
            }

            // 4. Assign bed to tenant
            await this.bedRepo.assignTenant(client, bedId, tenantId);
            await this.tenantRepo.assignBed(client, tenantId, bedId);

            // 5. Create contract with advance rent (1 month) + deposit (1 month)
            const monthlyRate = 5000; // Default rate - in real app, this would come from room type config
            const contract = await this.contractRepo.create(client, {
                tenantId,
                bedId,
                monthlyRate,
                advanceRentPaid: 1,
                depositPaid: 1,
                startDate: new Date(),
                status: 'ACTIVE'
            });

            // 6. Generate first billing statement
            const dueDate = this.calculateDueDate();
            await this.billingRepo.create(client, {
                contractId: contract.contract_id,
                billingDate: new Date(),
                amountDue: monthlyRate,
                dueDate,
                advanceRentApplied: 1,
                status: 'UNPAID'
            });

            return {
                bed: await this.bedRepo.findWithRoom(bedId, client),
                tenant: await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: role !== 'TENANT' }, client),
                contract
            };
        });
    }

    async vacateBed(bedId, userId, role, encryptionKey) {
        return withTransaction(async (client) => {
            // Set RLS context
            await this.bedRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.tenantRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.contractRepo.setRlsContext(client, { userId, role, encryptionKey });

            // Lock bed
            const bed = await this.bedRepo.lockForAssignment(client, bedId);
            if (!bed) {
                throw new Error('Bed not found');
            }
            if (!bed.tenant_id) {
                throw new Error('Bed is already vacant');
            }

            // Lock tenant
            const tenant = await this.tenantRepo.lockForUpdate(client, bed.tenant_id);
            if (!tenant) {
                throw new Error('Tenant not found');
            }

            // Find active contract
            const contract = await this.contractRepo.findActiveByBedId(bedId, client);
            if (!contract) {
                throw new Error('No active contract found for this bed');
            }

            // Vacate bed
            await this.bedRepo.vacate(client, bedId);
            await this.tenantRepo.vacateBed(client, tenant.tenant_id);

            // Terminate contract
            await this.contractRepo.terminate(client, contract.contract_id, new Date());

            return {
                bed: await this.bedRepo.findWithRoom(bedId, client),
                tenant: await this.tenantRepo.findByIdWithPii(tenant.tenant_id, { isStaff: true }, client)
            };
        });
    }

    async transferTenant(tenantId, newBedId, userId, role, encryptionKey) {
        return withTransaction(async (client) => {
            // Set RLS context
            await this.bedRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.tenantRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.contractRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.billingRepo.setRlsContext(client, { userId, role, encryptionKey });

            // Lock new bed
            const newBed = await this.bedRepo.lockForAssignment(client, newBedId);
            if (!newBed || newBed.status !== 'VACANT') {
                throw new Error('New bed is not available');
            }

            // Lock tenant
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant || tenant.status !== 'ACTIVE') {
                throw new Error('Tenant not found or not active');
            }

            const oldBedId = tenant.bed_id;

            // Lock old bed if exists
            if (oldBedId) {
                await this.bedRepo.lockForAssignment(client, oldBedId);
            }

            // Find current contract
            const currentContract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (!currentContract) {
                throw new Error('No active contract found');
            }

            // Vacate old bed
            if (oldBedId) {
                await this.bedRepo.vacate(client, oldBedId);
            }

            // Assign to new bed
            await this.bedRepo.assignTenant(client, newBedId, tenantId);
            await this.tenantRepo.assignBed(client, tenantId, newBedId);

            // Terminate old contract
            await this.contractRepo.terminate(client, currentContract.contract_id, new Date());

            // Create new contract
            const room = await this.roomRepo.findById(newBed.room_id, client);
            const monthlyRate = 5000; // Default rate
            const newContract = await this.contractRepo.create(client, {
                tenantId,
                bedId: newBedId,
                monthlyRate,
                advanceRentPaid: 0, // No additional advance for transfer
                depositPaid: 0,
                startDate: new Date(),
                status: 'ACTIVE'
            });

            // Generate billing for new contract
            const dueDate = this.calculateDueDate();
            await this.billingRepo.create(client, {
                contractId: newContract.contract_id,
                billingDate: new Date(),
                amountDue: monthlyRate,
                dueDate,
                advanceRentApplied: 0,
                status: 'UNPAID'
            });

            return {
                bed: await this.bedRepo.findWithRoom(newBedId, client),
                tenant: await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true }, client),
                contract: newContract
            };
        });
    }

    calculateDueDate() {
        const date = new Date();
        date.setMonth(date.getMonth() + 1);
        date.setDate(1); // 1st of next month
        return date;
    }
}

module.exports = BedService;