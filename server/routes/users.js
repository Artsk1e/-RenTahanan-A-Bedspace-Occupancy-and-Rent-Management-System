// server/routes/users.js
// Owner-only user account management (list, create staff/caretaker, reset password)

const express = require('express');
const router = express.Router();
const { z } = require('zod');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { hashPassword } = require('../utils/password');
const { withRls } = require('../utils/transaction');

const createStaffSchema = z.object({
    username: z.string().trim().min(3).max(50).regex(/^[a-z0-9._-]+$/i),
    password: z.string().trim().min(6).max(100),
    role: z.enum(['CARETAKER', 'OWNER']).default('CARETAKER')
}).strict();

const resetPasswordSchema = z.object({
    newPassword: z.string().trim().min(6).max(100)
}).strict();

router.use(authenticateToken);

// GET /api/users - Owner only
router.get('/', requireRole('OWNER'), async (req, res) => {
    try {
        const users = await withRls(req.user, async (client) => {
            const result = await client.query(
                `SELECT u.user_id, u.username, u.role, u.created_at,
                        t.first_name, t.last_name
                 FROM users u
                 LEFT JOIN tenants t ON t.user_id = u.user_id
                 ORDER BY u.user_id ASC`
            );
            return result.rows;
        });
        res.json(users);
    } catch (err) {
        console.error('List users error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
});

// POST /api/users - Owner creates staff account (CARETAKER / OWNER)
router.post('/', requireRole('OWNER'), async (req, res) => {
    const parsed = createStaffSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    }

    const { username, password, role } = parsed.data;
    try {
        const passwordHash = await hashPassword(password);
        const created = await withRls(req.user, async (client) => {
            const existing = await client.query(
                `SELECT user_id FROM users WHERE LOWER(username) = LOWER($1)`,
                [username]
            );
            if (existing.rows.length > 0) {
                const err = new Error('Username already taken');
                err.statusCode = 409;
                throw err;
            }
            const insertRes = await client.query(
                `INSERT INTO users (username, password_hash, role)
                 VALUES ($1, $2, $3)
                 RETURNING user_id, username, role, created_at`,
                [username, passwordHash, role]
            );
            return insertRes.rows[0];
        });
        res.status(201).json(created);
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        if (err.code === '23505') {
            return res.status(409).json({ error: 'Username already taken' });
        }
        console.error('Create staff error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
});

// PATCH /api/users/:userId/password - Owner resets password for any user (CARETAKER or TENANT)
router.patch('/:userId/password', requireRole('OWNER'), async (req, res) => {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ error: 'Invalid userId' });
    }

    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    }

    try {
        const nextHash = await hashPassword(parsed.data.newPassword);
        const updated = await withRls(req.user, async (client) => {
            const result = await client.query(
                `UPDATE users
                 SET password_hash = $1, updated_at = NOW()
                 WHERE user_id = $2
                 RETURNING user_id, username, role`,
                [nextHash, userId]
            );
            return result.rows[0] || null;
        });

        if (!updated) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json({ message: 'Password reset successfully', user: updated });
    } catch (err) {
        console.error('Reset password error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
});

// DELETE /api/users/:userId - Owner deletes an account (blocks self, active leases, unpaid bills, flagged debt)
router.delete('/:userId', requireRole('OWNER'), async (req, res) => {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ error: 'Invalid userId' });
    }
    if (userId === req.user.userId) {
        return res.status(400).json({ error: 'You cannot delete your own account' });
    }

    try {
        const deleted = await withRls(req.user, async (client) => {
            const targetRes = await client.query(
                `SELECT user_id, username, role FROM users WHERE user_id = $1 FOR UPDATE`,
                [userId]
            );
            const target = targetRes.rows[0];
            if (!target) {
                const err = new Error('User not found');
                err.statusCode = 404;
                throw err;
            }

            const tenantRes = await client.query(
                `SELECT tenant_id, status FROM tenants WHERE user_id = $1 LIMIT 1 FOR UPDATE`,
                [userId]
            );
            const tenant = tenantRes.rows[0] || null;

            if (tenant) {
                if (tenant.status === 'FLAGGED_DEBT') {
                    const err = new Error('Cannot delete account with FLAGGED_DEBT status');
                    err.statusCode = 409;
                    throw err;
                }
                const activeContractRes = await client.query(
                    `SELECT contract_id FROM contracts WHERE tenant_id = $1 AND status = 'ACTIVE' LIMIT 1`,
                    [tenant.tenant_id]
                );
                if (activeContractRes.rows.length > 0) {
                    const err = new Error('Cannot delete account with an active bed contract');
                    err.statusCode = 409;
                    throw err;
                }
                const openBillsRes = await client.query(
                    `SELECT billing_statement_id FROM billing_statements
                     WHERE tenant_id = $1 AND status IN ('UNPAID', 'OVERDUE')
                     LIMIT 1`,
                    [tenant.tenant_id]
                );
                if (openBillsRes.rows.length > 0) {
                    const err = new Error('Cannot delete account with unpaid or overdue billing statements');
                    err.statusCode = 409;
                    throw err;
                }
            }

            await client.query(`DELETE FROM users WHERE user_id = $1`, [userId]);
            return target;
        });

        res.json({ message: 'User account deleted successfully', user: deleted });
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        if (err.code === '23503') {
            return res.status(409).json({ error: 'Cannot delete user while referenced by existing records' });
        }
        console.error('Delete user error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
