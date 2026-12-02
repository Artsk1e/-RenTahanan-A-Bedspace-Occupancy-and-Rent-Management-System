// server/repositories/userRepository.js
// User data access: authentication, profile, role management

const BaseRepository = require('./baseRepository');

class UserRepository extends BaseRepository {
    constructor(pool) {
        super('users', pool);
    }

    getPkColumn() {
        return 'user_id';
    }

    /**
     * Find user by username (for login).
     */
    async findByUsername(username, client = null) {
        const sql = `SELECT user_id, username, password_hash, role, created_at FROM users WHERE username = $1`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [username]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [username]);
        return result[0] || null;
    }

    /**
     * Create new user (used by registration).
     */
    async create({ username, passwordHash, role = 'TENANT' }, client = null) {
        const sql = `
            INSERT INTO users (username, password_hash, role)
            VALUES ($1, $2, $3)
            RETURNING user_id, username, role, created_at
        `;
        const params = [username, passwordHash, role];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0];
        }
        const result = await this.query(sql, params);
        return result[0];
    }

    /**
     * Update user role (admin only).
     */
    async updateRole(userId, role, client = null) {
        const sql = `
            UPDATE users SET role = $1, updated_at = NOW()
            WHERE user_id = $2
            RETURNING user_id, username, role, updated_at
        `;
        if (client) {
            const result = await this.queryWithClient(client, sql, [role, userId]);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, [role, userId]);
        return result[0] || null;
    }

    /**
     * Get all users (admin only).
     */
    async findAll({ limit = 100, offset = 0 } = {}, client = null) {
        const sql = `SELECT user_id, username, role, created_at FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2`;
        if (client) {
            const result = await this.queryWithClient(client, sql, [limit, offset]);
            return result.rows;
        }
        const result = await this.query(sql, [limit, offset]);
        return result;
    }
}

module.exports = UserRepository;