// server/repositories/roomRepository.js
// Room data access: CRUD, capacity, active rooms

const BaseRepository = require('./baseRepository');

class RoomRepository extends BaseRepository {
    constructor(pool) {
        super('rooms', pool);
    }

    getPkColumn() {
        return 'room_id';
    }

    /**
     * Get all active rooms (for tenant viewing).
     */
    async findActive({ limit = 100, offset = 0 } = {}, client = null) {
        const sql = `
            SELECT room_id, room_number, type, capacity, floor_level, status, created_at
            FROM rooms
            WHERE status = 'ACTIVE'
            ORDER BY room_number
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
     * Get room with bed count summary.
     */
    async findWithBedSummary(roomId, client = null) {
        const sql = `
            SELECT
                r.room_id, r.room_number, r.type, r.capacity, r.floor_level, r.status,
                COUNT(b.bed_id) as total_beds,
                COUNT(CASE WHEN b.status = 'VACANT' THEN 1 END) as vacant_beds,
                COUNT(CASE WHEN b.status = 'OCCUPIED' THEN 1 END) as occupied_beds
            FROM rooms r
            LEFT JOIN beds b ON b.room_id = r.room_id
            WHERE r.room_id = $1
            GROUP BY r.room_id
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [roomId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [roomId]);
        return result[0] || null;
    }

    /**
     * Create new room.
     */
    async create({ roomNumber, type, capacity, floorLevel, status = 'ACTIVE' }, client = null) {
        const sql = `
            INSERT INTO rooms (room_number, type, capacity, floor_level, status)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING room_id, room_number, type, capacity, floor_level, status, created_at
        `;
        const params = [roomNumber, type, capacity, floorLevel, status];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const result = await this.query(sql, params);
        return result[0];
    }

    /**
     * Update room (staff only).
     */
    async update(roomId, data, client = null) {
        const allowedFields = ['room_number', 'type', 'capacity', 'floor_level', 'status'];
        const setClauses = [];
        const params = [roomId];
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
            UPDATE rooms SET ${setClauses.join(', ')}
            WHERE room_id = $1
            RETURNING room_id, room_number, type, capacity, floor_level, status, updated_at
        `;

        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, params);
        return result[0] || null;
    }

    /**
     * Delete room (only if no beds/tenants).
     */
    async delete(roomId, client = null) {
        // Check for existing beds first
        const bedCheck = await this.queryWithClient(client || await this.pool.connect(),
            `SELECT COUNT(*) as count FROM beds WHERE room_id = $1`, [roomId]);
        if (bedCheck.rows[0].count > 0) {
            throw new Error('Cannot delete room with existing beds');
        }

        const sql = `DELETE FROM rooms WHERE room_id = $1 RETURNING room_id`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [roomId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [roomId]);
        return result[0] || null;
    }
}

module.exports = RoomRepository;