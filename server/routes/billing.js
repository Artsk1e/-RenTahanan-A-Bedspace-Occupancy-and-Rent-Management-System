// server/routes/billing.js
const express = require('express');
const router = express.Router();
const {
    getAll, getOverdue, getMonthlyRevenue, getByTenant, generateMonthly, checkOverdue, applyPenalties,
    validateGenerateMonthly, validateApplyPenalties, validateTenantId, validateMonth
} = require('../controllers/billingController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', requireRole('OWNER', 'CARETAKER'), getAll);
router.get('/overdue', requireRole('OWNER', 'CARETAKER'), getOverdue);
router.get('/revenue', requireRole('OWNER', 'CARETAKER'), validateMonth, getMonthlyRevenue);
router.get('/tenant/:tenantId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateTenantId, getByTenant);
router.post('/generate-monthly', requireRole('OWNER', 'CARETAKER'), validateGenerateMonthly, generateMonthly);
router.post('/check-overdue', requireRole('OWNER', 'CARETAKER'), checkOverdue);
router.post('/apply-penalties', requireRole('OWNER', 'CARETAKER'), validateApplyPenalties, applyPenalties);

module.exports = router;
