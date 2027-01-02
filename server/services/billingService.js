// server/services/billingService.js
// Billing business logic: monthly generation, overdue scanning & 3-month eviction rule (pure ERD + RLS)

const {
    BillingRepository,
    ContractRepository,
    BedRepository,
    NotificationRepository
} = require('../repositories');
const { withRls, resolveTenantIdForUser } = require('../utils/transaction');

class BillingService {
    constructor(pool) {
        this.billingRepo = new BillingRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.bedRepo = new BedRepository(pool);
        this.notifRepo = new NotificationRepository(pool);
    }

    async getAll({ limit = 500, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.findAllWithDetails({ limit, offset }, client)
        );
    }

    async getByTenant(tenantId, { limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, async (client) => {
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                if (!ownTenantId || ownTenantId !== Number(tenantId)) {
                    throw new Error('Forbidden');
                }
            }
            return this.billingRepo.findByTenantId(tenantId, { limit, offset }, client);
        });
    }

    async getById(statementId, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.findById(statementId, client)
        );
    }

    async getOverdue({ limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.findOverdue({ limit, offset }, client)
        );
    }

    async getMonthlyRevenue(month, userContext = {}) {
        return withRls(userContext, (client) =>
            this.billingRepo.getMonthlyRevenue(month, client)
        );
    }

    async generateMonthly(userContext = {}) {
        return withRls(userContext, async (client) => {
            const contracts = await this.contractRepo.findAllActive({ limit: 1000 }, client);
            const results = [];
            let skipped = 0;

            const now = new Date();
            const year = now.getUTCFullYear();
            const monthIndex = now.getUTCMonth();
            const billingDate = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;

            for (const contract of contracts) {
                const existing = await this.billingRepo.findByContractId(contract.contract_id, client);
                const hasCurrentMonth = existing.some((s) => {
                    const d = new Date(s.billing_date);
                    return d.getUTCMonth() === monthIndex && d.getUTCFullYear() === year;
                });

                if (hasCurrentMonth) {
                    skipped += 1;
                    continue;
                }

                // Anchor due date to contract start day (clamped to month length)
                const startDay = new Date(contract.start_date).getUTCDate() || 15;
                const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
                const dueDay = Math.min(startDay, lastDay);
                const dueDate = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}`;

                const statement = await this.billingRepo.create(
                    {
                        contractId: contract.contract_id,
                        tenantId: contract.tenant_id,
                        billingDate,
                        amountDue: Number(contract.monthly_rate),
                        dueDate,
                        status: 'UNPAID'
                    },
                    client
                );
                results.push(statement);
            }

            const MONTH_NAMES = [
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'
            ];

            return {
                generated: results.length,
                createdCount: results.length,
                skipped,
                statements: results,
                billingMonth: `${MONTH_NAMES[monthIndex]} ${year}`
            };
        });
    }

    /**
     * Scan overdue bills (UNPAID/OVERDUE with due_date < CURRENT_DATE):
     * - Marks statement OVERDUE
     * - Increments overdue_warning_count
     * - Sets eviction_eligible_date = COALESCE(eviction_eligible_date, due_date + 3 months)
     * - Flips active contract bed status to OVERDUE
     * - Emits OVERDUE notifications
     */
    async checkOverdue(userContext = {}) {
        return withRls(userContext, async (client) => {
            const overdue = await this.billingRepo.findOverdue({ limit: 1000 }, client);
            let markedCount = 0;
            let warnedCount = 0;
            const affectedBeds = [];

            for (const stmt of overdue) {
                if (stmt.contract_status !== 'ACTIVE') continue;
                await this.billingRepo.lockForPayment(client, stmt.billing_statement_id);
                const wasUnpaid = stmt.status === 'UNPAID';

                const updatedRes = await client.query(
                    `UPDATE billing_statements
                     SET status = 'OVERDUE',
                         overdue_warning_count = overdue_warning_count + 1,
                         eviction_eligible_date = COALESCE(
                             eviction_eligible_date,
                             (due_date + INTERVAL '3 months')::date
                         ),
                         updated_at = NOW()
                     WHERE billing_statement_id = $1
                     RETURNING overdue_warning_count, eviction_eligible_date`,
                    [stmt.billing_statement_id]
                );

                if (wasUnpaid) markedCount += 1;
                warnedCount += 1;
                affectedBeds.push(stmt.bed_code);

                await this.bedRepo.updateStatus(stmt.bed_id, 'OVERDUE', client);

                if (stmt.tenant_user_id) {
                    const warnNum = updatedRes.rows[0]?.overdue_warning_count || 1;
                    const evictDate = updatedRes.rows[0]?.eviction_eligible_date;
                    await this.notifRepo.create(
                        {
                            userId: stmt.tenant_user_id,
                            title: 'Overdue Rent Notice',
                            message: `Statement for Bed ${stmt.bed_code} (₱${Number(stmt.amount_due).toFixed(2)}) is OVERDUE. Warning #${warnNum}.${evictDate ? ` Eviction-eligible date: ${String(evictDate).slice(0, 10)}.` : ''}`,
                            type: 'OVERDUE',
                            linkedEntityType: 'billing_statements',
                            linkedEntityId: stmt.billing_statement_id
                        },
                        client
                    );
                }
            }

            if (warnedCount > 0) {
                const uniqueBeds = [...new Set(affectedBeds)];
                await this.notifRepo.notifyRoles(
                    ['OWNER', 'CARETAKER'],
                    {
                        title: 'Overdue Rent Alert',
                        message: `${warnedCount} overdue statement(s) scanned across Beds ${uniqueBeds.join(', ')}.`,
                        type: 'OVERDUE',
                        linkedEntityType: 'billing_statements',
                        linkedEntityId: null
                    },
                    client
                );
            }

            return { markedCount, warnedCount };
        });
    }

    async applyPenalties(userContext = {}, penaltyAmount = 500) {
        return withRls(userContext, async (client) => {
            const overdue = await this.billingRepo.findOverdue({ limit: 1000 }, client);
            const results = [];

            for (const statement of overdue) {
                if (statement.contract_status !== 'ACTIVE') continue;
                await this.billingRepo.lockForPayment(client, statement.billing_statement_id);
                const newAmountDue = Number(statement.amount_due) + penaltyAmount;

                await client.query(
                    `UPDATE billing_statements
                     SET status = 'OVERDUE', amount_due = $1, updated_at = NOW()
                     WHERE billing_statement_id = $2`,
                    [newAmountDue, statement.billing_statement_id]
                );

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

            return { penalized: results.length, details: results };
        });
    }
}

module.exports = BillingService;
