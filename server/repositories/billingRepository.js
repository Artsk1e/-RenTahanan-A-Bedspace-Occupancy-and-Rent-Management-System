// server/repositories/billingRepository.js
// Billing data access: monthly statements, overdue tracking, payment locking

const BaseRepository = require('./baseRepository');
const { lockBillingStatementForPayment } = require('../utils/transaction');

class BillingRepository extends BaseRepository {
    constructor(pool) {
        super('billing_statements', pool);
    }

    getPkColumn() {
        return 'billing_statement_id';
    }

    /**
     * Find billing statement by contract (for monthly generation).
     */
    async findByContractId(contractId, client = null) {
        const sql = `
            SELECT * FROM billing_statements
            WHERE contract_id = $1
            ORDER BY billing_date DESC
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [contractId]);
            return result.rows;
        }
        const result = await this.query(sql, [contractId]);
        return result;
    }

    /**
     * Find latest billing statement for a contract.
     */
    async findLatestByContractId(contractId, client = null) {
        const sql = `
            SELECT * FROM billing_statements
            WHERE contract_id = $1
            ORDER BY billing_date DESC
            LIMIT 1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [contractId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [contractId]);
        return result[0] || null;
    }

    /**
     * Find overdue billing statements (for reminders/penalties).
     */
    async findOverdue({ limit = 100, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT bs.*, c.tenant_id, t.first_name, t.last_name, b.bed_code, r.room_number
            FROM billing_statements bs
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE bs.status IN ('UNPAID', 'OVERDUE')
              AND bs.due_date < CURRENT_DATE
            ORDER BY bs.due_date ASC
            LIMIT $1 OFFSET $2
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [limit, offset]);
            return result.rows;
        }
        const result = await this.query(sql, [limit, offset]);
        return result;
    }

    /**
     * Create monthly billing statement.
     * MUST be called INSIDE a transaction.
     */
    async create({
        contractId,
        billingDate,
        amountDue,
        dueDate,
        advanceRentApplied = 0,
        penaltyAmount = 0,
        status = 'UNPAID'
    }, client = null) {
        const sql = `
            INSERT INTO billing_statements (
                contract_id, billing_date, amount_due, due_date,
                advance_rent_applied, penalty_amount, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING billing_statement_id, contract_id, billing_date, amount_due, due_date,
                      advance_rent_applied, penalty_amount, status, created_at
        `;
        const params = [contractId, billingDate, amountDue, dueDate, advanceRentApplied, penaltyAmount, status];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const result = await this.query(sql, params);
        return result[0];
    }

    /**
     * Update billing statement status (after payment).
     * MUST be called INSIDE a transaction with lock.
     */
    async updateStatus(client, statementId, status, amountPaid = 0) {
        const sql = `
            UPDATE billing_statements
            SET status = $1, amount_paid = amount_paid + $2, updated_at = NOW()
            WHERE statement_id = $3
            RETURNING statement_id, contract_id, amount_due, amount_paid, status, updated_at
        `;
        const result = await this.queryWithClient(client, sql, [status, amountPaid, statementId]);
        return result.rows[0] || null;
    }

    /**
     * Mark billing statement as paid.
     * MUST be called INSIDE a transaction with lock.
     */
    async markPaid(client, statementId) {
        const sql = `
            UPDATE billing_statements
            SET status = 'PAID', amount_paid = amount_due, updated_at = NOW()
            WHERE statement_id = $1
            RETURNING statement_id, contract_id, amount_due, amount_paid, status, updated_at
        `;
        const result = await this.queryWithClient(client, sql, [statementId]);
        return result.rows[0] || null;
    }

    /**
     * Lock billing statement FOR UPDATE (prevents concurrent payment).
     * MUST be called INSIDE a transaction.
     */
    async lockForPayment(client, statementId) {
        return lockBillingStatementForPayment(client, statementId);
    }

    /**
     * Get billing statements for a tenant (for portal).
     */
    async findByTenantId(tenantId, { limit = 50, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT bs.*, b.bed_code, r.room_number
            FROM billing_statements bs
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.tenant_id = $1
            ORDER BY bs.billing_date DESC
            LIMIT $2 OFFSET $3
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId, limit, offset]);
            return result.rows;
        }
        const result = await this.query(sql, [tenantId, limit, offset]);
        return result;
    }

    /**
     * Get monthly revenue summary (for reports).
     */
    async getMonthlyRevenue(month, client = null) {
        const sql = `
            SELECT
                SUM(amount_due) as total_billed,
                SUM(amount_paid) as total_collected,
                COUNT(*) as statement_count,
                COUNT(CASE WHEN status = 'PAID' THEN 1 END) as paid_count,
                COUNT(CASE WHEN status IN ('UNPAID', 'OVERDUE') THEN 1 END) as pending_count
            FROM billing_statements
            WHERE DATE_TRUNC('month', billing_date) = DATE_TRUNC('month', $1::date)
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [month]);
            return result.rows[0];
        }
        const result = await this.query(sql, [month]);
        return result[0];
    }
}

module.exports = BillingRepository;