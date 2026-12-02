const express = require('express');
const router = express.Router();
const bedController = require('../controllers/bedController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Publicly available within the organization
router.get('/', authenticateToken, requireRole('OWNER', 'CARETAKER', 'TENANT'), bedController.getAllBeds);
router.get('/:id', authenticateToken, requireRole('OWNER', 'CARETAKER', 'TENANT'), bedController.getBedById);

// Staff-only access
router.post('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), bedController.createBed);
router.put('/:id', authenticateToken, requireRole('OWNER', 'CARETAKER'), bedController.updateBed);
router.delete('/:id', authenticateToken, requireRole('OWNER'), bedController.deleteBed);

module.exports = router;