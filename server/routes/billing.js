const express = require('express');
const router = express.Router();
const billingController = require('../controllers/billingController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.get('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), billingController.getAllBilling);
router.post('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), billingController.createBilling);
router.post('/check-overdue', authenticateToken, requireRole('OWNER', 'CARETAKER'), billingController.checkOverdue);

module.exports = router;