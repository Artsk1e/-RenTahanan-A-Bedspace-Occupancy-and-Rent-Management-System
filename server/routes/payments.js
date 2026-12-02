// server/routes/payments.js
const express = require('express');
const router = express.Router();
const { 
    processPayment, getByOrNumber, getByTenant, getByBillingStatement, getMonthlyCollections, getAll,
    validateProcessPayment, validateOrNumber, validateStatementId, validateTenantId, validateFilters, validateMonth
} = require('../controllers/paymentController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// GET /api/payments - Staff: filtered payment list
router.get('/', validateFilters, requireRole('OWNER', 'CARETAKER'), getAll);

// GET /api/payments/or/:orNumber - Staff: verify receipt
router.get('/or/:orNumber', validateOrNumber, requireRole('OWNER', 'CARETAKER'), getByOrNumber);

// GET /api/payments/tenant/:tenantId - Staff or self
router.get('/tenant/:tenantId', validateTenantId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getByTenant);

// GET /api/payments/collections?month=YYYY-MM - Staff: collections by method
router.get('/collections', validateMonth, requireRole('OWNER', 'CARETAKER'), getMonthlyCollections);

// GET /api/payments/statement/:statementId - Staff: payments for statement
router.get('/statement/:statementId', validateStatementId, requireRole('OWNER', 'CARETAKER'), getByBillingStatement);

// POST /api/payments - Staff: process payment (full payment enforced)
router.post('/', validateProcessPayment, requireRole('OWNER', 'CARETAKER'), processPayment);

module.exports = router;