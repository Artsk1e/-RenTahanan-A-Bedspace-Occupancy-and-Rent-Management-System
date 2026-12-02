// server/repositories/contractRepository.js
// Contract data access: lifecycle, billing generation, termination

const BaseRepository = require('./baseRepository');
const { lockContractForUpdate } = require('../utils/transaction');

class ContractRepository extends BaseRepository {
    constructor(pool) {
        super('contracts', pool);
    }

    getPkColumn() {
        return 'contract_id';
    }

    /**
     * Find active contract by tenant.
     */
    async findActiveByTenantId(tenantId, client = null) {
        const sql = `
            SELECT c.*, b.bed_code, r.room_number
            FROM contracts c
            JOIN beds b ON b.bed_id = c.bed_id
            JOIN rooms r ON r.room_id = b.room_id
            WHERE c.tenant_id = $1 AND c.status = 'ACTIVE'
            ORDER BY c.created_at DESC
            LIMIT 1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [tenantId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [tenantId]);
        return result[0] || null;
    }

    /**
     * Find active contract by bed (for availability check).
     */
    async findActiveByBedId(bedId, client = null) {
        const sql = `
            SELECT * FROM contracts
            WHERE bed_id = $1 AND status = 'ACTIVE'
            LIMIT 1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [bedId]);
        return result[0] || null;
    }

    /**
     * Create new contract (advance rent + deposit required).
     * MUST be called INSIDE a transaction.
     */
    async create({
        tenantId,
        bedId,
        monthlyRate,
        advanceRentPaid = 0,
        depositPaid = 0,
        startDate = new Date(),
        endDate = null,
        status = 'ACTIVE'
    }, client = null) {
        const sql = `
            INSERT INTO contracts (
                tenant_id, bed_id, monthly_rate, advance_rent_paid, deposit_paid,
                start_date, end_date, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING contract_id, tenant_id, bed_id, monthly_rate, advance_rent_paid,
                      deposit_paid, start_date, end_date, status, created_at
        `;
        const params = [tenantId, bedId, monthlyRate, advanceRentPaid, depositPaid, startDate, endDate, status];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const result = await this.query(sql, params);
        return result[0];
    }

    /**
     * Terminate contract (move-out).
     * MUST be called INSIDE a transaction with contract lock.
     */
    async terminate(client, contractId, endDate = new Date()) {
        const sql = `
            UPDATE contracts SET status = 'TERMINATED', end_date = $1, updated_at = NOW()
            WHERE contract_id = $2
            RETURNING contract_id, tenant_id, bed_id, status, end_date
        `;
        const result = await this.queryWithClient(client, sql, [endDate, contractId]);
        return result.rows[0] || null;
    }

    /**
     * Lock contract FOR UPDATE (prevents concurrent billing/termination).
     * MUST be called INSIDE a transaction.
     */
    async lockForUpdate(client, contractId) {
        return lockContractForUpdate(client, contractId);
    }

    /**
     * Get all active contracts with tenant/bed/room info (staff).
     */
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
        const result = await this.query(sql, [limit, offset]);
        return result;
    }

    /**
     * Get contract with full details (for billing/payment).
     */
    async findWithDetails(contractId, client = null) {
        const sql = `
            SELECT c.*, t.first_name, t.last_name, t.user_id,
                   b.bed_code, r.room_number, c.monthly_rate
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
        const result = await this.query(sql, [contractId]);
        return result[0] || null;
    }
}

module.exports = ContractRepository;