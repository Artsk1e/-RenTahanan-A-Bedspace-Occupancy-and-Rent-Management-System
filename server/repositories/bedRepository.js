// server/repositories/bedRepository.js
// Bed data access: CRUD, assignment, vacancy, locking (CRITICAL for double-booking prevention)

const BaseRepository = require('./baseRepository');
const { lockBedForAssignment, lockBedsForAssignment } = require('../utils/transaction');

class BedRepository extends BaseRepository {
    constructor(pool) {
        super('beds', pool);
    }

    getPkColumn() {
        return 'bed_id';
    }

    /**
     * Get beds by room (with occupancy status).
     */
    async findByRoomId(roomId, { includeVacantOnly = false } = {}, client = null) {
        let sql = `
            SELECT bed_id, room_id, bed_code, status, tenant_id, created_at, updated_at
            FROM beds
            WHERE room_id = $1
        `;
        const params = [roomId];

        if (includeVacantOnly) {
            sql += ` AND status = 'VACANT'`;
        }

        sql += ` ORDER BY bed_code`;

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        const result = await this.query(sql, params);
        return result;
    }

    /**
     * Find vacant beds across all active rooms (for assignment).
     */
    async findVacant({ limit = 50 } = {}, client = null) {
        const sql = `
            SELECT b.bed_id, b.room_id, b.bed_code, b.status, r.room_number, r.type
            FROM beds b
            JOIN rooms r ON r.room_id = b.room_id
            WHERE b.status = 'VACANT' AND r.status = 'ACTIVE'
            ORDER BY r.room_number, b.bed_code
            LIMIT $1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [limit]);
            return result.rows;
        }
        const result = await this.query(sql, [limit]);
        return result;
    }

    /**
     * Lock specific bed FOR UPDATE (prevents double-booking).
     * MUST be called INSIDE a transaction.
     */
    async lockForAssignment(client, bedId) {
        return lockBedForAssignment(client, bedId);
    }

    /**
     * Lock multiple beds FOR UPDATE (bulk operations).
     * MUST be called INSIDE a transaction.
     */
    async lockMultipleForAssignment(client, bedIds) {
        return lockBedsForAssignment(client, bedIds);
    }

    /**
     * Assign tenant to bed (updates bed status + tenant_id).
     * MUST be called INSIDE a transaction with bed lock held.
     */
    async assignTenant(client, bedId, tenantId) {
        const sql = `
            UPDATE beds SET status = 'OCCUPIED', tenant_id = $1, updated_at = NOW()
            WHERE bed_id = $2
            RETURNING bed_id, room_id, bed_code, status, tenant_id
        `;
        const result = await this.queryWithClient(client, sql, [tenantId, bedId]);
        return result.rows[0] || null;
    }

    /**
     * Vacate bed (clear tenant, set status to VACANT).
     */
    async vacate(client, bedId) {
        const sql = `
            UPDATE beds SET status = 'VACANT', tenant_id = NULL, updated_at = NOW()
            WHERE bed_id = $1
            RETURNING bed_id, room_id, bed_code, status
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [bedId]);
        return result[0] || null;
    }

    /**
     * Create new bed (staff only).
     */
    async create({ roomId, bedCode, status = 'VACANT' }, client = null) {
        const sql = `
            INSERT INTO beds (room_id, bed_code, status)
            VALUES ($1, $2, $3)
            RETURNING bed_id, room_id, bed_code, status, created_at
        `;
        const params = [roomId, bedCode, status];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const result = await this.query(sql, params);
        return result[0];
    }

    /**
     * Update bed status (staff only).
     */
    async updateStatus(bedId, status, client = null) {
        const validStatuses = ['VACANT', 'OCCUPIED', 'MAINTENANCE', 'RESERVED'];
        if (!validStatuses.includes(status)) {
            throw new Error(`Invalid status: ${status}`);
        }

        const sql = `
            UPDATE beds SET status = $1, updated_at = NOW()
            WHERE bed_id = $2
            RETURNING bed_id, room_id, bed_code, status, updated_at
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [status, bedId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [status, bedId]);
        return result[0] || null;
    }

    /**
     * Delete bed (only if vacant).
     */
    async delete(bedId, client = null) {
        const checkSql = `SELECT status, tenant_id FROM beds WHERE bed_id = $1`;
        const checkResult = client
            ? await this.queryWithClient(client, checkSql, [bedId])
            : await this.query(checkSql, [bedId]);

        const bed = checkResult.rows[0];
        if (!bed) return null;
        if (bed.status !== 'VACANT' || bed.tenant_id) {
            throw new Error('Cannot delete occupied or non-vacant bed');
        }

        const sql = `DELETE FROM beds WHERE bed_id = $1 RETURNING bed_id`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [bedId]);
        return result[0] || null;
    }

    /**
     * Get bed with room info (for display).
     */
    async findWithRoom(bedId, client = null) {
        const sql = `
            SELECT b.bed_id, b.bed_code, b.status, b.tenant_id,
                   r.room_id, r.room_number, r.type, r.capacity
            FROM beds b
            JOIN rooms r ON r.room_id = b.room_id
            WHERE b.bed_id = $1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [bedId]);
        return result[0] || null;
    }
}

module.exports = BedRepository;