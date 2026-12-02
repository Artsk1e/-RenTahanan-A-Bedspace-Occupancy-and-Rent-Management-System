// server/routes/audit.js
// Audit log viewer + reporting endpoints
const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const {
    getLogs,
    exportLogs,
    getMonthlyReport,
    getTenantStatement,
    exportTenantStatement,
    validateTenantId
} = require('../controllers/auditController');

// All routes require authentication
router.use(authenticateToken);

// GET /api/audit/logs - OWNER only (tamper-proof audit trail)
router.get('/audit/logs', requireRole('OWNER'), getLogs);

// GET /api/audit/logs/export?format=csv|pdf - OWNER only
router.get('/audit/logs/export', requireRole('OWNER'), exportLogs);

// GET /api/reports/monthly?month=YYYY-MM - OWNER, CARETAKER
router.get('/reports/monthly', requireRole('OWNER', 'CARETAKER'), getMonthlyReport);

// GET /api/reports/tenant/:tenantId - Staff or self
router.get('/reports/tenant/:tenantId', validateTenantId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getTenantStatement);

// GET /api/reports/tenant/:tenantId/export?format=csv|pdf - Staff or self
router.get('/reports/tenant/:tenantId/export', validateTenantId, requireRole('OWNER', 'CARETAKER', 'TENANT'), exportTenantStatement);

module.exports = router;