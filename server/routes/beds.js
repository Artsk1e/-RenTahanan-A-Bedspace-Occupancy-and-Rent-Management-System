// server/routes/beds.js
const express = require('express');
const router = express.Router();
const {
    getAll, getVacant, getByRoom, getById, create, assignTenant, transferTenant, updateStatus, delete: deleteBed,
    validateCreateBed, validateAssignTenant, validateTransferTenant, validateUpdateStatus, validateBedId, validateRoomId
} = require('../controllers/bedController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', requireRole('OWNER', 'CARETAKER', 'TENANT'), getAll);
router.get('/vacant', requireRole('OWNER', 'CARETAKER', 'TENANT'), getVacant);
router.get('/room/:roomId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateRoomId, getByRoom);
router.get('/:bedId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateBedId, getById);
router.post('/', requireRole('OWNER', 'CARETAKER'), validateCreateBed, create);
router.post('/assign', requireRole('OWNER', 'CARETAKER'), validateAssignTenant, assignTenant);
router.post('/transfer', requireRole('OWNER', 'CARETAKER'), validateTransferTenant, transferTenant);
router.patch('/:bedId/status', requireRole('OWNER', 'CARETAKER'), validateUpdateStatus, updateStatus);
router.delete('/:bedId', requireRole('OWNER'), validateBedId, deleteBed);

module.exports = router;
