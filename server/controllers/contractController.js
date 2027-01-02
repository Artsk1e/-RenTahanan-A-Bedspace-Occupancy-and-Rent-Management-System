// server/controllers/contractController.js
// Contract HTTP handlers

const pool = require('../config/db');
const ContractService = require('../services/contractService');
const {
    validateCreateContract,
    validateTerminateContract,
    validateContractId,
    validateTenantIdParam,
    validateBedIdParam
} = require('../validators/contractValidator');

const contractService = new ContractService(pool);

async function getActiveByTenant(req, res) {
    try {
        const { tenantId } = req.validated.params;
        if (req.query.all === 'true') {
            const contracts = await contractService.getAllByTenant(tenantId, req.user);
            return res.json(contracts);
        }
        const contract = await contractService.getActiveByTenant(tenantId, req.user);
        if (!contract) {
            return res.status(404).json({ error: 'No active contract found for this tenant' });
        }
        res.json(contract);
    } catch (error) {
        if (error.message === 'Forbidden') {
            return res.status(403).json({ error: 'Cannot view other tenant contracts' });
        }
        console.error('Contract controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getActiveByBed(req, res) {
    try {
        const { bedId } = req.validated.params;
        const contract = await contractService.getActiveByBed(bedId, req.user);
        if (!contract) {
            return res.status(404).json({ error: 'No active contract found for this bed' });
        }
        res.json(contract);
    } catch (error) {
        if (error.message === 'Forbidden') {
            return res.status(403).json({ error: 'Cannot view other tenant contracts' });
        }
        console.error('Contract controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getById(req, res) {
    try {
        const { contractId } = req.validated.params;
        const contract = await contractService.getById(contractId, req.user);
        res.json(contract);
    } catch (error) {
        if (error.message === 'Contract not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Contract controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getAllActive(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 500, 1), 1000);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const includeHistory = req.query.all === 'true';
        const contracts = await contractService.getAllActive({ limit, offset, includeHistory }, req.user);
        res.json(contracts);
    } catch (error) {
        console.error('Contract controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function updateRates(req, res) {
    try {
        const { quad, double, single } = req.body || {};
        const updated = await contractService.updateActiveRatesByRoomType(
            { quad, double, single },
            req.user
        );
        res.json({
            message: 'Active contract rates updated',
            updatedCount: updated.length,
            contracts: updated
        });
    } catch (error) {
        if (error.message === 'Forbidden') {
            return res.status(403).json({ error: 'Only the owner can update contract rates' });
        }
        if (error.message.includes('positive')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Contract controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function create(req, res) {
    try {
        const contract = await contractService.create(req.validated.body, req.user);
        res.status(201).json(contract);
    } catch (error) {
        if (error.code === '23505' || error.message.includes('already has') || error.message.includes('not available')) {
            return res.status(409).json({ error: error.message });
        }
        if (
            error.message.includes('not found') ||
            error.message.includes('not active') ||
            error.message.includes('flagged debt') ||
            error.message.includes('not eligible') ||
            error.message.includes('unpaid or overdue') ||
            error.message.includes('positive') ||
            error.message.includes('non-negative')
        ) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Contract controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function terminate(req, res) {
    try {
        const { contractId } = req.validated.params;
        const result = await contractService.terminate(contractId, req.user);
        res.json({ message: 'Contract terminated successfully', contract: result });
    } catch (error) {
        if (error.message.startsWith('Forbidden')) {
            return res.status(403).json({ error: error.message });
        }
        if (error.message === 'Contract not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('not active')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Contract controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    getActiveByTenant,
    getActiveByBed,
    getById,
    getAllActive,
    updateRates,
    create,
    terminate,
    validateCreateContract,
    validateTerminateContract,
    validateContractId,
    validateTenantIdParam,
    validateBedIdParam
};
