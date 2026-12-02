// server/services/contractService.js
// Contract business logic: lifecycle, termination, billing generation

const { 
    ContractRepository, 
    TenantRepository, 
    BedRepository, 
    BillingRepository 
} = require('../repositories');
const { withTransaction } = require('../utils/transaction');

class ContractService {
    constructor(pool) {
        this.contractRepo = new ContractRepository(pool);
        this.tenantRepo = new TenantRepository(pool);
        this.bedRepo = new BedRepository(pool);
        this.billingRepo = new BillingRepository(pool);
    }

    async getActiveByTenant(tenantId) {
        return this.contractRepo.findActiveByTenantId(tenantId);
    }

    async getActiveByBed(bedId) {
        return this.contractRepo.findActiveByBedId(bedId);
    }

    async getById(contractId) {
        const contract = await this.contractRepo.findWithDetails(contractId);
        if (!contract) {
            throw new Error('Contract not found');
        }
        return contract;
    }

    async getAllActive({ limit = 100, offset = 0 } = {}) {
        return this.contractRepo.findAllActive({ limit, offset });
    }

    async create({ tenantId, bedId, monthlyRate, advanceRentPaid = 1, depositPaid = 1 }, userId, role, encryptionKey) {
        return withTransaction(async (client) => {
            // Set RLS context
            await this.contractRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.tenantRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.bedRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.billingRepo.setRlsContext(client, { userId, role, encryptionKey });

            // Validate tenant
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant || tenant.status !== 'ACTIVE') {
                throw new Error('Tenant not found or not active');
            }

            // Validate bed
            const bed = await this.bedRepo.lockForAssignment(client, bedId);
            if (!bed || bed.status !== 'VACANT') {
                throw new Error('Bed not available');
            }

            // Check no existing active contract for tenant
            const existingContract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (existingContract) {
                throw new Error('Tenant already has an active contract');
            }

            // Check no existing active contract for bed
            const bedContract = await this.contractRepo.findActiveByBedId(bedId, client);
            if (bedContract) {
                throw new Error('Bed already has an active contract');
            }

            // Validate amounts
            if (monthlyRate <= 0) {
                throw new Error('Monthly rate must be positive');
            }
            if (advanceRentPaid < 0 || depositPaid < 0) {
                throw new Error('Advance rent and deposit must be non-negative');
            }

            // Create contract
            const contract = await this.contractRepo.create(client, {
                tenantId,
                bedId,
                monthlyRate,
                advanceRentPaid,
                depositPaid,
                startDate: new Date(),
                status: 'ACTIVE'
            });

            // Assign bed to tenant
            await this.bedRepo.assignTenant(client, bedId, tenantId);
            await this.tenantRepo.assignBed(client, tenantId, bedId);

            // Generate first billing statement
            const dueDate = this.calculateDueDate();
            await this.billingRepo.create(client, {
                contractId: contract.contract_id,
                billingDate: new Date(),
                amountDue: monthlyRate,
                dueDate,
                advanceRentApplied: advanceRentPaid,
                status: 'UNPAID'
            });

            return contract;
        });
    }

    async terminate(contractId, userId, role, encryptionKey) {
        return withTransaction(async (client) => {
            // Set RLS context
            await this.contractRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.tenantRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.bedRepo.setRlsContext(client, { userId, role, encryptionKey });

            // Lock contract
            const contract = await this.contractRepo.lockForUpdate(client, contractId);
            if (!contract) {
                throw new Error('Contract not found');
            }
            if (contract.status !== 'ACTIVE') {
                throw new Error('Contract is not active');
            }

            // Lock tenant
            const tenant = await this.tenantRepo.lockForUpdate(client, contract.tenant_id);
            if (!tenant) {
                throw new Error('Tenant not found');
            }

            // Lock bed
            if (contract.bed_id) {
                await this.bedRepo.lockForAssignment(client, contract.bed_id);
            }

            // Terminate contract
            const terminated = await this.contractRepo.terminate(client, contractId, new Date());

            // Vacate bed
            if (contract.bed_id) {
                await this.bedRepo.vacate(client, contract.bed_id);
                await this.tenantRepo.vacateBed(client, contract.tenant_id);
            }

            return terminated;
        });
    }

    calculateDueDate() {
        const date = new Date();
        date.setMonth(date.getMonth() + 1);
        date.setDate(1);
        return date;
    }
}

module.exports = ContractService;