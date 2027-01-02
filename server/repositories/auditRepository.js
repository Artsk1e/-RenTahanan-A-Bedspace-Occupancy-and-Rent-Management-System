// server/repositories/auditRepository.js
// Read-only data access on activity_logs. NEVER writes — only triggers write audit rows.

const BaseRepository = require('./baseRepository');

const VALID_ENTITY_TYPES = ['users', 'rooms', 'beds', 'tenants', 'contracts', 'billing_statements', 'payments'];
const VALID_ACTIONS = ['INSERT', 'UPDATE', 'DELETE', 'RULES_ACKNOWLEDGED'];

class AuditRepository extends BaseRepository {
    constructor(pool) {
        super('activity_logs', pool);
    }

    getPkColumn() {
        return 'log_id';
    }

    /**
     * Find audit logs with filters (OWNER only at service layer).
     * All filters are parameterized; whitelist protects against injection.
     */
    async findLogs({ startDate, endDate, entityType, action, userId, limit = 50, offset = 0 } = {}, client = null) {
        const conditions = [];
        const params = [];
        let paramIdx = 1;

        if (startDate) {
            conditions.push(`al.created_at >= $${paramIdx++}`);
            params.push(startDate);
        }
        if (endDate) {
            conditions.push(`al.created_at < ($${paramIdx++}::date + interval '1 day')`);
            params.push(endDate);
        }
        if (entityType) {
            conditions.push(`al.entity_type = $${paramIdx++}`);
            params.push(entityType);
        }
        if (action) {
            conditions.push(`al.action = $${paramIdx++}`);
            params.push(action);
        }
        if (userId) {
            conditions.push(`al.user_id = $${paramIdx++}`);
            params.push(userId);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        params.push(limit, offset);
        const limitIdx = params.length - 1;
        const offsetIdx = params.length;

        const sql = `
            SELECT al.log_id, al.user_id, u.username, u.role, al.action, al.entity_type,
                   al.entity_id, al.old_value, al.new_value, al.created_at
            FROM activity_logs al
            LEFT JOIN users u ON u.user_id = al.user_id
            ${whereClause}
            ORDER BY al.created_at DESC
            LIMIT $${limitIdx} OFFSET $${offsetIdx}
        `;
        const result = client
            ? await this.queryWithClient(client, sql, params)
            : { rows: await this.query(sql, params) };
        return result.rows;
    }

    /**
     * Count audit logs matching filters (for pagination metadata).
     */
    async countLogs({ startDate, endDate, entityType, action, userId } = {}, client = null) {
        const conditions = [];
        const params = [];
        let paramIdx = 1;

        if (startDate) {
            conditions.push(`created_at >= $${paramIdx++}`);
            params.push(startDate);
        }
        if (endDate) {
            conditions.push(`created_at < ($${paramIdx++}::date + interval '1 day')`);
            params.push(endDate);
        }
        if (entityType) {
            conditions.push(`entity_type = $${paramIdx++}`);
            params.push(entityType);
        }
        if (action) {
            conditions.push(`action = $${paramIdx++}`);
            params.push(action);
        }
        if (userId) {
            conditions.push(`user_id = $${paramIdx++}`);
            params.push(userId);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const sql = `SELECT COUNT(*)::int AS total FROM activity_logs ${whereClause}`;
        const result = client
            ? (await this.queryWithClient(client, sql, params)).rows
            : await this.query(sql, params);
        return result[0] ? result[0].total : 0;
    }

    getValidEntityTypes() {
        return VALID_ENTITY_TYPES;
    }

    getValidActions() {
        return VALID_ACTIONS;
    }

    /**
     * Monthly report aggregates: occupancy, collections, overdue. Read-only.
     * @param {string} month - 'YYYY-MM-DD' or 'YYYY-MM-01'
     */
    async getMonthlyReport(month, client = null) {
        const sql = `
            WITH bed_stats AS (
                SELECT
                    COUNT(*)::int AS total_beds,
                    COUNT(CASE WHEN status IN ('OCCUPIED', 'OVERDUE') THEN 1 END)::int AS occupied_beds
                FROM beds
                WHERE status != 'UNAVAILABLE'
            ),
            active_contracts AS (
                SELECT COUNT(*)::int AS active_contracts FROM contracts WHERE status = 'ACTIVE'
            ),
            collections AS (
                SELECT COALESCE(SUM(p.amount_paid), 0)::numeric AS collected, COUNT(*)::int AS payment_count
                FROM payments p
                WHERE DATE_TRUNC('month', p.payment_date) = DATE_TRUNC('month', $1::date)
            ),
            overdue AS (
                SELECT COUNT(*)::int AS overdue_count,
                       COALESCE(SUM(bs.amount_due), 0)::numeric AS overdue_amount
                FROM billing_statements bs
                WHERE bs.status = 'OVERDUE'
            )
            SELECT b.total_beds, b.occupied_beds, c.active_contracts,
                   col.collected, col.payment_count, o.overdue_count, o.overdue_amount
            FROM bed_stats b, active_contracts c, collections col, overdue o
        `;
        const result = client
            ? (await this.queryWithClient(client, sql, [month])).rows
            : await this.query(sql, [month]);
        return result[0] || null;
    }
}

module.exports = AuditRepository;