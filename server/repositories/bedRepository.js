// server/repositories/bedRepository.js
// Bed data access: occupancy derived via active contracts JOIN (pure ERD — no beds.tenant_id column)

const BaseRepository = require('./baseRepository');
const { lockBedForAssignment, lockBedsForAssignment } = require('../utils/transaction');

class BedRepository extends BaseRepository {
    constructor(pool) {
        super('beds', pool);
    }

    getPkColumn() {
        return 'bed_id';
    }

    async findAll(client = null) {
        const sql = `
            SELECT b.bed_id, b.room_id, b.bed_code, b.status,
                   c.tenant_id,
                   b.created_at, b.updated_at
            FROM beds b
            LEFT JOIN contracts c ON c.bed_id = b.bed_id AND c.status = 'ACTIVE'
            ORDER BY b.bed_id ASC
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, []);
            return result.rows;
        }
        return this.query(sql, []);
    }

    async findByRoomId(roomId, { includeVacantOnly = false } = {}, client = null) {
        let sql = `
            SELECT b.bed_id, b.room_id, b.bed_code, b.status,
                   c.tenant_id,
                   b.created_at, b.updated_at
            FROM beds b
            LEFT JOIN contracts c ON c.bed_id = b.bed_id AND c.status = 'ACTIVE'
            WHERE b.room_id = $1
        `;
        const params = [roomId];

        if (includeVacantOnly) {
            sql += ` AND b.status = 'VACANT' AND c.contract_id IS NULL`;
        }

        sql += ` ORDER BY b.bed_code`;

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        return this.query(sql, params);
    }

    async findVacant({ limit = 100 } = {}, client = null) {
        const sql = `
            SELECT b.bed_id, b.room_id, b.bed_code, b.status,
                   r.room_number, r.type, r.floor_level
            FROM beds b
            JOIN rooms r ON r.room_id = b.room_id
            LEFT JOIN contracts c ON c.bed_id = b.bed_id AND c.status = 'ACTIVE'
            WHERE b.status = 'VACANT' AND r.status = 'ACTIVE' AND c.contract_id IS NULL
            ORDER BY r.room_number, b.bed_code
            LIMIT $1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [limit]);
            return result.rows;
        }
        return this.query(sql, [limit]);
    }

    async lockForAssignment(client, bedId) {
        return lockBedForAssignment(client, bedId);
    }

    async lockMultipleForAssignment(client, bedIds) {
        return lockBedsForAssignment(client, bedIds);
    }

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
        const rows = await this.query(sql, params);
        return rows[0];
    }

    async updateStatus(bedId, status, client = null) {
        const validStatuses = ['VACANT', 'OCCUPIED', 'OVERDUE', 'UNAVAILABLE'];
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
        const rows = await this.query(sql, [status, bedId]);
        return rows[0] || null;
    }

    async cascadeStatusByRoom(roomId, fromStatus, toStatus, client) {
        const validStatuses = ['VACANT', 'OCCUPIED', 'OVERDUE', 'UNAVAILABLE'];
        if (!validStatuses.includes(fromStatus) || !validStatuses.includes(toStatus)) {
            throw new Error(`Invalid bed status transition: ${fromStatus} -> ${toStatus}`);
        }

        const sql = `
            UPDATE beds b
            SET status = $3, updated_at = NOW()
            WHERE b.room_id = $1
              AND b.status = $2
              AND NOT EXISTS (
                  SELECT 1 FROM contracts c
                  WHERE c.bed_id = b.bed_id AND c.status = 'ACTIVE'
              )
            RETURNING b.bed_id, b.room_id, b.bed_code, b.status, b.updated_at
        `;
        const result = await this.queryWithClient(client, sql, [roomId, fromStatus, toStatus]);
        return result.rows;
    }

    async delete(bedId, client = null) {
        const checkSql = `
            SELECT b.status, c.contract_id
            FROM beds b
            LEFT JOIN contracts c ON c.bed_id = b.bed_id AND c.status = 'ACTIVE'
            WHERE b.bed_id = $1
        `;
        const rows = client
            ? (await this.queryWithClient(client, checkSql, [bedId])).rows
            : await this.query(checkSql, [bedId]);

        const bed = rows[0];
        if (!bed) return null;
        if (bed.status !== 'VACANT' || bed.contract_id) {
            throw new Error('Cannot delete occupied or non-vacant bed');
        }

        const sql = `DELETE FROM beds WHERE bed_id = $1 RETURNING bed_id`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const deletedRows = await this.query(sql, [bedId]);
        return deletedRows[0] || null;
    }

    async findWithRoom(bedId, client = null) {
        const sql = `
            SELECT b.bed_id, b.bed_code, b.status,
                   c.tenant_id,
                   r.room_id, r.room_number, r.type, r.capacity, r.floor_level, r.status AS room_status
            FROM beds b
            JOIN rooms r ON r.room_id = b.room_id
            LEFT JOIN contracts c ON c.bed_id = b.bed_id AND c.status = 'ACTIVE'
            WHERE b.bed_id = $1
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [bedId]);
            return result.rows[0] || null;
        }
        const rows = await this.query(sql, [bedId]);
        return rows[0] || null;
    }
}

module.exports = BedRepository;
