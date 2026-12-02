const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.get('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), paymentController.getAllPayments);
router.post('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), paymentController.createPayment);

module.exports = router;