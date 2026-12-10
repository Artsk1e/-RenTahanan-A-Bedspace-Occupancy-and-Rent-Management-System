// server/routes/auth.js
const express = require('express');
const router = express.Router();
const { login, registerTenant, getMe, acknowledgeRules } = require('../controllers/authController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Public routes
router.post('/login', login);
router.post('/register', registerTenant);

// Protected routes
router.get('/me', authenticateToken, getMe);

// One-time Rules & Regulations acknowledgment (ADR-008)
router.post('/acknowledge-rules', authenticateToken, requireRole('TENANT'), acknowledgeRules);

module.exports = router;
