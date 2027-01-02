// server/routes/contracts.js
const express = require('express');
const router = express.Router();
const {
    getActiveByTenant, getActiveByBed, getById, getAllActive, updateRates, create, terminate,
    validateCreateContract, validateTerminateContract, validateContractId, validateTenantIdParam, validateBedIdParam
} = require('../controllers/contractController');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', requireRole('OWNER', 'CARETAKER'), getAllActive);
router.patch('/rates', requireRole('OWNER'), updateRates);
router.get('/tenant/:tenantId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateTenantIdParam, getActiveByTenant);
router.get('/bed/:bedId', requireRole('OWNER', 'CARETAKER', 'TENANT'), validateBedIdParam, getActiveByBed);
router.get('/:contractId', requireRole('OWNER', 'CARETAKER'), validateContractId, getById);
router.post('/', requireRole('OWNER', 'CARETAKER'), validateCreateContract, create);
router.post('/:contractId/terminate', requireRole('OWNER', 'CARETAKER'), validateTerminateContract, terminate);

module.exports = router;
