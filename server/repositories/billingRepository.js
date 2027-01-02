// server/repositories/billingRepository.js
// Billing data access: monthly statements, overdue tracking, payment locking (pure ERD)

const BaseRepository = require('./baseRepository');
const { lockBillingStatementForPayment } = require('../utils/transaction');

function normalizeMonthDate(month) {
    if (!month) return new Date().toISOString().slice(0, 7) + '-01';
    if (/^\d{4}-\d{2}$/.test(month)) return `${month}-01`;
    return month;
}

class BillingRepository extends BaseRepository {
    constructor(pool) {
        super('billing_statements', pool);
    }

    getPkColumn() {
        return 'billing_statement_id';
    }

    async findAllWithDetails({ limit = 500, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT bs.*, t.first_name, t.last_name, b.bed_code, r.room_number
            FROM billing_statements bs
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN tenants t ON t.tenant_id = bs.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            ORDER BY bs.due_date DESC, bs.billing_statement_id DESC
            LIMIT $1 OFFSET $2
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [limit, offset]);
            return result.rows;
        }
        return this.query(sql, [limit, offset]);
    }

    async findByContractId(contractId, client = null) {
        const sql = `
            SELECT * FROM billing_statements
            WHERE contract_id = $1
            ORDER BY billing_date DESC, billing_statement_id DESC
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [contractId]);
            return result.rows;
        }
        return this.query(sql, [contractId]);
    }

    async findLatestByContractId(contractId, client = null) {
        const sql = `
            SELECT * FROM billing_statements
            WHERE contract_id = $1
            ORDER BY billing_date DESC, billing_statement_id DESC
            LIMIT 1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [contractId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [contractId]);
        return rows[0] || null;
    }

    async findOpenByTenantId(tenantId, client) {
        const sql = `
            SELECT billing_statement_id, contract_id, tenant_id, billing_date, due_date,
                   amount_due, status, overdue_warning_count, eviction_eligible_date
            FROM billing_statements
            WHERE tenant_id = $1 AND status IN ('UNPAID', 'OVERDUE')
            ORDER BY due_date ASC, billing_statement_id ASC
            FOR UPDATE
        `;
        const result = await this.queryWithClient(client, sql, [tenantId]);
        return result.rows;
    }

    async findOverdue({ limit = 100, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT bs.*, c.bed_id, c.status AS contract_status, t.user_id AS tenant_user_id,
                   t.first_name, t.last_name, b.bed_code, r.room_number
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
        return this.query(sql, [limit, offset]);
    }

    async create({
        contractId,
        tenantId,
        billingDate,
        amountDue,
        dueDate,
        status = 'UNPAID'
    }, client = null) {
        const sql = `
            INSERT INTO billing_statements (
                contract_id, tenant_id, billing_date, amount_due, due_date, status
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING billing_statement_id, contract_id, tenant_id, billing_date,
                      amount_due, due_date, status, overdue_warning_count,
                      eviction_eligible_date, created_at
        `;
        const params = [contractId, tenantId, billingDate, amountDue, dueDate, status];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const rows = await this.query(sql, params);
        return rows[0];
    }

    async updateStatus(client, statementId, status) {
        const sql = `
            UPDATE billing_statements
            SET status = $1, updated_at = NOW()
            WHERE billing_statement_id = $2
            RETURNING billing_statement_id, contract_id, tenant_id, amount_due, status, updated_at
        `;
        const result = await this.queryWithClient(client, sql, [status, statementId]);
        return result.rows[0] || null;
    }

    async markPaid(client, statementId) {
        const sql = `
            UPDATE billing_statements
            SET status = 'PAID', updated_at = NOW()
            WHERE billing_statement_id = $1
            RETURNING billing_statement_id, contract_id, tenant_id, amount_due, status, updated_at
        `;
        const result = await this.queryWithClient(client, sql, [statementId]);
        return result.rows[0] || null;
    }

    async updateAmountDue(client, statementId, newAmountDue) {
        const sql = `
            UPDATE billing_statements
            SET amount_due = $1::numeric(10, 2), updated_at = NOW()
            WHERE billing_statement_id = $2
            RETURNING billing_statement_id, contract_id, tenant_id, amount_due, status, updated_at
        `;
        const result = await this.queryWithClient(client, sql, [newAmountDue, statementId]);
        return result.rows[0] || null;
    }

    async lockForPayment(client, statementId) {
        return lockBillingStatementForPayment(client, statementId);
    }

    async findByTenantId(tenantId, { limit = 100, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT bs.*, b.bed_code, r.room_number
            FROM billing_statements bs
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.tenant_id = $1
            ORDER BY bs.due_date DESC, bs.billing_statement_id DESC
            LIMIT $2 OFFSET $3
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId, limit, offset]);
            return result.rows;
        }
        return this.query(sql, [tenantId, limit, offset]);
    }

    async getMonthlyRevenue(month, client = null) {
        const monthDate = normalizeMonthDate(month);
        const sql = `
            SELECT
                COALESCE(SUM(amount_due), 0)::numeric(10, 2) AS total_billed,
                COUNT(*)::int AS statement_count,
                COUNT(CASE WHEN status = 'PAID' THEN 1 END)::int AS paid_count,
                COUNT(CASE WHEN status IN ('UNPAID', 'OVERDUE') THEN 1 END)::int AS pending_count
            FROM billing_statements
            WHERE DATE_TRUNC('month', billing_date) = DATE_TRUNC('month', $1::date)
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [monthDate]);
            return result.rows[0];
        }
        const rows = await this.query(sql, [monthDate]);
        return rows[0];
    }
}

module.exports = BillingRepository;
