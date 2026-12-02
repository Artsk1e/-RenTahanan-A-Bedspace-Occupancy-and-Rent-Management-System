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

        // Request-scoped RLS context (role, user id, encryption key) is set
        // inside service-layer transactions via BaseRepository.setRlsContext.
        // Plain pool queries here would have no context, and a connection-level
        // context cannot safely persist across pooled checkouts.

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
