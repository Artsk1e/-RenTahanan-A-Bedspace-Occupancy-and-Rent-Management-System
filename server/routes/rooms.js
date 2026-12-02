// server/routes/rooms.js
const express = require('express');
const router = express.Router();
const { 
    getAllActive, getAll, getById, getWithBedSummary, create, update, delete: deleteRoom,
    validateCreateRoom, validateUpdateRoom, validateRoomId
} = require('../controllers/roomController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// GET /api/rooms - All authenticated roles (active rooms only for tenants)
router.get('/', requireRole('OWNER', 'CARETAKER', 'TENANT'), getAllActive);

// GET /api/rooms/all - Staff: all rooms
router.get('/all', requireRole('OWNER', 'CARETAKER'), getAll);

// GET /api/rooms/:roomId - All authenticated roles
router.get('/:roomId', validateRoomId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getById);

// GET /api/rooms/:roomId/summary - Staff: room with bed summary
router.get('/:roomId/summary', validateRoomId, requireRole('OWNER', 'CARETAKER'), getWithBedSummary);

// POST /api/rooms - OWNER, CARETAKER only
router.post('/', validateCreateRoom, requireRole('OWNER', 'CARETAKER'), create);

// PATCH /api/rooms/:roomId - OWNER, CARETAKER only
router.patch('/:roomId', validateUpdateRoom, requireRole('OWNER', 'CARETAKER'), update);

// DELETE /api/rooms/:roomId - OWNER only
router.delete('/:roomId', validateRoomId, requireRole('OWNER'), deleteRoom);

module.exports = router;