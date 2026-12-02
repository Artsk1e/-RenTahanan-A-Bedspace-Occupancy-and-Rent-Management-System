// server/services/paymentService.js
// Payment business logic: full payment enforcement, OR generation, receipt tracking

const { 
    PaymentRepository, 
    BillingRepository, 
    ContractRepository, 
    TenantRepository 
} = require('../repositories');
const { withTransaction, generateUniqueOrNumber } = require('../utils/transaction');

class PaymentService {
    constructor(pool) {
        this.paymentRepo = new PaymentRepository(pool);
        this.billingRepo = new BillingRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.tenantRepo = new TenantRepository(pool);
    }

    async processPayment(billingStatementId, amount, orNumber, remarks = null, userId, role, encryptionKey) {
        return withTransaction(async (client) => {
            // Set RLS context
            await this.paymentRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.billingRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.contractRepo.setRlsContext(client, { userId, role, encryptionKey });
            await this.tenantRepo.setRlsContext(client, { userId, role, encryptionKey });

            // Lock billing statement FOR UPDATE
            const statement = await this.billingRepo.lockForPayment(client, billingStatementId);
            if (!statement) {
                throw new Error('Billing statement not found');
            }

            // Check statement status
            if (statement.status === 'PAID') {
                throw new Error('Billing statement already paid');
            }

            // BUSINESS RULE: Full payment required (no partial payments)
            const amountDue = Number(statement.amount_due);
            const paymentAmount = Number(amount);

            if (paymentAmount < amountDue) {
                throw new Error(`Partial payments not allowed. Minimum due: ${amountDue.toFixed(2)}`);
            }

            // Generate OR number if not provided
            const finalOrNumber = orNumber || await generateUniqueOrNumber(client);

            // Resolve tenant for payments.tenant_id link
            const contract = await this.contractRepo.findWithDetails(statement.contract_id, client);

            // Create payment record
            const payment = await this.paymentRepo.create(client, {
                billingStatementId: statement.statement_id,
                tenantId: contract ? contract.tenant_id : null,
                loggedByUserId: userId,
                amount: paymentAmount,
                orNumber: finalOrNumber,
                paymentDate: new Date(),
                remarks
            });

            // Mark statement as paid
            await this.billingRepo.markPaid(client, statement.statement_id);

            // Update tenant unpaid balance
            if (contract && contract.tenant_id) {
                await this.tenantRepo.updateBalance(client, contract.tenant_id, -amountDue);
            }

            return {
                payment,
                statement: {
                    statementId: statement.statement_id,
                    billingMonth: statement.billing_date,
                    amountDue: statement.amount_due,
                    amountPaid: paymentAmount,
                    orNumber: finalOrNumber
                }
            };
        });
    }

    async getByOrNumber(orNumber) {
        const payment = await this.paymentRepo.findByOrNumber(orNumber);
        if (!payment) {
            throw new Error('Payment not found');
        }
        return payment;
    }

    async getByTenant(tenantId, { limit = 50, offset = 0 } = {}) {
        return this.paymentRepo.findByTenantId(tenantId, { limit, offset });
    }

    async getByBillingStatement(billingStatementId) {
        return this.paymentRepo.findByBillingStatementId(billingStatementId);
    }

    async getMonthlyCollections(month) {
        return this.paymentRepo.getMonthlyCollections(month);
    }

    async getAll({ startDate, endDate, paymentMethod, limit = 100, offset = 0 } = {}) {
        return this.paymentRepo.findAll({ startDate, endDate, paymentMethod, limit, offset });
    }
}

module.exports = PaymentService;