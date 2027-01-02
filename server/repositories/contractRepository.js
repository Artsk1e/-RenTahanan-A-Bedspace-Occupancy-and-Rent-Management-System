// server/repositories/contractRepository.js
// Contract data access: full ERD lifecycle, billing generation, completion/termination

const BaseRepository = require('./baseRepository');
const { lockContractForUpdate } = require('../utils/transaction');

class ContractRepository extends BaseRepository {
    constructor(pool) {
        super('contracts', pool);
    }

    getPkColumn() {
        return 'contract_id';
    }

    async findActiveByTenantId(tenantId, client = null) {
        const sql = `
            SELECT c.*, b.bed_code, r.room_number
            FROM contracts c
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.tenant_id = $1 AND c.status = 'ACTIVE'
            ORDER BY c.start_date DESC, c.contract_id DESC
            LIMIT 1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [tenantId]);
        return rows[0] || null;
    }

    async findByTenantId(tenantId, client = null) {
        const sql = `
            SELECT c.*, b.bed_code, r.room_number
            FROM contracts c
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.tenant_id = $1
            ORDER BY c.start_date DESC, c.contract_id DESC
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId]);
            return result.rows;
        }
        return this.query(sql, [tenantId]);
    }

    async findActiveByBedId(bedId, client = null) {
        const sql = `
            SELECT c.*, t.first_name, t.last_name, b.bed_code, r.room_number
            FROM contracts c
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.bed_id = $1 AND c.status = 'ACTIVE'
            LIMIT 1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [bedId]);
        return rows[0] || null;
    }

    async create({
        tenantId,
        bedId,
        createdByUserId = null,
        monthlyRate,
        advanceRentPaid = 0,
        depositPaid = 0,
        startDate,
        endDate,
        signatureBase64 = null,
        status = 'ACTIVE'
    }, client = null) {
        const start = startDate || new Date().toISOString().slice(0, 10);
        let end = endDate;
        if (!end) {
            const d = new Date(`${start}T00:00:00Z`);
            d.setUTCMonth(d.getUTCMonth() + 6);
            end = d.toISOString().slice(0, 10);
        }

        const sql = `
            INSERT INTO contracts (
                tenant_id, bed_id, created_by_user_id, monthly_rate,
                advance_rent_paid, deposit_paid, start_date, end_date,
                signature_base64, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING contract_id, tenant_id, bed_id, created_by_user_id, monthly_rate,
                      advance_rent_paid, deposit_paid, start_date, end_date,
                      signature_base64, status, created_at
        `;
        const params = [
            tenantId,
            bedId,
            createdByUserId,
            monthlyRate,
            advanceRentPaid,
            depositPaid,
            start,
            end,
            signatureBase64,
            status
        ];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const rows = await this.query(sql, params);
        return rows[0];
    }

    async complete(client, contractId, endDate = new Date().toISOString().slice(0, 10)) {
        const sql = `
            UPDATE contracts SET status = 'COMPLETED', end_date = $1, updated_at = NOW()
            WHERE contract_id = $2
            RETURNING contract_id, tenant_id, bed_id, status, end_date
        `;
        const result = await this.queryWithClient(client, sql, [endDate, contractId]);
        return result.rows[0] || null;
    }

    async terminate(client, contractId, endDate = new Date().toISOString().slice(0, 10)) {
        const sql = `
            UPDATE contracts SET status = 'TERMINATED', end_date = $1, updated_at = NOW()
            WHERE contract_id = $2
            RETURNING contract_id, tenant_id, bed_id, status, end_date
        `;
        const result = await this.queryWithClient(client, sql, [endDate, contractId]);
        return result.rows[0] || null;
    }

    async lockForUpdate(client, contractId) {
        return lockContractForUpdate(client, contractId);
    }

    async findAllActive({ limit = 100, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT c.*, t.first_name, t.last_name, b.bed_code, r.room_number
            FROM contracts c
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.status = 'ACTIVE'
            ORDER BY c.created_at DESC
            LIMIT $1 OFFSET $2
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [limit, offset]);
            return result.rows;
        }
        return this.query(sql, [limit, offset]);
    }

    async findAll({ limit = 500, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT c.*, t.first_name AS tenant_first_name, t.last_name AS tenant_last_name,
                   b.bed_code, r.room_number
            FROM contracts c
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            ORDER BY c.start_date DESC, c.contract_id DESC
            LIMIT $1 OFFSET $2
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [limit, offset]);
            return result.rows;
        }
        return this.query(sql, [limit, offset]);
    }

    async updateActiveRatesByRoomType({ quad, double, single }, client = null) {
        const sql = `
            UPDATE contracts c
            SET monthly_rate = CASE r.type
                WHEN 'QUAD' THEN $1::numeric(10, 2)
                WHEN 'DOUBLE' THEN $2::numeric(10, 2)
                WHEN 'SINGLE' THEN $3::numeric(10, 2)
                ELSE c.monthly_rate
            END,
            updated_at = NOW()
            FROM beds b
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.bed_id = b.bed_id
              AND c.status = 'ACTIVE'
              AND r.type IN ('QUAD', 'DOUBLE', 'SINGLE')
            RETURNING c.contract_id, c.bed_id, c.monthly_rate, r.type
        `;
        const params = [quad, double, single];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        return this.query(sql, params);
    }

    async findWithDetails(contractId, client = null) {
        const sql = `
            SELECT c.*, t.first_name, t.last_name, t.user_id,
                   b.bed_code, r.room_number
            FROM contracts c
            JOIN tenants t ON t.tenant_id = c.tenant_id
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.contract_id = $1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [contractId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [contractId]);
        return rows[0] || null;
    }
}

module.exports = ContractRepository;
