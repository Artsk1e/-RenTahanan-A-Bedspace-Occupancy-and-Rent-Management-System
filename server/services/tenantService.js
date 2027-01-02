// server/services/tenantService.js
// Tenant business logic: profiles, normal move-out, Owner forced move-out, debt settlement (pure ERD)

const {
    TenantRepository,
    ContractRepository,
    BillingRepository,
    BedRepository,
    NotificationRepository
} = require('../repositories');
const BedService = require('./bedService');
const { withRls } = require('../utils/transaction');

class TenantService {
    constructor(pool) {
        this.tenantRepo = new TenantRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.billingRepo = new BillingRepository(pool);
        this.bedRepo = new BedRepository(pool);
        this.notifRepo = new NotificationRepository(pool);
        this.bedService = new BedService(pool);
    }

    async getProfile(userId, userContext = {}) {
        const isStaff = userContext.role !== 'TENANT';
        return withRls(userContext, async (client) => {
            const tenant = await this.tenantRepo.findByUserId(userId, { isStaff }, client);
            if (!tenant) {
                throw new Error('Tenant profile not found');
            }
            return tenant;
        });
    }

    async getById(tenantId, userContext = {}) {
        const isStaff = userContext.role !== 'TENANT';
        return withRls(userContext, async (client) => {
            const tenant = await this.tenantRepo.findByIdWithPii(tenantId, { isStaff }, client);
            if (!tenant) {
                throw new Error('Tenant not found');
            }
            return tenant;
        });
    }

    async updateProfile(tenantId, data, userContext = {}) {
        if (userContext.role === 'TENANT') {
            throw new Error('Tenant portal is read-only');
        }
        if (data && Object.prototype.hasOwnProperty.call(data, 'status') && data.status !== undefined) {
            throw new Error('Forbidden: Tenant status cannot be changed via profile update');
        }
        const allowedStaff = ['firstName', 'lastName', 'contactNumber', 'emergencyContact'];
        const hasValidField = Object.keys(data).some((key) => allowedStaff.includes(key));
        if (!hasValidField) {
            throw new Error('No valid fields to update');
        }

        return withRls(userContext, async (client) => {
            const updated = await this.tenantRepo.update(tenantId, data, { isStaff: true }, client);
            if (!updated) {
                throw new Error('Tenant not found');
            }
            return this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true }, client);
        });
    }

    async assignBed(tenantId, payload, userContext = {}) {
        return this.bedService.assignTenant({ ...payload, tenantId }, userContext);
    }

    async vacateBed(tenantId, userContext = {}) {
        return this.bedService.vacateByTenant(tenantId, userContext);
    }

    /**
     * Owner-only forced move-out override with oldest-first security deposit offset.
     * Terminates active contract (TERMINATED), frees bed (VACANT), and transitions tenant
     * to MOVED_OUT (if deposit covers all open bills) or FLAGGED_DEBT (if debt remains).
     */
    async forceMoveOut(tenantId, reason = '', userContext = {}) {
        return withRls(userContext, async (client) => {
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant) {
                throw new Error('Tenant not found');
            }

            const contract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (!contract) {
                throw new Error('Tenant does not have an active contract');
            }

            await this.bedRepo.lockForAssignment(client, contract.bed_id);
            await this.contractRepo.lockForUpdate(client, contract.contract_id);

            const openStatements = await this.billingRepo.findOpenByTenantId(tenantId, client);
            let remainingDepositCents = Math.round(Number(contract.deposit_paid || 0) * 100);
            let remainingDebtCents = 0;

            for (const stmt of openStatements) {
                const dueCents = Math.round(Number(stmt.amount_due) * 100);
                if (remainingDepositCents >= dueCents) {
                    remainingDepositCents -= dueCents;
                    await this.billingRepo.markPaid(client, stmt.billing_statement_id);
                } else if (remainingDepositCents > 0) {
                    const reducedDueCents = dueCents - remainingDepositCents;
                    const reducedDue = (reducedDueCents / 100).toFixed(2);
                    await this.billingRepo.updateAmountDue(client, stmt.billing_statement_id, reducedDue);
                    remainingDebtCents += reducedDueCents;
                    remainingDepositCents = 0;
                } else {
                    remainingDebtCents += dueCents;
                }
            }

            const remainingDeposit = remainingDepositCents / 100;
            const remainingDebt = remainingDebtCents / 100;

            const today = new Date().toISOString().slice(0, 10);
            await this.contractRepo.terminate(client, contract.contract_id, today);
            await this.bedRepo.updateStatus(contract.bed_id, 'VACANT', client);

            const newStatus = remainingDebt > 0 ? 'FLAGGED_DEBT' : 'MOVED_OUT';
            await this.tenantRepo.updateStatus(client, tenantId, newStatus);

            if (tenant.user_id) {
                const msg =
                    newStatus === 'FLAGGED_DEBT'
                        ? `Your contract for Bed ${contract.bed_code} was terminated. Remaining unpaid balance after deposit offset: ₱${remainingDebt.toFixed(2)}.`
                        : `Your contract for Bed ${contract.bed_code} was terminated and cleared. Refundable deposit: ₱${remainingDeposit.toFixed(2)}.`;
                await this.notifRepo.create(
                    {
                        userId: tenant.user_id,
                        title: 'Contract Terminated',
                        message: reason ? `${msg} Reason: ${reason}` : msg,
                        type: 'OVERDUE',
                        linkedEntityType: 'contracts',
                        linkedEntityId: contract.contract_id
                    },
                    client
                );
            }

            return {
                tenant: await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true }, client),
                newStatus,
                refundAmount: Math.max(0, Number(remainingDeposit.toFixed(2))),
                remainingDebt: Math.max(0, Number(remainingDebt.toFixed(2)))
            };
        });
    }

    /**
     * Owner-only flagged debt settlement: closes remaining open statements and clears
     * tenant from FLAGGED_DEBT -> MOVED_OUT.
     */
    async settleFlaggedDebt(tenantId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant) {
                throw new Error('Tenant not found');
            }
            if (tenant.status !== 'FLAGGED_DEBT') {
                throw new Error('Tenant is not flagged for debt');
            }

            const openStatements = await this.billingRepo.findOpenByTenantId(tenantId, client);
            for (const stmt of openStatements) {
                await this.billingRepo.markPaid(client, stmt.billing_statement_id);
            }

            await this.tenantRepo.updateStatus(client, tenantId, 'MOVED_OUT');

            if (tenant.user_id) {
                await this.notifRepo.create(
                    {
                        userId: tenant.user_id,
                        title: 'Debt Settled & Cleared',
                        message: 'Your exit balance has been settled and your account is now cleared.',
                        type: 'PAYMENT',
                        linkedEntityType: 'tenants',
                        linkedEntityId: tenantId
                    },
                    client
                );
            }

            return {
                tenant: await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true }, client),
                settledStatements: openStatements.length,
                newStatus: 'MOVED_OUT'
            };
        });
    }

    async getAll({ limit = 100, offset = 0, status } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.tenantRepo.findAllWithPii({ limit, offset, status }, client)
        );
    }

    async getByBed(bedId, userContext = {}) {
        const isStaff = userContext.role !== 'TENANT';
        return withRls(userContext, async (client) => {
            const tenant = await this.tenantRepo.findByBedId(bedId, { isStaff }, client);
            if (!isStaff && tenant && tenant.user_id !== userContext.userId) {
                throw new Error('Forbidden');
            }
            return tenant;
        });
    }
}

module.exports = TenantService;
