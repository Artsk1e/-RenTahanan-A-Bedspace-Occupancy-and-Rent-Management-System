// server/routes/auth.js
const express = require('express');
const router = express.Router();
const {
    login,
    registerTenant,
    getMe,
    acknowledgeRules,
    changePassword
} = require('../controllers/authController');
const {
    validateLogin,
    validateRegister,
    validateChangePassword
} = require('../validators/authValidator');
const { authenticateToken, requireRole } = require('../middleware/auth');

function createRateLimiter({ windowMs, max, message }) {
    const hits = new Map();
    const cleanupTimer = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits.entries()) {
            if (now >= entry.resetAt) {
                hits.delete(key);
            }
        }
    }, windowMs);
    cleanupTimer.unref();

    return (req, res, next) => {
        const key = req.ip || req.socket?.remoteAddress || 'unknown';
        const now = Date.now();
        let entry = hits.get(key);

        if (!entry || now >= entry.resetAt) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        entry.count += 1;
        res.setHeader('X-RateLimit-Limit', String(max));
        res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));

        if (entry.count > max) {
            const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader('Retry-After', String(retryAfterSeconds));
            return res.status(429).json({ error: message });
        }

        next();
    };
}

const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Too many login attempts. Please try again later.'
});

const registerLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many registration attempts. Please try again later.'
});

// Public routes
router.post('/login', loginLimiter, validateLogin, login);
router.post('/register', registerLimiter, validateRegister, registerTenant);

// Protected routes
router.get('/me', authenticateToken, getMe);
router.patch('/password', authenticateToken, validateChangePassword, changePassword);

// One-time Rules & Regulations acknowledgment (ADR-008)
router.post('/acknowledge-rules', authenticateToken, requireRole('TENANT'), acknowledgeRules);

module.exports = router;
