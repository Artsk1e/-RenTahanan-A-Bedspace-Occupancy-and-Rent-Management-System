// server/routes/billing.js
const express = require('express');
const router = express.Router();
const { 
    getOverdue, getMonthlyRevenue, getByTenant, generateMonthly, applyPenalties,
    validateGenerateMonthly, validateApplyPenalties, validateTenantId, validateMonth
} = require('../controllers/billingController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// GET /api/billing/overdue - Staff: overdue statements
router.get('/overdue', requireRole('OWNER', 'CARETAKER'), getOverdue);

// GET /api/billing/revenue?month=YYYY-MM - Staff: revenue report
router.get('/revenue', validateMonth, requireRole('OWNER', 'CARETAKER'), getMonthlyRevenue);

// GET /api/billing/tenant/:tenantId - Staff or self
router.get('/tenant/:tenantId', validateTenantId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getByTenant);

// POST /api/billing/generate-monthly - Staff: batch generate monthly statements
router.post('/generate-monthly', validateGenerateMonthly, requireRole('OWNER', 'CARETAKER'), generateMonthly);

// POST /api/billing/apply-penalties - Staff: add penalty to overdue
router.post('/apply-penalties', validateApplyPenalties, requireRole('OWNER', 'CARETAKER'), applyPenalties);

module.exports = router;