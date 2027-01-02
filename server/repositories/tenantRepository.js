// server/repositories/tenantRepository.js
// Tenant data access: PII views + derived bed_id / unpaid_balance via JOINs (pure ERD)

const BaseRepository = require('./baseRepository');
const { lockTenantForUpdate } = require('../utils/transaction');

function tenantSelect(view) {
    return `
        SELECT t.tenant_id, t.user_id, t.first_name, t.last_name,
               t.contact_number, t.emergency_contact, t.status,
               c.bed_id,
               COALESCE(bal.unpaid_balance, 0)::numeric(10, 2) AS unpaid_balance,
               t.created_at, t.updated_at
        FROM ${view} t
        LEFT JOIN LATERAL (
            SELECT ct.bed_id
            FROM contracts ct
            WHERE ct.tenant_id = t.tenant_id AND ct.status = 'ACTIVE'
            ORDER BY ct.start_date DESC, ct.contract_id DESC
            LIMIT 1
        ) c ON TRUE
        LEFT JOIN LATERAL (
            SELECT COALESCE(SUM(bs.amount_due), 0) AS unpaid_balance
            FROM billing_statements bs
            WHERE bs.tenant_id = t.tenant_id
              AND bs.status IN ('UNPAID', 'OVERDUE')
        ) bal ON TRUE
    `;
}

class TenantRepository extends BaseRepository {
    constructor(pool) {
        super('tenants', pool);
    }

    getPkColumn() {
        return 'tenant_id';
    }

    async findByUserId(userId, { isStaff = false } = {}, client = null) {
        const view = isStaff ? 'tenants_pii_staff' : 'tenants_pii_self';
        const sql = `${tenantSelect(view)} WHERE t.user_id = $1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [userId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [userId]);
        return rows[0] || null;
    }

    async findByBedId(bedId, { isStaff = false } = {}, client = null) {
        const view = isStaff ? 'tenants_pii_staff' : 'tenants_pii_self';
        const sql = `${tenantSelect(view)} WHERE c.bed_id = $1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [bedId]);
        return rows[0] || null;
    }

    async findByIdWithPii(tenantId, { isStaff = false } = {}, client = null) {
        const view = isStaff ? 'tenants_pii_staff' : 'tenants_pii_self';
        const sql = `${tenantSelect(view)} WHERE t.tenant_id = $1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [tenantId]);
        return rows[0] || null;
    }

    async create({
        userId,
        firstName,
        lastName,
        contactNumber = null,
        emergencyContact = null,
        status = 'ACTIVE'
    }, client = null) {
        const sql = `
            INSERT INTO tenants (user_id, first_name, last_name, contact_number, emergency_contact, status)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING tenant_id, user_id, first_name, last_name, status, created_at
        `;
        const params = [userId, firstName, lastName, contactNumber, emergencyContact, status];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const rows = await this.query(sql, params);
        return rows[0];
    }

    async update(tenantId, data, { isStaff = false } = {}, client = null) {
        const allowedFields = isStaff
            ? ['first_name', 'last_name', 'contact_number', 'emergency_contact', 'status']
            : [];

        const setClauses = [];
        const params = [tenantId];
        let paramIndex = 2;

        for (const [key, value] of Object.entries(data)) {
            const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
            if (allowedFields.includes(snakeKey) && value !== undefined) {
                setClauses.push(`${snakeKey} = $${paramIndex}`);
                params.push(value);
                paramIndex++;
            }
        }

        if (setClauses.length === 0) return null;

        setClauses.push(`updated_at = NOW()`);
        const sql = `
            UPDATE tenants SET ${setClauses.join(', ')}
            WHERE tenant_id = $1
            RETURNING tenant_id, user_id, first_name, last_name, status, updated_at
        `;

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, params);
        return rows[0] || null;
    }

    async updateStatus(client, tenantId, status) {
        const validStatuses = ['ACTIVE', 'MOVED_OUT', 'FLAGGED_DEBT'];
        if (!validStatuses.includes(status)) {
            throw new Error(`Invalid tenant status: ${status}`);
        }
        const sql = `
            UPDATE tenants SET status = $1, updated_at = NOW()
            WHERE tenant_id = $2
            RETURNING tenant_id, user_id, first_name, last_name, status, updated_at
        `;
        const result = await this.queryWithClient(client, sql, [status, tenantId]);
        return result.rows[0] || null;
    }

    async lockForUpdate(client, tenantId) {
        return lockTenantForUpdate(client, tenantId);
    }

    async findAllWithPii({ limit = 100, offset = 0, status } = {}, client = null) {
        let sql = tenantSelect('tenants_pii_staff');
        const params = [];
        let paramIndex = 1;

        if (status) {
            sql += ` WHERE t.status = $${paramIndex++}`;
            params.push(status);
        }

        sql += ` ORDER BY t.created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
        params.push(limit, offset);

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        return this.query(sql, params);
    }
}

module.exports = TenantRepository;
