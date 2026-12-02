// server/controllers/bedController.js
// Bed HTTP handlers

const bedService = require('../services/bedService');
const { 
    validateCreateBed, 
    validateAssignTenant, 
    validateTransferTenant,
    validateUpdateStatus,
    validateBedId,
    validateRoomId
} = require('../validators/bedValidator');

async function getVacant(req, res) {
    try {
        const { limit = 50 } = req.query;
        const beds = await bedService.getVacant({ limit: parseInt(limit) });
        res.json(beds);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getByRoom(req, res) {
    try {
        const { roomId } = req.validated.params;
        const { includeVacantOnly } = req.query;
        const beds = await bedService.getByRoom(roomId, { 
            includeVacantOnly: includeVacantOnly === 'true' 
        });
        res.json(beds);
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getById(req, res) {
    try {
        const { bedId } = req.validated.params;
        const bed = await bedService.getById(bedId);
        res.json(bed);
    } catch (error) {
        if (error.message === 'Bed not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function create(req, res) {
    try {
        const data = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const bed = await bedService.create(data, userId, role, encryptionKey);
        res.status(201).json(bed);
    } catch (error) {
        if (error.message.includes('not found') || error.message.includes('format') || error.message.includes('already exists')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function assignTenant(req, res) {
    try {
        const { bedId, tenantId } = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await bedService.assignTenant(bedId, tenantId, userId, role, encryptionKey);
        res.status(201).json({
            message: 'Tenant assigned successfully',
            bed: result.bed,
            tenant: result.tenant,
            contract: result.contract
        });
    } catch (error) {
        if (error.message.includes('not available') || error.message.includes('not found')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not eligible') || error.message.includes('already assigned') || error.message.includes('not active')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function transferTenant(req, res) {
    try {
        const { tenantId, newBedId } = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await bedService.transferTenant(tenantId, newBedId, userId, role, encryptionKey);
        res.json({
            message: 'Tenant transferred successfully',
            bed: result.bed,
            tenant: result.tenant,
            contract: result.contract
        });
    } catch (error) {
        if (error.message.includes('not available') || error.message.includes('not found')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not active') || error.message.includes('No active contract')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function updateStatus(req, res) {
    try {
        const { bedId } = req.validated.params;
        const { status } = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const bed = await bedService.updateStatus(bedId, status, userId, role, encryptionKey);
        res.json(bed);
    } catch (error) {
        if (error.message === 'Bed not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('Invalid status') || error.message.includes('directly')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function deleteBed(req, res) {
    try {
        const { bedId } = req.validated.params;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await bedService.delete(bedId, userId, role, encryptionKey);
        res.json({ message: 'Bed deleted successfully', bed: result });
    } catch (error) {
        if (error.message === 'Bed not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('occupied') || error.message.includes('non-vacant')) {
            return res.status(409).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

module.exports = {
    getVacant,
    getByRoom,
    getById,
    create,
    assignTenant,
    transferTenant,
    updateStatus,
    delete: deleteBed,
    validateCreateBed,
    validateAssignTenant,
    validateTransferTenant,
    validateUpdateStatus,
    validateBedId,
    validateRoomId
};