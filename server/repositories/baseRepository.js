// server/repositories/baseRepository.js
// Base repository with shared query helpers, RLS context, and transaction support

class BaseRepository {
    constructor(tableName, pool) {
        this.tableName = tableName;
        this.pool = pool;
    }

    /**
     * Execute a query using the pool (auto-get/release connection).
     * Use for standalone queries outside transactions.
     */
    async query(sql, params = []) {
        const client = await this.pool.connect();
        try {
            const result = await client.query(sql, params);
            return result.rows;
        } finally {
            client.release();
        }
    }

    /**
     * Execute a query using an existing transaction client.
     * Use INSIDE withTransaction() for multi-step operations.
     */
    queryWithClient(client, sql, params = []) {
        return client.query(sql, params);
    }

    /**
     * Set RLS context on a client/transaction.
     * Call at the start of each transaction.
     */
    async setRlsContext(client, { userId, role, encryptionKey }) {
        // set_config() is parameterizable; SET is not.
        // Both prefixes are set because the live DB's PII views read 'app.*'
        // while security SQL files use 'myapp.*' (schema drift, see STEP6 docs).
        const roleVal = role || '';
        const userVal = userId ? String(userId) : '';
        const keyVal = encryptionKey || '';
        await client.query(
            `SELECT set_config('myapp.user_role', $1, true), set_config('app.user_role', $1, true),
                    set_config('myapp.user_id', $2, true), set_config('app.current_user_id', $2, true),
                    set_config('myapp.encryption_key', $3, true), set_config('app.encryption_key', $3, true)`,
            [roleVal, userVal, keyVal]
        );
    }

    /**
     * Find by primary key.
     */
    async findById(id, client = null) {
        const sql = `SELECT * FROM ${this.tableName} WHERE ${this.getPkColumn()} = $1`;
        const params = [id];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows[0] || null;
        }
        const result = await this.query(sql, params);
        return result[0] || null;
    }

    /**
     * Find all records (with optional limit/offset).
     */
    async findAll({ limit = 100, offset = 0, orderBy = 'created_at DESC' } = {}, client = null) {
        const sql = `SELECT * FROM ${this.tableName} ORDER BY ${orderBy} LIMIT $1 OFFSET $2`;
        const params = [limit, offset];
        if (client) {
            const result = await this.queryWithClient(client, sql, params);
            return result.rows;
        }
        const result = await this.query(sql, params);
        return result;
    }

    /**
     * Get primary key column name (override in subclasses if different).
     */
    getPkColumn() {
        // Default: table_name + '_id' (e.g., users -> user_id)
        const singular = this.tableName.replace(/s$/, '');
        return `${singular}_id`;
    }
}

module.exports = BaseRepository;