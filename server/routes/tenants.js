// server/routes/tenants.js
const express = require('express');
const router = express.Router();
const {
    getProfile, getById, updateProfile, assignBed, vacateBed, forceMoveOut, settleFlaggedDebt, getAll, getByBed,
    validateUpdateProfile, validateTenantId, validateBedIdParam, validateAssignBed, validateForceMoveOut
} = require('../controllers/tenantController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);

// Static routes first
router.get('/profile', requireRole('OWNER', 'CARETAKER', 'TENANT'), getProfile);
router.get('/bed/:bedId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateBedIdParam, getByBed);

// Staff directory
router.get('/', requireRole('OWNER', 'CARETAKER'), getAll);

// Single tenant
router.get('/:tenantId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateTenantId, getById);
router.patch('/:tenantId', requireRole('OWNER', 'CARETAKER'), validateUpdateProfile, updateProfile);
router.post('/:tenantId/assign-bed', requireRole('OWNER', 'CARETAKER'), validateAssignBed, assignBed);
router.post('/:tenantId/vacate', requireRole('OWNER', 'CARETAKER'), validateTenantId, vacateBed);
router.post('/:tenantId/force-move-out', requireRole('OWNER'), validateForceMoveOut, forceMoveOut);
router.post('/:tenantId/settle-debt', requireRole('OWNER'), validateTenantId, settleFlaggedDebt);

module.exports = router;
