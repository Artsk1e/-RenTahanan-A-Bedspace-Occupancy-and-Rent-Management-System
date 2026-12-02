// server/routes/auth.js
const express = require('express');
const router = express.Router();
const { login, registerTenant, getMe } = require('../controllers/authController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Public routes
router.post('/login', login);
router.post('/register', registerTenant);

// Protected routes
router.get('/me', authenticateToken, getMe);

module.exports = router;
