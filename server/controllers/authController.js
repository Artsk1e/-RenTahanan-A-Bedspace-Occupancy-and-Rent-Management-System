// server/controllers/authController.js
const pool = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/password');
const { signToken } = require('../utils/jwt');
const { withTransaction } = require('../utils/transaction');

/**
 * Handle user login:
 * - Validates credentials against users table.
 * - Returns JWT token and user profile.
 */
async function login(req, res) {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    try {
        const client = await pool.connect();
        try {
            const result = await client.query(
                `SELECT user_id, username, password_hash, role FROM users WHERE username = $1`,
                [username]
            );

            if (result.rows.length === 0) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }

            const user = result.rows[0];
            const isValid = await comparePassword(password, user.password_hash);

            if (!isValid) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }

            // One-time Rules & Regulations flag (ADR-008): stored as a
            // RULES_ACKNOWLEDGED row in activity_logs — no schema change.
            // activity_logs has FORCE RLS with no tenant-SELECT policy, so this
            // single parameterized boolean check runs in a transaction-local
            // OWNER context; the local setting dies at COMMIT and cannot leak
            // into the pooled connection. No log content is exposed.
            let rulesAcknowledged = true;
            if (user.role === 'TENANT') {
                await client.query('BEGIN');
                try {
                    await client.query(`SELECT set_config('myapp.user_role', 'OWNER', true)`);
                    const ackRes = await client.query(
                        `SELECT EXISTS (
                            SELECT 1 FROM activity_logs
                            WHERE user_id = $1 AND action = 'RULES_ACKNOWLEDGED'
                        ) AS acknowledged`,
                        [user.user_id]
                    );
                    rulesAcknowledged = ackRes.rows[0].acknowledged;
                } finally {
                    await client.query('COMMIT');
                }
            }

            // Generate JWT
            const token = signToken({
                userId: user.user_id,
                username: user.username,
                role: user.role,
            });

            return res.json({
                message: 'Login successful',
                token,
                user: {
                    userId: user.user_id,
                    username: user.username,
                    role: user.role,
                    rulesAcknowledged,
                },
            });
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ error: 'Internal server error during login' });
    }
}

/**
 * Handle tenant self-registration:
 * - Creates user account (role = TENANT) and corresponding tenant profile.
 */
async function registerTenant(req, res) {
    const { username, password, firstName, lastName, contactNumber, emergencyContact, bedId } = req.body;

    if (!username || !password || !firstName || !lastName) {
        return res.status(400).json({ error: 'Missing required fields (username, password, firstName, lastName)' });
    }

    try {
        const result = await withTransaction(async (client) => {
            // Set session context for RLS / encryption key
            if (process.env.MASTER_KEY) {
                await client.query(`SET myapp.encryption_key = $1`, [process.env.MASTER_KEY]);
            }
            await client.query(`SET myapp.user_role = 'OWNER'`); // Admin-like action for registration

            // Check if username exists
            const existingUser = await client.query(`SELECT user_id FROM users WHERE username = $1`, [username]);
            if (existingUser.rows.length > 0) {
                throw new Error('Username already taken');
            }

            // Hash password with cost 12
            const passwordHash = await hashPassword(password);

            // Insert user
            const userRes = await client.query(
                `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, 'TENANT') RETURNING user_id, username, role`,
                [username, passwordHash]
            );
            const newUser = userRes.rows[0];

            // Insert tenant profile
            // Note: contact_number and emergency_contact will be auto-encrypted by the trigger in 02_p0_column_encryption.sql
            const tenantRes = await client.query(
                `INSERT INTO tenants (user_id, first_name, last_name, contact_number, emergency_contact, bed_id, status)
                 VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
                 RETURNING tenant_id, first_name, last_name, status`,
                [newUser.user_id, firstName, lastName, contactNumber || null, emergencyContact || null, bedId || null]
            );
            const newTenant = tenantRes.rows[0];

            return { newUser, newTenant };
        });

        // Generate token
        const token = signToken({
            userId: result.newUser.user_id,
            username: result.newUser.username,
            role: result.newUser.role,
        });

        return res.status(201).json({
            message: 'Tenant registered successfully',
            token,
            user: result.newUser,
            tenant: result.newTenant,
        });
    } catch (error) {
        console.error('Registration error:', error);
        if (error.message === 'Username already taken') {
            return res.status(409).json({ error: error.message });
        }
        return res.status(500).json({ error: 'Internal server error during registration' });
    }
}

/**
 * Get current authenticated user profile.
 */
async function getMe(req, res) {
    try {
        const client = await pool.connect();
        try {
            // Set session context
            await client.query(`SET myapp.user_role = $1`, [req.user.role]);
            await client.query(`SET myapp.user_id = $1`, [req.user.userId]);
            if (process.env.MASTER_KEY) {
                await client.query(`SET myapp.encryption_key = $1`, [process.env.MASTER_KEY]);
            }

            const userRes = await client.query(
                `SELECT user_id, username, role, created_at FROM users WHERE user_id = $1`,
                [req.user.userId]
            );

            if (userRes.rows.length === 0) {
                return res.status(404).json({ error: 'User not found' });
            }

            const user = userRes.rows[0];
            let tenantProfile = null;

            if (user.role === 'TENANT') {
                const tenantRes = await client.query(
                    `SELECT tenant_id, first_name, last_name, contact_number, emergency_contact, bed_id, status, unpaid_balance 
                     FROM tenants_pii_self WHERE user_id = $1`,
                    [user.user_id]
                );
                tenantProfile = tenantRes.rows[0] || null;
            }

            return res.json({
                user,
                tenantProfile,
            });
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('GetMe error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}

/**
 * Record the tenant's one-time acknowledgment of the Rules & Regulations
 * (ADR-008): a single RULES_ACKNOWLEDGED row in activity_logs — no schema
 * change. Idempotent via WHERE NOT EXISTS.
 */
async function acknowledgeRules(req, res) {
    try {
        await withTransaction(async (client) => {
            // audit_insert RLS policy requires a role context (TENANT allowed);
            // set_config(..., true) keeps it transaction-local (house pattern
            // from BaseRepository.setRlsContext).
            await client.query(
                `SELECT set_config('myapp.user_role', $1, true), set_config('myapp.user_id', $2, true)`,
                [req.user.role, String(req.user.userId)]
            );
            await client.query(
                `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, new_value)
                 SELECT $1, 'RULES_ACKNOWLEDGED', 'users', $1, '{"source": "tenant_portal"}'::jsonb
                 WHERE NOT EXISTS (
                     SELECT 1 FROM activity_logs
                     WHERE user_id = $1 AND action = 'RULES_ACKNOWLEDGED'
                 )`,
                [req.user.userId]
            );
        });

        return res.json({
            message: 'Rules and regulations acknowledged',
            rulesAcknowledged: true,
        });
    } catch (error) {
        console.error('Acknowledge rules error:', error);
        return res.status(500).json({ error: 'Internal server error during rules acknowledgment' });
    }
}

module.exports = {
    login,
    registerTenant,
    getMe,
    acknowledgeRules,
};
