// server/services/auditService.js
// Audit & reporting business logic: log viewing, monthly reports, tenant statements, exports
// All reads run inside a transaction with the caller's RLS context (role, user id, encryption key).

const { AuditRepository, ContractRepository, BillingRepository, PaymentRepository, TenantRepository } = require('../repositories');
const { buildCsv, buildPdf } = require('../utils/exportUtils');
const { withTransaction } = require('../utils/transaction');

const MAX_EXPORT_ROWS = 10000; // cap exports to prevent memory abuse

class AuditService {
    constructor(pool) {
        this.auditRepo = new AuditRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.billingRepo = new BillingRepository(pool);
        this.paymentRepo = new PaymentRepository(pool);
        this.tenantRepo = new TenantRepository(pool);
    }

    /**
     * Run fn(client) inside a transaction with the caller's RLS context.
     * ctx = { userId, role } from req.user.
     */
    withContext(ctx, fn) {
        return withTransaction(async (client) => {
            await this.auditRepo.setRlsContext(client, {
                userId: ctx.userId,
                role: ctx.role,
                encryptionKey: process.env.MASTER_KEY
            });
            return fn(client);
        });
    }

    /**
     * Get paginated audit logs with filters (OWNER only).
     */
    async getLogs(filters, ctx) {
        this.validateFilters(filters);
        return this.withContext(ctx, async (client) => {
            const logs = await this.auditRepo.findLogs(filters, client);
            const total = await this.auditRepo.countLogs(filters, client);
            return { logs, total, limit: filters.limit || 50, offset: filters.offset || 0 };
        });
    }

    validateFilters({ entityType, action }) {
        if (entityType && !this.auditRepo.getValidEntityTypes().includes(entityType)) {
            throw new Error(`Invalid entityType. Must be one of: ${this.auditRepo.getValidEntityTypes().join(', ')}`);
        }
        if (action && !this.auditRepo.getValidActions().includes(action)) {
            throw new Error(`Invalid action. Must be one of: ${this.auditRepo.getValidActions().join(', ')}`);
        }
    }

    logColumns() {
        return [
            { key: 'created_at', header: 'Timestamp' },
            { key: 'username', header: 'User' },
            { key: 'action', header: 'Action' },
            { key: 'entity_type', header: 'Entity Type' },
            { key: 'entity_id', header: 'Entity ID' },
            { key: 'old_value', header: 'Old Value' },
            { key: 'new_value', header: 'New Value' }
        ];
    }

    /**
     * Export audit logs as CSV.
     */
    async exportLogsCsv(filters, ctx) {
        this.validateFilters(filters);
        const logs = await this.withContext(ctx, (client) =>
            this.auditRepo.findLogs({ ...filters, limit: MAX_EXPORT_ROWS, offset: 0 }, client)
        );
        return buildCsv(this.logColumns(), logs);
    }

    /**
     * Export audit logs as PDF.
     */
    async exportLogsPdf(filters, ctx) {
        this.validateFilters(filters);
        const logs = await this.withContext(ctx, (client) =>
            this.auditRepo.findLogs({ ...filters, limit: MAX_EXPORT_ROWS, offset: 0 }, client)
        );
        const columns = this.logColumns().filter(c => c.key !== 'old_value' && c.key !== 'new_value');
        const meta = {
            'Generated': new Date().toISOString(),
            'Filters': this.describeFilters(filters),
            'Records': logs.length
        };
        return buildPdf('Audit Log Report', meta, columns, logs);
    }

    describeFilters({ startDate, endDate, entityType, action, userId }) {
        const parts = [];
        if (startDate) parts.push(`From ${startDate}`);
        if (endDate) parts.push(`To ${endDate}`);
        if (entityType) parts.push(`Entity: ${entityType}`);
        if (action) parts.push(`Action: ${action}`);
        if (userId) parts.push(`User ID: ${userId}`);
        return parts.length > 0 ? parts.join(', ') : 'All records';
    }

    /**
     * Get tenant ID for a user (used for self-access checks).
     * Runs with the TENANT's own context — tenants_pii_self is readable by self.
     */
    async getTenantIdByUserId(userId, ctx) {
        return this.withContext(ctx, async (client) => {
            const tenant = await this.tenantRepo.findByUserId(userId, { isStaff: false }, client);
            return tenant ? tenant.tenant_id : null;
        });
    }

    /**
     * Monthly report: occupancy, revenue, overdue (OWNER/CARETAKER).
     */
    async getMonthlyReport(month, ctx) {
        // Accept 'YYYY-MM' or 'YYYY-MM-DD' in UTC so UTC+8 never shifts day 01 to the prior month
        let monthDate;
        if (month) {
            const [y, m] = String(month).slice(0, 7).split('-').map(Number);
            monthDate = new Date(Date.UTC(y, m - 1, 1));
        } else {
            monthDate = this.currentMonthStart();
        }
        const report = await this.withContext(ctx, (client) =>
            this.auditRepo.getMonthlyReport(monthDate.toISOString().slice(0, 10), client)
        );

        const totalBeds = report.total_beds || 0;
        const occupied = report.occupied_beds || 0;
        const occupancyRate = totalBeds > 0 ? Math.round((occupied / totalBeds) * 100) : 0;

        return {
            month: monthDate.toISOString().slice(0, 7),
            occupancy: {
                totalBeds,
                occupiedBeds: occupied,
                vacantBeds: totalBeds - occupied,
                occupancyRate: `${occupancyRate}%`
            },
            contracts: { active: report.active_contracts || 0 },
            revenue: {
                collected: Number(report.collected || 0),
                paymentCount: report.payment_count || 0
            },
            overdue: {
                count: report.overdue_count || 0,
                amount: Number(report.overdue_amount || 0)
            }
        };
    }

    currentMonthStart() {
        const now = new Date();
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    }

    /**
     * Individual tenant statement: profile, contract, billing, payments.
     * Caller must verify TENANT role can only access own tenantId.
     */
    async getTenantStatement(tenantId, ctx = {}) {
        const isStaff = ctx.role !== 'TENANT';
        return this.withContext(ctx, async (client) => {
            const tenant = await this.tenantRepo.findByIdWithPii(tenantId, { isStaff }, client);
            if (!tenant) {
                throw new Error('Tenant not found');
            }
            const contract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            const billing = await this.billingRepo.findByTenantId(tenantId, { limit: 100 }, client);
            const payments = await this.paymentRepo.findByTenantId(tenantId, { limit: 100 }, client);

            return this.formatStatement(tenant, contract, billing, payments);
        });
    }

    formatStatement(tenant, contract, billing, payments) {
        const totalBilled = billing.reduce((sum, b) => sum + Number(b.amount_due || 0), 0);
        const paidBilled = billing.filter(b => b.status === 'PAID').reduce((sum, b) => sum + Number(b.amount_due || 0), 0);

        return {
            tenant: {
                tenantId: tenant.tenant_id,
                name: `${tenant.first_name} ${tenant.last_name}`,
                status: tenant.status
            },
            contract: contract ? {
                contractId: contract.contract_id,
                monthlyRate: contract.monthly_rate,
                startDate: contract.start_date,
                endDate: contract.end_date,
                advanceRentPaid: contract.advance_rent_paid,
                depositPaid: contract.deposit_paid
            } : null,
            billing,
            payments,
            summary: {
                totalBilled,
                totalPaid: paidBilled,
                outstanding: totalBilled - paidBilled
            }
        };
    }

    billingColumns() {
        return [
            { key: 'billing_date', header: 'Billing Date' },
            { key: 'amount_due', header: 'Amount Due' },
            { key: 'status', header: 'Status' },
            { key: 'due_date', header: 'Due Date' }
        ];
    }

    /**
     * Export tenant statement as CSV.
     */
    async exportTenantStatementCsv(tenantId, ctx = {}) {
        const statement = await this.getTenantStatement(tenantId, ctx);
        return buildCsv(this.billingColumns(), statement.billing);
    }

    /**
     * Export tenant statement as PDF.
     */
    async exportTenantStatementPdf(tenantId, ctx = {}) {
        const statement = await this.getTenantStatement(tenantId, ctx);
        const meta = {
            'Tenant': statement.tenant.name,
            'Generated': new Date().toISOString(),
            'Total Billed': statement.summary.totalBilled,
            'Total Paid': statement.summary.totalPaid,
            'Outstanding': statement.summary.outstanding
        };
        return buildPdf('Tenant Statement', meta, this.billingColumns(), statement.billing);
    }
}

module.exports = AuditService;
