const express = require('express');
const router = express.Router();
const tenantController = require('../controllers/tenantController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Staff-only access to view all tenants
router.get('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), tenantController.getAllTenants);
router.get('/:id', authenticateToken, requireRole('OWNER', 'CARETAKER', 'TENANT'), tenantController.getTenantById);

// Staff-only access to modify tenant profiles
router.post('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), tenantController.createTenant);
router.put('/:id', authenticateToken, requireRole('OWNER', 'CARETAKER'), tenantController.updateTenant);
router.delete('/:id', authenticateToken, requireRole('OWNER'), tenantController.deleteTenant);

module.exports = router;