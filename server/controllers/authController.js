// server/controllers/authController.js
// Authentication, tenant self-registration, profile hydration, password change, rules acknowledgment

const crypto = require('crypto');
const pool = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/password');
const { signToken } = require('../utils/jwt');
const { withTransaction, withRls, applyRlsContext } = require('../utils/transaction');
const { NotificationRepository } = require('../repositories');

const notifRepo = new NotificationRepository(pool);
// Lazily initialized valid bcrypt hash (cost 12) for constant-time unknown-user rejection.
let dummyBcryptHashPromise = null;
function getDummyBcryptHash() {
    if (!dummyBcryptHashPromise) {
        dummyBcryptHashPromise = hashPassword(crypto.randomBytes(32).toString('hex'));
    }
    return dummyBcryptHashPromise;
}

async function login(req, res) {
    const { username, password } = req.validated ? req.validated.body : req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    try {
        const trimmedUsername = username.trim();

        // Fetch user + rules acknowledgment in one DB query and release connection BEFORE bcrypt CPU work
        const user = await withTransaction(async (client) => {
            await applyRlsContext(client, { role: 'OWNER' });

            const userRes = await client.query(
                `SELECT u.user_id, u.username, u.password_hash, u.role,
                        CASE
                            WHEN u.role = 'TENANT' THEN EXISTS (
                                SELECT 1 FROM activity_logs al
                                WHERE al.user_id = u.user_id AND al.action = 'RULES_ACKNOWLEDGED'
                            )
                            ELSE TRUE
                        END AS rules_acknowledged
                 FROM users u
                 WHERE LOWER(u.username) = LOWER($1)`,
                [trimmedUsername]
            );

            if (userRes.rows.length === 0) return null;
            if (userRes.rows.length === 1) return userRes.rows[0];

            const exactMatch = userRes.rows.find((row) => row.username === trimmedUsername);
            if (exactMatch) return exactMatch;

            console.warn(
                `Ambiguous case-insensitive login for username "${trimmedUsername}" (${userRes.rows.length} matches)`
            );
            return null;
        });

        const hashToCheck = user ? user.password_hash : await getDummyBcryptHash();
        const isValid = await comparePassword(password, hashToCheck);
        if (!user || !isValid) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        const token = signToken({
            userId: user.user_id,
            username: user.username,
            role: user.role
        });

        return res.json({
            message: 'Login successful',
            token,
            user: {
                userId: user.user_id,
                username: user.username,
                role: user.role,
                rulesAcknowledged: Boolean(user.rules_acknowledged)
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ error: 'Internal server error during login' });
    }
}

async function registerTenant(req, res) {
    const body = req.validated ? req.validated.body : req.body;
    const {
        username,
        password,
        firstName,
        lastName,
        contactNumber,
        emergencyContact,
        agreedToRules = true
    } = body;

    try {
        // Hash outside the DB transaction so bcrypt (~250ms) never holds a pool connection
        const passwordHash = await hashPassword(password.trim());

        const result = await withTransaction(async (client) => {
            await applyRlsContext(client, {
                role: 'OWNER',
                encryptionKey: process.env.MASTER_KEY || ''
            });

            // Flagged-debt blacklist check (prevent re-registration while owing exit debt)
            const normalizedPhone = String(contactNumber || '').replace(/\D/g, '');
            const flaggedRes = await client.query(
                `SELECT tenant_id FROM tenants_pii_staff
                 WHERE status = 'FLAGGED_DEBT'
                   AND (
                       (LOWER(first_name) = LOWER($1) AND LOWER(last_name) = LOWER($2))
                       OR ($3 <> '' AND LENGTH($3) >= 7 AND regexp_replace(COALESCE(contact_number, ''), '\\D', '', 'g') = $3)
                   )
                 LIMIT 1`,
                [firstName, lastName, normalizedPhone]
            );
            if (flaggedRes.rows.length > 0) {
                const err = new Error('Account cannot be registered due to an unsettled exit balance. Please contact the dormitory office.');
                err.statusCode = 403;
                throw err;
            }

            const existingUser = await client.query(
                `SELECT user_id FROM users WHERE LOWER(username) = LOWER($1)`,
                [username]
            );
            if (existingUser.rows.length > 0) {
                const err = new Error('Username already taken');
                err.statusCode = 409;
                throw err;
            }

            const userRes = await client.query(
                `INSERT INTO users (username, password_hash, role)
                 VALUES ($1, $2, 'TENANT')
                 RETURNING user_id, username, role`,
                [username, passwordHash]
            );
            const newUser = userRes.rows[0];

            // Pure ERD tenants insert (no bed_id — bed assignment happens at desk via contract)
            const tenantRes = await client.query(
                `INSERT INTO tenants (user_id, first_name, last_name, contact_number, emergency_contact, status)
                 VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
                 RETURNING tenant_id, user_id, first_name, last_name, status`,
                [newUser.user_id, firstName, lastName, contactNumber, emergencyContact]
            );
            const newTenant = tenantRes.rows[0];

            let rulesAcknowledged = false;
            if (agreedToRules !== false) {
                await client.query(
                    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, new_value)
                     VALUES ($1, 'RULES_ACKNOWLEDGED', 'users', $1, '{"source": "signup"}'::jsonb)`,
                    [newUser.user_id]
                );
                rulesAcknowledged = true;
            }

            await notifRepo.notifyRoles(
                ['OWNER', 'CARETAKER'],
                {
                    title: 'New Boarder Registration',
                    message: `${firstName} ${lastName} registered online and awaits on-site bed assignment and contract signing.`,
                    type: 'SIGNUP',
                    linkedEntityType: 'tenants',
                    linkedEntityId: newTenant.tenant_id
                },
                client
            );

            return { newUser, newTenant, rulesAcknowledged };
        });

        const token = signToken({
            userId: result.newUser.user_id,
            username: result.newUser.username,
            role: result.newUser.role
        });

        return res.status(201).json({
            message: 'Tenant registered successfully',
            token,
            user: {
                userId: result.newUser.user_id,
                username: result.newUser.username,
                role: result.newUser.role,
                rulesAcknowledged: result.rulesAcknowledged
            },
            tenant: result.newTenant
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Username already taken' });
        }
        console.error('Registration error:', error);
        return res.status(500).json({ error: 'Internal server error during registration' });
    }
}

async function getMe(req, res) {
    try {
        const data = await withRls(req.user, async (client) => {
            const userRes = await client.query(
                `SELECT user_id, username, role, created_at FROM users WHERE user_id = $1`,
                [req.user.userId]
            );
            if (userRes.rows.length === 0) {
                return null;
            }

            const user = userRes.rows[0];
            let tenantProfile = null;
            let rulesAcknowledged = true;

            if (user.role === 'TENANT') {
                const tenantRes = await client.query(
                    `SELECT t.tenant_id, t.user_id, t.first_name, t.last_name,
                            t.contact_number, t.emergency_contact, t.status,
                            c.bed_id,
                            COALESCE(bal.unpaid_balance, 0)::numeric(10, 2) AS unpaid_balance
                     FROM tenants_pii_self t
                     LEFT JOIN LATERAL (
                         SELECT ct.bed_id FROM contracts ct
                         WHERE ct.tenant_id = t.tenant_id AND ct.status = 'ACTIVE'
                         ORDER BY ct.start_date DESC, ct.contract_id DESC
                         LIMIT 1
                     ) c ON TRUE
                     LEFT JOIN LATERAL (
                         SELECT COALESCE(SUM(bs.amount_due), 0) AS unpaid_balance
                         FROM billing_statements bs
                         WHERE bs.tenant_id = t.tenant_id AND bs.status IN ('UNPAID', 'OVERDUE')
                     ) bal ON TRUE
                     WHERE t.user_id = $1`,
                    [user.user_id]
                );
                tenantProfile = tenantRes.rows[0] || null;

                // Read-only boolean check under temporary OWNER context
                await applyRlsContext(client, { role: 'OWNER', userId: req.user.userId });
                const ackRes = await client.query(
                    `SELECT EXISTS (
                        SELECT 1 FROM activity_logs
                        WHERE user_id = $1 AND action = 'RULES_ACKNOWLEDGED'
                    ) AS acknowledged`,
                    [user.user_id]
                );
                rulesAcknowledged = Boolean(ackRes.rows[0]?.acknowledged);
            }

            return {
                user: {
                    userId: user.user_id,
                    username: user.username,
                    role: user.role,
                    created_at: user.created_at,
                    rulesAcknowledged
                },
                tenantProfile
            };
        });

        if (!data) {
            return res.status(404).json({ error: 'User not found' });
        }

        return res.json(data);
    } catch (error) {
        console.error('GetMe error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}

async function acknowledgeRules(req, res) {
    try {
        await withTransaction(async (client) => {
            // Check existence under transaction-local OWNER context (TENANT cannot SELECT activity_logs)
            await applyRlsContext(client, { role: 'OWNER', userId: req.user.userId });
            const existsRes = await client.query(
                `SELECT EXISTS (
                    SELECT 1 FROM activity_logs
                    WHERE user_id = $1 AND action = 'RULES_ACKNOWLEDGED'
                ) AS acknowledged`,
                [req.user.userId]
            );

            if (!existsRes.rows[0]?.acknowledged) {
                await applyRlsContext(client, { role: req.user.role, userId: req.user.userId });
                await client.query(
                    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, new_value)
                     VALUES ($1, 'RULES_ACKNOWLEDGED', 'users', $1, '{"source": "tenant_portal"}'::jsonb)`,
                    [req.user.userId]
                );
            }
        });

        return res.json({
            message: 'Rules and regulations acknowledged',
            rulesAcknowledged: true
        });
    } catch (error) {
        console.error('Acknowledge rules error:', error);
        return res.status(500).json({ error: 'Internal server error during rules acknowledgment' });
    }
}

async function changePassword(req, res) {
    const { currentPassword, newPassword } = req.validated.body;

    try {
        const result = await withTransaction(async (client) => {
            await applyRlsContext(client, { role: 'OWNER', userId: req.user.userId });

            const userRes = await client.query(
                `SELECT user_id, password_hash FROM users WHERE user_id = $1`,
                [req.user.userId]
            );
            if (userRes.rows.length === 0) {
                return { ok: false, status: 404, error: 'User not found' };
            }

            const valid = await comparePassword(currentPassword, userRes.rows[0].password_hash);
            if (!valid) {
                return { ok: false, status: 401, error: 'Current password is incorrect' };
            }

            const nextHash = await hashPassword(newPassword.trim());
            await client.query(
                `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE user_id = $2`,
                [nextHash, req.user.userId]
            );
            return { ok: true };
        });

        if (!result.ok) {
            return res.status(result.status).json({ error: result.error });
        }

        return res.json({ message: 'Password updated successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    login,
    registerTenant,
    getMe,
    acknowledgeRules,
    changePassword
};
