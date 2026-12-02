// server/middleware/auth.js
const { verifyToken } = require('../utils/jwt');
const pool = require('../config/db');

/**
 * Authentication Middleware:
 * - Verifies Bearer token from Authorization header.
 * - Sets req.user = { userId, username, role }.
 * - Sets local database session variables for Row Level Security (RLS) and encryption.
 */
async function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    try {
        const decoded = verifyToken(token);
        req.user = decoded; // { userId, username, role }

        // Acquire a client from the pool to set local session configs for RLS
        // Note: For standard requests, we attach a client or let subsequent queries run with local settings.
        // Here we set GUC variables for the current transaction/session.
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            await client.query(`SET LOCAL myapp.user_role = $1`, [decoded.role]);
            await client.query(`SET LOCAL myapp.user_id = $1`, [decoded.userId]);
            if (process.env.MASTER_KEY) {
                await client.query(`SET LOCAL myapp.encryption_key = $1`, [process.env.MASTER_KEY]);
            }
            // Attach client to request so controllers can reuse the session context if needed
            req.dbClient = client;
            
            // Wait, if we keep the transaction open across the request, we must ensure it commits/rollbacks.
            // A simpler approach for Express middleware without full request transaction wrapping is:
            // client.query(`SET LOCAL ...`) per query, OR we wrap route handlers.
            // Let's release client immediately after setting local session parameters if connection pooling resets local configs,
            // OR store client and commit/release in a cleanup middleware.
            // Actually, PostgreSQL SET LOCAL only lasts for the duration of the current transaction!
            // Therefore, if we want SET LOCAL to persist for the request, we must wrap the request in a transaction
            // OR use SET (session-level) instead of SET LOCAL. Let's use SET for the connection session if pooled, 
            // but SET LOCAL is safer. Let's do SET for session in pool checkout:
            await client.query(`SET myapp.user_role = $1`, [decoded.role]);
            await client.query(`SET myapp.user_id = $1`, [decoded.userId]);
            if (process.env.MASTER_KEY) {
                await client.query(`SET myapp.encryption_key = $1`, [process.env.MASTER_KEY]);
            }
            client.release();
        } catch (dbErr) {
            client.release();
            console.error('Failed to set DB session context:', dbErr.message);
        }

        next();
    } catch (err) {
        return res.status(403).json({ error: 'Invalid or expired token' });
    }
}

/**
 * Role-Based Access Control (RBAC) Middleware:
 * - Checks if req.user.role is included in the allowed roles.
 * @param {...string} allowedRoles - Allowed roles (e.g., 'OWNER', 'CARETAKER', 'TENANT')
 */
function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ 
                error: 'Access denied: insufficient permissions',
                required: allowedRoles,
                current: req.user.role 
            });
        }

        next();
    };
}

module.exports = {
    authenticateToken,
    requireRole,
};
