// server/repositories/paymentRepository.js
// Payment data access: CRUD, unique OR number generation, receipt tracking

const BaseRepository = require('./baseRepository');
const { generateUniqueOrNumber } = require('../utils/transaction');

class PaymentRepository extends BaseRepository {
    constructor(pool) {
        super('payments', pool);
    }

    getPkColumn() {
        return 'payment_id';
    }

    /**
     * Create payment record with unique OR number.
     * MUST be called INSIDE a transaction.
     */
    async create({
        billingStatementId,
        amount,
        orNumber = null,
        paymentDate = new Date(),
        paymentMethod = 'CASH',
        notes = null
    }, client = null) {
        // Generate OR number if not provided
        const finalOrNumber = orNumber || await generateUniqueOrNumber(client);

        const sql = `
            INSERT INTO payments (
                billing_statement_id, amount, or_number, payment_date,
                payment_method, notes
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING payment_id, billing_statement_id, amount, or_number,
                      payment_date, payment_method, notes, created_at
        `;
        const params = [billingStatementId, amount, finalOrNumber, paymentDate, paymentMethod, notes];

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const result = await this.query(sql, params);
        return result[0];
    }

    /**
     * Find payment by OR number (for verification).
     */
    async findByOrNumber(orNumber, client = null) {
        const sql = `
            SELECT p.*, bs.contract_id, DATE_TRUNC('month', bs.billing_date) as billing_month
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            WHERE p.or_number = $1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [orNumber]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [orNumber]);
        return result[0] || null;
    }

    /**
     * Find payments by billing statement.
     */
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
        const result = await this.query(sql, [billingStatementId]);
        return result;
    }

    /**
     * Find payments by tenant (for portal/history).
     */
    async findByTenantId(tenantId, { limit = 50, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT p.*, DATE_TRUNC('month', bs.billing_date) as billing_month, bs.amount_due, b.bed_code, r.room_number
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.tenant_id = $1
            ORDER BY p.payment_date DESC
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
     * Get monthly collection summary (for reports).
     */
    async getMonthlyCollections(month, client = null) {
        const sql = `
            SELECT
                SUM(p.amount) as total_collected,
                COUNT(*) as payment_count,
                COUNT(DISTINCT p.payment_method) as method_types,
                p.payment_method,
                SUM(p.amount) as method_amount
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            WHERE DATE_TRUNC('month', p.payment_date) = DATE_TRUNC('month', $1::date)
            GROUP BY p.payment_method
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [month]);
            return result.rows;
        }
        const result = await this.query(sql, [month]);
        return result;
    }

    /**
     * Get all payments with filters (staff/admin).
     */
    async findAll({
        startDate,
        endDate,
        paymentMethod,
        limit = 100,
        offset = 0
    } = {}, client = null) {
        let sql = `
            SELECT p.*, DATE_TRUNC('month', bs.billing_date) as billing_month, bs.amount_due,
                   t.first_name, t.last_name, b.bed_code, r.room_number
            FROM payments p
            JOIN billing_statements bs ON bs.billing_statement_id = p.billing_statement_id
            JOIN contracts c ON c.contract_id = bs.contract_id
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE 1=1
        `;
        const params = [];
        let paramIndex = 1;

        if (startDate) {
            sql += ` AND p.payment_date >= $${paramIndex}`;
            params.push(startDate);
            paramIndex++;
        }
        if (endDate) {
            sql += ` AND p.payment_date <= $${paramIndex}`;
            params.push(endDate);
            paramIndex++;
        }
        if (paymentMethod) {
            sql += ` AND p.payment_method = $${paramIndex}`;
            params.push(paymentMethod);
            paramIndex++;
        }

        sql += ` ORDER BY p.payment_date DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        const result = await this.query(sql, params);
        return result;
    }

    /**
     * Verify OR number uniqueness (called by generateUniqueOrNumber).
     */
    async orNumberExists(orNumber, client = null) {
        const sql = `SELECT 1 FROM payments WHERE or_number = $1 LIMIT 1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [orNumber]);
            return result.rows.length > 0;
        }
        const result = await this.query(sql, [orNumber]);
        return result.length > 0;
    }
}

module.exports = PaymentRepository;