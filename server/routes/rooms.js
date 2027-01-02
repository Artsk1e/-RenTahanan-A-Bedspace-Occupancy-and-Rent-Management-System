// server/routes/rooms.js
const express = require('express');
const router = express.Router();
const {
    getAllActive, getAll, getById, getWithBedSummary, create, update, delete: deleteRoom,
    validateCreateRoom, validateUpdateRoom, validateRoomId
} = require('../controllers/roomController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', requireRole('OWNER', 'CARETAKER', 'TENANT'), getAllActive);
router.get('/all', requireRole('OWNER', 'CARETAKER'), getAll);
router.get('/:roomId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateRoomId, getById);
router.get('/:roomId/summary', requireRole('OWNER', 'CARETAKER'), validateRoomId, getWithBedSummary);
router.post('/', requireRole('OWNER', 'CARETAKER'), validateCreateRoom, create);
router.patch('/:roomId', requireRole('OWNER', 'CARETAKER'), validateUpdateRoom, update);
router.delete('/:roomId', requireRole('OWNER'), validateRoomId, deleteRoom);

module.exports = router;
