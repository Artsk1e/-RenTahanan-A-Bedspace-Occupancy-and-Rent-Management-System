const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Publicly available within the organization
router.get('/', authenticateToken, requireRole('OWNER', 'CARETAKER', 'TENANT'), roomController.getAllRooms);
router.get('/:id', authenticateToken, requireRole('OWNER', 'CARETAKER', 'TENANT'), roomController.getRoomById);

// Staff-only access
router.post('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), roomController.createRoom);
router.put('/:id', authenticateToken, requireRole('OWNER', 'CARETAKER'), roomController.updateRoom);
router.delete('/:id', authenticateToken, requireRole('OWNER'), roomController.deleteRoom);

module.exports = router;