// server/controllers/contractController.js
// Contract HTTP handlers

const contractService = require('../services/contractService');
const { validateCreateContract, validateTerminateContract, validateContractId } = require('../validators/contractValidator');

async function getActiveByTenant(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const contract = await contractService.getActiveByTenant(tenantId);
        if (!contract) {
            return res.status(404).json({ error: 'No active contract found for this tenant' });
        }
        res.json(contract);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getActiveByBed(req, res) {
    try {
        const { bedId } = req.validated.params;
        const contract = await contractService.getActiveByBed(bedId);
        if (!contract) {
            return res.status(404).json({ error: 'No active contract found for this bed' });
        }
        res.json(contract);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getById(req, res) {
    try {
        const { contractId } = req.validated.params;
        const contract = await contractService.getById(contractId);
        res.json(contract);
    } catch (error) {
        if (error.message === 'Contract not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getAllActive(req, res) {
    try {
        const { limit = 100, offset = 0 } = req.query;
        const contracts = await contractService.getAllActive({ 
            limit: parseInt(limit), 
            offset: parseInt(offset) 
        });
        res.json(contracts);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function create(req, res) {
    try {
        const data = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const contract = await contractService.create(data, userId, role, encryptionKey);
        res.status(201).json(contract);
    } catch (error) {
        if (error.message.includes('not found') || error.message.includes('not active') || error.message.includes('already has') || error.message.includes('not available') || error.message.includes('positive') || error.message.includes('non-negative')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function terminate(req, res) {
    try {
        const { contractId } = req.validated.params;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await contractService.terminate(contractId, userId, role, encryptionKey);
        res.json({ message: 'Contract terminated successfully', contract: result });
    } catch (error) {
        if (error.message === 'Contract not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('not active') || error.message.includes('not found')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

module.exports = {
    getActiveByTenant,
    getActiveByBed,
    getById,
    getAllActive,
    create,
    terminate,
    validateCreateContract,
    validateTerminateContract,
    validateContractId
};