// server/repositories/tenantRepository.js
// Tenant data access: profile, PII decryption, bed assignment, balance tracking

const BaseRepository = require('./baseRepository');
const { lockTenantForUpdate } = require('../utils/transaction');

class TenantRepository extends BaseRepository {
    constructor(pool) {
        super('tenants', pool);
    }

    getPkColumn() {
        return 'tenant_id';
    }

    /**
     * Find tenant by user_id (for profile lookup).
     * Uses decrypted view for staff access.
     */
    async findByUserId(userId, { isStaff = false } = {}, client = null) {
        const view = isStaff ? 'tenants_pii_staff' : 'tenants_pii_self';
        const sql = `SELECT * FROM ${view} WHERE user_id = $1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [userId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [userId]);
        return result[0] || null;
    }

    /**
     * Find tenant by bed_id (for bed assignment lookups).
     */
    async findByBedId(bedId, { isStaff = false } = {}, client = null) {
        const view = isStaff ? 'tenants_pii_staff' : 'tenants_pii_self';
        const sql = `SELECT * FROM ${view} WHERE bed_id = $1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [bedId]);
        return result[0] || null;
    }

    /**
     * Find tenant by primary key with PII decryption.
     */
    async findByIdWithPii(tenantId, { isStaff = false } = {}, client = null) {
        const view = isStaff ? 'tenants_pii_staff' : 'tenants_pii_self';
        const sql = `SELECT * FROM ${view} WHERE tenant_id = $1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [tenantId]);
        return result[0] || null;
    }

    /**
     * Create new tenant profile (used by registration).
     * Note: contact_number and emergency_contact are auto-encrypted by trigger.
     */
    async create({
        userId,
        firstName,
        lastName,
        contactNumber = null,
        emergencyContact = null,
        bedId = null,
        status = 'ACTIVE'
    }, client = null) {
        const sql = `
            INSERT INTO tenants (user_id, first_name, last_name, contact_number, emergency_contact, bed_id, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING tenant_id, user_id, first_name, last_name, bed_id, status, created_at
        `;
        const params = [userId, firstName, lastName, contactNumber, emergencyContact, bedId, status];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const result = await this.query(sql, params);
        return result[0];
    }

    /**
     * Update tenant profile (limited fields for self, all for staff).
     */
    async update(tenantId, data, { isStaff = false } = {}, client = null) {
        const allowedFields = isStaff
            ? ['first_name', 'last_name', 'contact_number', 'emergency_contact', 'bed_id', 'status', 'unpaid_balance']
            : ['first_name', 'last_name', 'contact_number', 'emergency_contact'];

        const setClauses = [];
        const params = [tenantId];
        let paramIndex = 2;

        for (const [key, value] of Object.entries(data)) {
            const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
            if (allowedFields.includes(snakeKey)) {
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
            RETURNING tenant_id, user_id, first_name, last_name, bed_id, status, unpaid_balance, updated_at
        `;

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, params);
        return result[0] || null;
    }

    /**
     * Assign bed to tenant (used in bed assignment flow).
     * Must be called INSIDE a transaction with bed lock held.
     */
    async assignBed(client, tenantId, bedId) {
        const sql = `
            UPDATE tenants SET bed_id = $1, status = 'ACTIVE', updated_at = NOW()
            WHERE tenant_id = $2
            RETURNING tenant_id, bed_id, status
        `;
        const result = await this.queryWithClient(client, sql, [bedId, tenantId]);
        return result.rows[0] || null;
    }

    /**
     * Vacate bed from tenant (used in move-out flow).
     */
    async vacateBed(client, tenantId) {
        const sql = `
            UPDATE tenants SET bed_id = NULL, status = 'INACTIVE', updated_at = NOW()
            WHERE tenant_id = $1
            RETURNING tenant_id, bed_id, status
        `;
        const result = await this.queryWithClient(client, sql, [tenantId]);
        return result.rows[0] || null;
    }

    /**
     * Update unpaid balance (called after billing/payment).
     */
    async updateBalance(client, tenantId, amountDelta) {
        const sql = `
            UPDATE tenants SET unpaid_balance = unpaid_balance + $1, updated_at = NOW()
            WHERE tenant_id = $2
            RETURNING tenant_id, unpaid_balance
        `;
        const result = await this.queryWithClient(client, sql, [amountDelta, tenantId]);
        return result.rows[0] || null;
    }

    /**
     * Lock tenant FOR UPDATE (prevents concurrent status/balance changes).
     * Must be called INSIDE a transaction.
     */
    async lockForUpdate(client, tenantId) {
        return lockTenantForUpdate(client, tenantId);
    }

    /**
     * Get all tenants with PII (staff only).
     */
    async findAllWithPii({ limit = 100, offset = 0, status } = {}, client = null) {
        let sql = `SELECT * FROM tenants_pii_staff`;
        const params = [limit, offset];
        let paramIndex = 3;

        if (status) {
            sql += ` WHERE status = $${paramIndex}`;
            params.unshift(status);
            paramIndex++;
        }

        sql += ` ORDER BY created_at DESC LIMIT $1 OFFSET $2`;

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        const result = await this.query(sql, params);
        return result;
    }
}

module.exports = TenantRepository;