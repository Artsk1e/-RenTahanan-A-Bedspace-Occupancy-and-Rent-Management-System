// server/repositories/paymentRepository.js
// Payment data access: CRUD, unique OR number generation, receipt tracking (pure ERD)

const BaseRepository = require('./baseRepository');
const { generateUniqueOrNumber } = require('../utils/transaction');

function normalizeMonthDate(month) {
    if (!month) return new Date().toISOString().slice(0, 7) + '-01';
    if (/^\d{4}-\d{2}$/.test(month)) return `${month}-01`;
    return month;
}

class PaymentRepository extends BaseRepository {
    constructor(pool) {
        super('payments', pool);
    }

    getPkColumn() {
        return 'payment_id';
    }

    async create({
        billingStatementId,
        tenantId,
        loggedByUserId = null,
        amount,
        orNumber = null,
        paymentDate = new Date().toISOString().slice(0, 10),
        signatureVerified = false,
        remarks = null
    }, client = null) {
        const finalOrNumber = orNumber || await generateUniqueOrNumber(client);

        const sql = `
            INSERT INTO payments (
                billing_statement_id, tenant_id, logged_by_user_id,
                amount_paid, or_number, payment_date, signature_verified, remarks
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING payment_id, billing_statement_id, tenant_id, logged_by_user_id,
                      amount_paid, or_number, payment_date, remarks, signature_verified, updated_at
        `;
        const params = [
            billingStatementId,
            tenantId,
            loggedByUserId,
            amount,
            finalOrNumber,
            paymentDate,
            Boolean(signatureVerified),
            remarks
        ];

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const rows = await this.query(sql, params);
        return rows[0];
    }

    async findByOrNumber(orNumber, client = null) {
        const sql = `
            SELECT p.*, bs.contract_id, bs.billing_date, DATE_TRUNC('month', bs.billing_date) AS billing_month,
                   t.first_name, t.last_name, b.bed_code, r.room_number,
                   u.role AS recorded_by_role
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            LEFT JOIN users u ON u.user_id = p.logged_by_user_id
            WHERE p.or_number = $1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [orNumber]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [orNumber]);
        return rows[0] || null;
    }

    async findByBillingStatementId(billingStatementId, client = null) {
        const sql = `
            SELECT * FROM payments
            WHERE billing_statement_id = $1
            ORDER BY payment_date DESC
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [billingStatementId]);
            return result.rows;
        }
        return this.query(sql, [billingStatementId]);
    }

    async findByTenantId(tenantId, { limit = 100, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT p.*, DATE_TRUNC('month', bs.billing_date) AS billing_month,
                   bs.amount_due, b.bed_code, r.room_number,
                   u.role AS recorded_by_role
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            LEFT JOIN users u ON u.user_id = p.logged_by_user_id
            WHERE c.tenant_id = $1
            ORDER BY p.payment_date DESC, p.payment_id DESC
            LIMIT $2 OFFSET $3
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId, limit, offset]);
            return result.rows;
        }
        return this.query(sql, [tenantId, limit, offset]);
    }

    async getMonthlyCollections(month, client = null) {
        const monthDate = normalizeMonthDate(month);
        const sql = `
            SELECT
                COALESCE(SUM(p.amount_paid), 0)::numeric(10, 2) AS total_collected,
                COUNT(*)::int AS payment_count,
                COUNT(DISTINCT p.logged_by_user_id)::int AS collector_count
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            WHERE DATE_TRUNC('month', p.payment_date) = DATE_TRUNC('month', $1::date)
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [monthDate]);
            return result.rows[0];
        }
        const rows = await this.query(sql, [monthDate]);
        return rows[0];
    }

    async findAll({ startDate, endDate, limit = 100, offset = 0 } = {}, client = null) {
        let sql = `
            SELECT p.*, DATE_TRUNC('month', bs.billing_date) AS billing_month, bs.amount_due,
                   t.first_name, t.last_name, b.bed_code, r.room_number,
                   u.role AS recorded_by_role
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            LEFT JOIN users u ON u.user_id = p.logged_by_user_id
            WHERE 1=1
        `;
        const params = [];
        let paramIndex = 1;

        if (startDate) {
            sql += ` AND p.payment_date >= $${paramIndex++}`;
            params.push(startDate);
        }
        if (endDate) {
            sql += ` AND p.payment_date < ($${paramIndex++}::date + interval '1 day')`;
            params.push(endDate);
        }

        sql += ` ORDER BY p.payment_date DESC, p.payment_id DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
        params.push(limit, offset);

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        return this.query(sql, params);
    }

    async orNumberExists(orNumber, client = null) {
        const sql = `SELECT 1 FROM payments WHERE or_number = $1 LIMIT 1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [orNumber]);
            return result.rows.length > 0;
        }
        const rows = await this.query(sql, [orNumber]);
        return rows.length > 0;
    }
}

module.exports = PaymentRepository;
