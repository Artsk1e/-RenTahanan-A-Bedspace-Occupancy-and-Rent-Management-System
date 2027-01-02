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

// Public routes
router.post('/login', validateLogin, login);
router.post('/register', validateRegister, registerTenant);

// Protected routes
router.get('/me', authenticateToken, getMe);
router.patch('/password', authenticateToken, validateChangePassword, changePassword);

// One-time Rules & Regulations acknowledgment (ADR-008)
router.post('/acknowledge-rules', authenticateToken, requireRole('TENANT'), acknowledgeRules);

module.exports = router;
