const express = require('express');
const router = express.Router();
const contractController = require('../controllers/contractController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.get('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), contractController.getAllContracts);
router.post('/', authenticateToken, requireRole('OWNER', 'CARETAKER'), contractController.createContract);
router.put('/:id/terminate', authenticateToken, requireRole('OWNER', 'CARETAKER'), contractController.terminateContract);

module.exports = router;