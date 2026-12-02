// server/routes/beds.js
const express = require('express');
const router = express.Router();
const { 
    getVacant, getByRoom, getById, create, assignTenant, transferTenant, updateStatus, delete: deleteBed,
    validateCreateBed, validateAssignTenant, validateTransferTenant, validateUpdateStatus, validateBedId, validateRoomId
} = require('../controllers/bedController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// GET /api/beds/vacant - All authenticated roles
router.get('/vacant', requireRole('OWNER', 'CARETAKER', 'TENANT'), getVacant);

// GET /api/beds/room/:roomId - All authenticated roles
router.get('/room/:roomId', validateRoomId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getByRoom);

// GET /api/beds/:bedId - All authenticated roles
router.get('/:bedId', validateBedId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getById);

// POST /api/beds - OWNER, CARETAKER only
router.post('/', validateCreateBed, requireRole('OWNER', 'CARETAKER'), create);

// POST /api/beds/assign - OWNER, CARETAKER only
router.post('/assign', validateAssignTenant, requireRole('OWNER', 'CARETAKER'), assignTenant);

// POST /api/beds/transfer - OWNER, CARETAKER only
router.post('/transfer', validateTransferTenant, requireRole('OWNER', 'CARETAKER'), transferTenant);

// PATCH /api/beds/:bedId/status - OWNER, CARETAKER only
router.patch('/:bedId/status', validateUpdateStatus, requireRole('OWNER', 'CARETAKER'), updateStatus);

// DELETE /api/beds/:bedId - OWNER only
router.delete('/:bedId', validateBedId, requireRole('OWNER'), deleteBed);

module.exports = router;