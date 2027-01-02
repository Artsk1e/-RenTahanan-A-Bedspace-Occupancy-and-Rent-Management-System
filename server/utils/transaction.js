// server/utils/transaction.js
// Transaction safety layer with RLS session helpers and row-level locking (FOR UPDATE)

const pool = require('../config/db');

/**
 * Execute a callback within a PostgreSQL transaction with automatic commit/rollback.
 * @param {Function} callback - Async function receiving a client with query method.
 * @returns {Promise<any>} Result of the callback.
 */
async function withTransaction(callback) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

/**
 * Apply transaction-local RLS and encryption session variables on an open transaction client.
 * Uses set_config(..., true) so values are parameterizable and vanish automatically on COMMIT/ROLLBACK.
 */
async function applyRlsContext(client, userContext = {}) {
    const roleVal = userContext?.role || '';
    const userVal = userContext?.userId ? String(userContext.userId) : '';
    const keyVal = userContext?.encryptionKey ?? process.env.MASTER_KEY ?? '';
    await client.query(
        `SELECT set_config('myapp.user_role', $1, true), set_config('app.user_role', $1, true),
                set_config('myapp.user_id', $2, true), set_config('app.current_user_id', $2, true),
                set_config('myapp.encryption_key', $3, true), set_config('app.encryption_key', $3, true)`,
        [roleVal, userVal, keyVal]
    );
}

/**
 * Execute a callback inside a transaction with transaction-local RLS context set.
 * @param {{ userId?: number, role?: string, encryptionKey?: string }} userContext
 * @param {Function} callback - Async function receiving the pg transaction client.
 */
async function withRls(userContext, callback) {
    const client = await pool.connect();
    try {
        const roleVal = String(userContext?.role || '').replace(/\0/g, '');
        const userVal = userContext?.userId ? String(userContext.userId).replace(/\0/g, '') : '';
        const keyVal = String(userContext?.encryptionKey ?? process.env.MASTER_KEY ?? '').replace(/\0/g, '');
        const r = client.escapeLiteral(roleVal);
        const u = client.escapeLiteral(userVal);
        const k = client.escapeLiteral(keyVal);
        // Simple-query multi-statement flushes BEGIN + set_config in 1 real WAN RTT (vs 2).
        await client.query(
            `BEGIN; SELECT set_config('myapp.user_role', ${r}, true), set_config('app.user_role', ${r}, true), set_config('myapp.user_id', ${u}, true), set_config('app.current_user_id', ${u}, true), set_config('myapp.encryption_key', ${k}, true), set_config('app.encryption_key', ${k}, true);`
        );
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        try {
            await client.query('ROLLBACK');
        } catch (_) {
            // Preserve original error if connection already aborted/dropped
        }
        throw error;
    } finally {
        client.release();
    }
}

/**
 * Resolve the tenant_id owned by a given user_id (for strict TENANT IDOR checks).
 */
async function resolveTenantIdForUser(client, userId) {
    if (!userId) return null;
    const result = await client.query(
        `SELECT tenant_id FROM tenants WHERE user_id = $1 LIMIT 1`,
        [userId]
    );
    return result.rows[0]?.tenant_id || null;
}

/**
 * Acquire a row-level lock on a specific bed to prevent concurrent assignment (double-booking).
 * Must be called INSIDE a transaction (pure ERD columns only).
 */
async function lockBedForAssignment(client, bedId) {
    const result = await client.query(
        `SELECT bed_id, room_id, bed_code, status
         FROM beds
         WHERE bed_id = $1
         FOR UPDATE`,
        [bedId]
    );
    return result.rows[0] || null;
}

/**
 * Acquire row-level locks on multiple beds in deterministic ascending order (prevents deadlocks).
 */
async function lockBedsForAssignment(client, bedIds) {
    if (!bedIds || bedIds.length === 0) return [];
    const sortedIds = [...new Set(bedIds.map(Number))].sort((a, b) => a - b);
    const result = await client.query(
        `SELECT bed_id, room_id, bed_code, status
         FROM beds
         WHERE bed_id = ANY($1::int[])
         ORDER BY bed_id ASC
         FOR UPDATE`,
        [sortedIds]
    );
    return result.rows;
}

/**
 * Acquire a row-level lock on a tenant record (pure ERD columns only — no derived bed_id/unpaid_balance).
 */
async function lockTenantForUpdate(client, tenantId) {
    const result = await client.query(
        `SELECT tenant_id, user_id, first_name, last_name, status
         FROM tenants
         WHERE tenant_id = $1
         FOR UPDATE`,
        [tenantId]
    );
    return result.rows[0] || null;
}

/**
 * Acquire a row-level lock on a contract record.
 */
async function lockContractForUpdate(client, contractId) {
    const result = await client.query(
        `SELECT contract_id, tenant_id, bed_id, created_by_user_id, start_date, end_date,
                monthly_rate, advance_rent_paid, deposit_paid, signature_base64, status
         FROM contracts
         WHERE contract_id = $1
         FOR UPDATE`,
        [contractId]
    );
    return result.rows[0] || null;
}

/**
 * Acquire a row-level lock on a billing statement for payment processing.
 */
async function lockBillingStatementForPayment(client, billingStatementId) {
    const result = await client.query(
        `SELECT billing_statement_id, contract_id, tenant_id, billing_date, due_date,
                amount_due, status, overdue_warning_count, eviction_eligible_date
         FROM billing_statements
         WHERE billing_statement_id = $1
         FOR UPDATE`,
        [billingStatementId]
    );
    return result.rows[0] || null;
}

/**
 * Helper to generate a unique Official Receipt (OR) number inside a transaction.
 * Format: OR-YYYYMMDD-XXXX (sequential per day).
 */
async function generateUniqueOrNumber(client) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `OR-${today}-`;

    const lockKey = `or_sequence_${today}`;
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [lockKey]);

    const result = await client.query(
        `SELECT COALESCE(MAX(CAST(SUBSTRING(or_number FROM '^OR-[0-9]{8}-([0-9]+)$') AS INT)), 0) AS max_seq
         FROM payments
         WHERE or_number LIKE $1`,
        [`${prefix}%`]
    );

    const nextSeq = (result.rows[0]?.max_seq || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

module.exports = {
    withTransaction,
    applyRlsContext,
    withRls,
    resolveTenantIdForUser,
    lockBedForAssignment,
    lockBedsForAssignment,
    lockTenantForUpdate,
    lockContractForUpdate,
    lockBillingStatementForPayment,
    generateUniqueOrNumber,
};
