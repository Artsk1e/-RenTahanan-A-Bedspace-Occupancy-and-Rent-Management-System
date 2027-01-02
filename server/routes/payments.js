// server/routes/payments.js
const express = require('express');
const router = express.Router();
const {
    processPayment, recordAdvancePayment, getByOrNumber, getByTenant, getByBillingStatement, getMonthlyCollections, getAll,
    validateProcessPayment, validateAdvancePayment, validateOrNumber, validateStatementId, validateTenantId, validateFilters, validateMonth
} = require('../controllers/paymentController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', requireRole('OWNER', 'CARETAKER'), validateFilters, getAll);
router.get('/or/:orNumber', requireRole('OWNER', 'CARETAKER'), validateOrNumber, getByOrNumber);
router.get('/tenant/:tenantId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateTenantId, getByTenant);
router.get('/collections', requireRole('OWNER', 'CARETAKER'), validateMonth, getMonthlyCollections);
router.get('/statement/:statementId', requireRole('OWNER', 'CARETAKER'), validateStatementId, getByBillingStatement);
router.post('/', requireRole('OWNER', 'CARETAKER'), validateProcessPayment, processPayment);
router.post('/advance', requireRole('OWNER', 'CARETAKER'), validateAdvancePayment, recordAdvancePayment);

module.exports = router;
