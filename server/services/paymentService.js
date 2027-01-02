// server/services/paymentService.js
// Payment business logic: exact full payment, unique OR, advance multi-month rent (pure ERD + RLS)

const {
    PaymentRepository,
    BillingRepository,
    ContractRepository,
    TenantRepository,
    BedRepository,
    NotificationRepository
} = require('../repositories');
const { withRls, resolveTenantIdForUser } = require('../utils/transaction');

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

class PaymentService {
    constructor(pool) {
        this.paymentRepo = new PaymentRepository(pool);
        this.billingRepo = new BillingRepository(pool);
        this.contractRepo = new ContractRepository(pool);
        this.tenantRepo = new TenantRepository(pool);
        this.bedRepo = new BedRepository(pool);
        this.notifRepo = new NotificationRepository(pool);
    }

    async processPayment({
        billingStatementId,
        amount,
        orNumber,
        signatureVerified,
        paymentDate,
        remarks = null
    }, userContext = {}) {
        return withRls(userContext, async (client) => {
            const statement = await this.billingRepo.lockForPayment(client, billingStatementId);
            if (!statement) {
                throw new Error('Billing statement not found');
            }
            if (statement.status === 'PAID') {
                throw new Error('Billing statement already paid');
            }
            if (signatureVerified !== true) {
                throw new Error('Tenant acknowledgement of cash payment and OR is required');
            }

            // BUSINESS RULE: Exact full payment only (no partial payments, no overpay)
            const amountDue = Number(statement.amount_due);
            const paymentAmount = Number(amount);
            if (Math.abs(paymentAmount - amountDue) > 0.009) {
                if (paymentAmount < amountDue) {
                    throw new Error(`Partial payments not allowed. Exact amount due: ${amountDue.toFixed(2)}`);
                }
                throw new Error(`Overpayment not allowed on single statement. Exact amount due: ${amountDue.toFixed(2)}`);
            }

            const cleanOr = String(orNumber || '').trim();
            if (!cleanOr) {
                throw new Error('Official Receipt (OR) number is required');
            }
            if (await this.paymentRepo.orNumberExists(cleanOr, client)) {
                throw new Error(`OR number "${cleanOr}" already exists`);
            }

            const contract = await this.contractRepo.findWithDetails(statement.contract_id, client);
            const tenantId = statement.tenant_id || (contract ? contract.tenant_id : null);
            const effectiveDate = paymentDate || new Date().toISOString().slice(0, 10);

            const payment = await this.paymentRepo.create(
                {
                    billingStatementId: statement.billing_statement_id,
                    tenantId,
                    loggedByUserId: userContext.userId || null,
                    amount: paymentAmount,
                    orNumber: cleanOr,
                    paymentDate: effectiveDate,
                    signatureVerified: true,
                    remarks
                },
                client
            );

            await this.billingRepo.markPaid(client, statement.billing_statement_id);

            let remainingBalance = 0;
            if (tenantId) {
                const balRes = await client.query(
                    `SELECT COALESCE(SUM(amount_due), 0)::numeric(10, 2) AS remaining_balance
                     FROM billing_statements
                     WHERE tenant_id = $1 AND status IN ('UNPAID', 'OVERDUE')`,
                    [tenantId]
                );
                remainingBalance = Number(balRes.rows[0]?.remaining_balance || 0);
            }

            // If tenant has no more OVERDUE statements AND contract is still ACTIVE, flip bed back to OCCUPIED
            if (contract && contract.bed_id && contract.status === 'ACTIVE') {
                const overdueRes = await client.query(
                    `SELECT COUNT(*)::int AS count
                     FROM billing_statements
                     WHERE contract_id = $1 AND status = 'OVERDUE'`,
                    [contract.contract_id]
                );
                if ((overdueRes.rows[0]?.count || 0) === 0) {
                    await this.bedRepo.updateStatus(contract.bed_id, 'OCCUPIED', client);
                }
            }

            if (contract && contract.user_id) {
                await this.notifRepo.create(
                    {
                        userId: contract.user_id,
                        title: 'Official Receipt Issued',
                        message: `Payment of ₱${paymentAmount.toFixed(2)} for Bed ${contract.bed_code} (${cleanOr}) has been verified and marked PAID.`,
                        type: 'PAYMENT',
                        linkedEntityType: 'payments',
                        linkedEntityId: payment.payment_id
                    },
                    client
                );
            }

            return {
                payment: {
                    ...payment,
                    bed_code: contract?.bed_code || null,
                    first_name: contract?.first_name || null,
                    last_name: contract?.last_name || null,
                    recorded_by_role: userContext.role || null
                },
                statement: {
                    billing_statement_id: statement.billing_statement_id,
                    contract_id: statement.contract_id,
                    tenant_id: tenantId,
                    bed_code: contract?.bed_code || null,
                    billing_date: statement.billing_date,
                    due_date: statement.due_date,
                    amount_due: statement.amount_due,
                    status: 'PAID',
                    overdue_warning_count: statement.overdue_warning_count,
                    eviction_eligible_date: statement.eviction_eligible_date
                },
                remainingBalance
            };
        });
    }

    /**
     * Record 1..6 months of advance rent (strictly blocked if tenant has any UNPAID/OVERDUE bill).
     * Creates N future PAID billing_statements and N linked payment rows (pure ERD 1:1 NOT NULL FK
     * + unique OR numbers: OR-XXXX, OR-XXXX-2, ..., OR-XXXX-N with shared base OR noted in remarks).
     */
    async recordAdvancePayment({
        tenantId,
        monthsCount,
        orNumber,
        signatureVerified,
        paymentDate,
        remarks = null
    }, userContext = {}) {
        if (signatureVerified !== true) {
            throw new Error('Tenant acknowledgement of advance payment and OR is required');
        }
        const cleanOr = String(orNumber || '').trim();
        if (!cleanOr) {
            throw new Error('Official Receipt (OR) number is required');
        }

        return withRls(userContext, async (client) => {
            const tenant = await this.tenantRepo.lockForUpdate(client, tenantId);
            if (!tenant) {
                throw new Error('Tenant not found');
            }
            if (tenant.status !== 'ACTIVE') {
                throw new Error('Advance rent can only be recorded for active boarders');
            }

            const contract = await this.contractRepo.findActiveByTenantId(tenantId, client);
            if (!contract) {
                throw new Error('Tenant does not have an active contract');
            }

            const openStatements = await this.billingRepo.findOpenByTenantId(tenantId, client);
            if (openStatements.length > 0) {
                throw new Error('Settle all unpaid or overdue bills first before recording advance rent');
            }

            // Ensure base OR and suffixed ORs do not collide (1 round-trip)
            const candidateOrs = Array.from({ length: monthsCount }, (_, i) =>
                i === 0 ? cleanOr : `${cleanOr}-${i + 1}`
            );
            const dupRes = await client.query(
                `SELECT or_number FROM payments WHERE or_number = ANY($1::text[]) LIMIT 1`,
                [candidateOrs]
            );
            if (dupRes.rows.length > 0) {
                throw new Error(`OR number "${dupRes.rows[0].or_number}" already exists`);
            }

            const existingStatements = await this.billingRepo.findByContractId(contract.contract_id, client);
            const existingKeys = new Set(
                existingStatements.map((s) => {
                    const d = new Date(s.billing_date);
                    return `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
                })
            );

            let cursorYear;
            let cursorMonth;
            if (existingStatements.length > 0) {
                const latestDate = new Date(existingStatements[0].billing_date);
                cursorYear = latestDate.getUTCFullYear();
                cursorMonth = latestDate.getUTCMonth();
            } else {
                const now = new Date();
                cursorYear = now.getUTCFullYear();
                cursorMonth = now.getUTCMonth();
            }

            const anchorDay = new Date(contract.start_date).getUTCDate() || 15;
            const effectiveDate = paymentDate || new Date().toISOString().slice(0, 10);
            const rate = Number(contract.monthly_rate);

            const billingDates = [];
            const dueDates = [];
            const coveredMonths = [];

            while (billingDates.length < monthsCount) {
                cursorMonth += 1;
                if (cursorMonth >= 12) {
                    cursorMonth = 0;
                    cursorYear += 1;
                }
                const key = `${cursorYear}-${cursorMonth}`;
                if (existingKeys.has(key)) continue;

                existingKeys.add(key);
                billingDates.push(`${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}-01`);
                const lastDay = new Date(Date.UTC(cursorYear, cursorMonth + 1, 0)).getUTCDate();
                dueDates.push(`${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}-${String(Math.min(anchorDay, lastDay)).padStart(2, '0')}`);
                coveredMonths.push(`${MONTH_NAMES[cursorMonth]} ${cursorYear}`);
            }

            // Batch insert all future billing_statements in 1 round-trip
            const stmtInsertRes = await client.query(
                `INSERT INTO billing_statements (
                    contract_id, tenant_id, billing_date, amount_due, due_date, status
                 )
                 SELECT $1, $2, d.billing_date, $3, d.due_date, 'PAID'
                 FROM UNNEST($4::date[], $5::date[]) AS d(billing_date, due_date)
                 RETURNING billing_statement_id, contract_id, tenant_id, billing_date,
                           amount_due, due_date, status, overdue_warning_count,
                           eviction_eligible_date, created_at`,
                [contract.contract_id, tenantId, rate, billingDates, dueDates]
            );
            const createdStatements = stmtInsertRes.rows;

            const baseNote = `Advance rent (${cleanOr}): ${coveredMonths.join(', ')}`;
            const fullRemarks = remarks ? `${baseNote} — ${remarks}` : baseNote;

            // Batch insert all linked payments in 1 round-trip
            const stmtIds = createdStatements.map((s) => s.billing_statement_id);
            const payInsertRes = await client.query(
                `INSERT INTO payments (
                    billing_statement_id, tenant_id, logged_by_user_id, amount_paid,
                    or_number, payment_date, signature_verified, remarks
                 )
                 SELECT p.billing_statement_id, $1, $2, $3, p.or_number, $4::date, TRUE, $5
                 FROM UNNEST($6::int[], $7::text[]) AS p(billing_statement_id, or_number)
                 RETURNING payment_id, billing_statement_id, tenant_id, logged_by_user_id,
                           amount_paid, or_number, payment_date, signature_verified, remarks`,
                [tenantId, userContext.userId || null, rate, effectiveDate, fullRemarks, stmtIds, candidateOrs]
            );
            const createdPayments = payInsertRes.rows.map((pay) => ({ ...pay, bed_code: contract.bed_code }));

            if (tenant.user_id) {
                await this.notifRepo.create(
                    {
                        userId: tenant.user_id,
                        title: 'Advance Rent Recorded',
                        message: `Advance rent of ₱${(rate * monthsCount).toFixed(2)} for Bed ${contract.bed_code} (${cleanOr}) covering ${coveredMonths.join(', ')} has been marked PAID.`,
                        type: 'PAYMENT',
                        linkedEntityType: 'payments',
                        linkedEntityId: createdPayments[0].payment_id
                    },
                    client
                );
            }

            let nextMonth = cursorMonth + 1;
            let nextYear = cursorYear;
            if (nextMonth >= 12) {
                nextMonth = 0;
                nextYear += 1;
            }
            const nextLastDay = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
            const nextUnpaidMonth = `${MONTH_NAMES[nextMonth]} ${nextYear}`;
            const nextDueDate = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(Math.min(anchorDay, nextLastDay)).padStart(2, '0')}`;

            return {
                baseOrNumber: cleanOr,
                totalPaid: rate * monthsCount,
                coveredMonths,
                coveredUntil: coveredMonths[coveredMonths.length - 1] || null,
                nextUnpaidMonth,
                nextDueDate,
                remainingBalance: 0,
                statements: createdStatements,
                payments: createdPayments
            };
        });
    }

    async getByOrNumber(orNumber, userContext = {}) {
        return withRls(userContext, async (client) => {
            const payment = await this.paymentRepo.findByOrNumber(orNumber, client);
            if (!payment) {
                throw new Error('Payment not found');
            }
            return payment;
        });
    }

    async getByTenant(tenantId, { limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, async (client) => {
            if (userContext.role === 'TENANT') {
                const ownTenantId = await resolveTenantIdForUser(client, userContext.userId);
                if (!ownTenantId || ownTenantId !== Number(tenantId)) {
                    throw new Error('Forbidden');
                }
            }
            return this.paymentRepo.findByTenantId(tenantId, { limit, offset }, client);
        });
    }

    async getByBillingStatement(billingStatementId, userContext = {}) {
        return withRls(userContext, (client) =>
            this.paymentRepo.findByBillingStatementId(billingStatementId, client)
        );
    }

    async getMonthlyCollections(month, userContext = {}) {
        return withRls(userContext, (client) =>
            this.paymentRepo.getMonthlyCollections(month, client)
        );
    }

    async getAll({ startDate, endDate, limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.paymentRepo.findAll({ startDate, endDate, limit, offset }, client)
        );
    }
}

module.exports = PaymentService;
