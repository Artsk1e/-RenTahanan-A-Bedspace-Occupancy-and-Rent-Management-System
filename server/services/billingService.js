// server/services/billingService.js
// Billing business logic: monthly generation, overdue tracking, penalties

const { 
    BillingRepository, 
    ContractRepository, 
    PaymentRepository 
} = require('../repositories');
const { withTransaction } = require('../utils/transaction');

class BillingService {
    constructor(pool) {
        this.billingRepo = new BillingRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.paymentRepo = new PaymentRepository(pool);
    }

    async getByTenant(tenantId, { limit = 50, offset = 0 } = {}) {
        return this.billingRepo.findByTenantId(tenantId, { limit, offset });
    }

    async getById(statementId) {
        // Need to add this to repository, for now use findByContractId
        const statements = await this.billingRepo.findByContractId(statementId);
        return statements[0] || null;
    }

    async getOverdue({ limit = 100, offset = 0 } = {}) {
        return this.billingRepo.findOverdue({ limit, offset });
    }

    async getMonthlyRevenue(month) {
        return this.billingRepo.getMonthlyRevenue(month);
    }

    async generateMonthly(userId, role, encryptionKey) {
        return withTransaction(async (client) => {
            // Set RLS context
            await this.billingRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.contractRepo.setRlsContext(client, { userId, role, encryptionKey });

            // Get all active contracts
            const contracts = await this.contractRepo.findAllActive({ limit: 1000 }, client);
            
            const results = [];
            const billingDate = new Date();
            const dueDate = this.calculateDueDate();

            for (const contract of contracts) {
                // Check if statement already exists for this month
                const existing = await this.billingRepo.findByContractId(contract.contract_id, client);
                const hasCurrentMonth = existing.some(s => 
                    new Date(s.billing_date).getMonth() === billingDate.getMonth() &&
                    new Date(s.billing_date).getFullYear() === billingDate.getFullYear()
                );

                if (hasCurrentMonth) {
                    continue; // Skip if already billed this month
                }

                // Calculate amount due (full monthly rate — no partial billing)
                const amountDue = Number(contract.monthly_rate);

                // Create billing statement
                const statement = await this.billingRepo.create(client, {
                    contractId: contract.contract_id,
                    tenantId: contract.tenant_id,
                    billingDate,
                    amountDue,
                    dueDate,
                    status: 'UNPAID'
                });

                results.push(statement);
            }

            return {
                generated: results.length,
                statements: results,
                billingMonth: billingDate.toISOString().slice(0, 7)
            };
        });
    }

    async applyPenalties(userId, role, encryptionKey, penaltyAmount = 500) {
        return withTransaction(async (client) => {
            // Set RLS context
            await this.billingRepo.setRlsContext(client, { userId, role, encryptionKey });

            // Get overdue statements
            const overdue = await this.billingRepo.findOverdue({ limit: 1000 }, client);
            
            const results = [];

            for (const statement of overdue) {
                // Lock statement
                await this.billingRepo.lockForPayment(client, statement.billing_statement_id);

                // Add penalty to amount_due (schema has no penalty_amount column)
                const newAmountDue = Number(statement.amount_due) + penaltyAmount;
                
                await this.billingRepo.updateStatus(client, statement.billing_statement_id, 'OVERDUE');
                await client.query(`
                    UPDATE billing_statements 
                    SET amount_due = $1, updated_at = NOW()
                    WHERE billing_statement_id = $2
                `, [newAmountDue, statement.billing_statement_id]);

                results.push({
                    statementId: statement.billing_statement_id,
                    tenantName: `${statement.first_name} ${statement.last_name}`,
                    bedCode: statement.bed_code,
                    roomNumber: statement.room_number,
                    previousDue: statement.amount_due,
                    penaltyAdded: penaltyAmount,
                    newDue: newAmountDue
                });
            }

            return {
                penalized: results.length,
                details: results
            };
        });
    }

    calculateDueDate() {
        const date = new Date();
        date.setMonth(date.getMonth() + 1);
        date.setDate(1);
        return date;
    }
}

module.exports = BillingService;