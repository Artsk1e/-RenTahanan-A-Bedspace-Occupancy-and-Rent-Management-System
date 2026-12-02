// server/routes/tenants.js
const express = require('express');
const router = express.Router();
const { 
    getProfile, getById, updateProfile, assignBed, vacateBed, getAll, getByBed,
    validateUpdateProfile, validateTenantId, validateAssignBed
} = require('../controllers/tenantController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// GET /api/tenants/profile - Authenticated user's own profile
router.get('/profile', requireRole('OWNER', 'CARETAKER', 'TENANT'), getProfile);

// GET /api/tenants - Staff only
router.get('/', requireRole('OWNER', 'CARETAKER'), getAll);

// GET /api/tenants/:tenantId - Staff or self
router.get('/:tenantId', validateTenantId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getById);

// GET /api/tenants/bed/:bedId - Staff or self (if owns the bed)
router.get('/bed/:bedId', validateTenantId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getByBed);

// PATCH /api/tenants/:tenantId - Staff or self
router.patch('/:tenantId', validateUpdateProfile, requireRole('OWNER', 'CARETAKER', 'TENANT'), updateProfile);

// POST /api/tenants/:tenantId/assign-bed - Staff only
router.post('/:tenantId/assign-bed', validateAssignBed, requireRole('OWNER', 'CARETAKER'), assignBed);

// POST /api/tenants/:tenantId/vacate - Staff only
router.post('/:tenantId/vacate', validateTenantId, requireRole('OWNER', 'CARETAKER'), vacateBed);

module.exports = router;