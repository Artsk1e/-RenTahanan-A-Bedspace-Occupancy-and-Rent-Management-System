// server/routes/contracts.js
const express = require('express');
const router = express.Router();
const { 
    getActiveByTenant, getActiveByBed, getById, getAllActive, create, terminate,
    validateCreateContract, validateTerminateContract, validateContractId
} = require('../controllers/contractController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// GET /api/contracts - Staff: all active contracts
router.get('/', requireRole('OWNER', 'CARETAKER'), getAllActive);

// GET /api/contracts/tenant/:tenantId - Staff or self
router.get('/tenant/:tenantId', validateContractId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getActiveByTenant);

// GET /api/contracts/bed/:bedId - Staff or self
router.get('/bed/:bedId', validateContractId, requireRole('OWNER', 'CARETAKER', 'TENANT'), getActiveByBed);

// GET /api/contracts/:contractId - Staff only
router.get('/:contractId', validateContractId, requireRole('OWNER', 'CARETAKER'), getById);

// POST /api/contracts - Staff only
router.post('/', validateCreateContract, requireRole('OWNER', 'CARETAKER'), create);

// POST /api/contracts/:contractId/terminate - Staff only
router.post('/:contractId/terminate', validateTerminateContract, requireRole('OWNER', 'CARETAKER'), terminate);

module.exports = router;