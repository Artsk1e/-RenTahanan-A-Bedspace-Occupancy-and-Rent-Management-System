// server/utils/transaction.js
// Transaction safety layer with row-level locking (FOR UPDATE) to prevent double-booking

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
 * Acquire a row-level lock on a specific bed to prevent concurrent assignment (double-booking).
 * Must be called INSIDE a transaction (using withTransaction).
 * @param {object} client - The transaction client from pool.connect().
 * @param {number|string} bedId - The bed_id to lock.
 * @returns {Promise<object|null>} The locked bed row or null if not found.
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
 * Acquire row-level locks on multiple beds (e.g., for bulk operations).
 * Must be called INSIDE a transaction.
 * @param {object} client - The transaction client.
 * @param {number[]|string[]} bedIds - Array of bed_ids to lock.
 * @returns {Promise<object[]>} Array of locked bed rows.
 */
async function lockBedsForAssignment(client, bedIds) {
    if (!bedIds || bedIds.length === 0) return [];
    const placeholders = bedIds.map((_, i) => `$${i + 1}`).join(',');
    const result = await client.query(
        `SELECT bed_id, room_id, bed_code, status
         FROM beds
         WHERE bed_id IN (${placeholders})
         FOR UPDATE`,
        bedIds
    );
    return result.rows;
}

/**
 * Acquire a row-level lock on a tenant record (e.g., for status updates during move-out).
 * Must be called INSIDE a transaction.
 * @param {object} client - The transaction client.
 * @param {number|string} tenantId - The tenant_id to lock.
 * @returns {Promise<object|null>} The locked tenant row or null.
 */
async function lockTenantForUpdate(client, tenantId) {
    const result = await client.query(
        `SELECT tenant_id, user_id, first_name, last_name, bed_id, status, unpaid_balance
         FROM tenants
         WHERE tenant_id = $1
         FOR UPDATE`,
        [tenantId]
    );
    return result.rows[0] || null;
}

/**
 * Acquire a row-level lock on a contract record.
 * Must be called INSIDE a transaction.
 * @param {object} client - The transaction client.
 * @param {number|string} contractId - The contract_id to lock.
 * @returns {Promise<object|null>} The locked contract row or null.
 */
async function lockContractForUpdate(client, contractId) {
    const result = await client.query(
        `SELECT contract_id, tenant_id, bed_id, monthly_rate, advance_rent_paid, deposit_paid, status
         FROM contracts
         WHERE contract_id = $1
         FOR UPDATE`,
        [contractId]
    );
    return result.rows[0] || null;
}

/**
 * Acquire a row-level lock on a billing statement for payment processing.
 * Must be called INSIDE a transaction.
 * @param {object} client - The transaction client.
 * @param {number|string} billingStatementId - The billing_statement_id to lock.
 * @returns {Promise<object|null>} The locked billing statement row or null.
 */
async function lockBillingStatementForPayment(client, billingStatementId) {
    const result = await client.query(
        `SELECT billing_statement_id, contract_id, tenant_id, amount_due, status, overdue_warning_count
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
 * Must be called INSIDE a transaction to prevent race conditions.
 * @param {object} client - The transaction client.
 * @returns {Promise<string>} Unique OR number.
 */
async function generateUniqueOrNumber(client) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `OR-${today}-`;

    // Lock the payments table for the day's sequence to prevent duplicates
    // Using advisory lock for lighter contention than table lock
    const lockKey = `or_sequence_${today}`;
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [lockKey]);

    const result = await client.query(
        `SELECT COALESCE(MAX(CAST(SUBSTRING(or_number FROM '[0-9]{4}$') AS INT)), 0) as max_seq
         FROM payments
         WHERE or_number LIKE $1`,
        [`${prefix}%`]
    );

    const nextSeq = (result.rows[0]?.max_seq || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

module.exports = {
    withTransaction,
    lockBedForAssignment,
    lockBedsForAssignment,
    lockTenantForUpdate,
    lockContractForUpdate,
    lockBillingStatementForPayment,
    generateUniqueOrNumber,
};