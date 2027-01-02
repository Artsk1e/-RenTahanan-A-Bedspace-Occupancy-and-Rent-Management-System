// server/controllers/bedController.js
// Bed HTTP handlers

const pool = require('../config/db');
const BedService = require('../services/bedService');
const {
    validateCreateBed,
    validateAssignTenant,
    validateTransferTenant,
    validateUpdateStatus,
    validateBedId,
    validateRoomId
} = require('../validators/bedValidator');

const bedService = new BedService(pool);

async function getAll(req, res) {
    try {
        const beds = await bedService.getAll(req.user);
        res.json(beds);
    } catch (error) {
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getVacant(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
        const beds = await bedService.getVacant({ limit }, req.user);
        res.json(beds);
    } catch (error) {
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getByRoom(req, res) {
    try {
        const { roomId } = req.validated.params;
        const { includeVacantOnly } = req.query;
        const beds = await bedService.getByRoom(
            roomId,
            { includeVacantOnly: includeVacantOnly === 'true' },
            req.user
        );
        res.json(beds);
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getById(req, res) {
    try {
        const { bedId } = req.validated.params;
        const bed = await bedService.getById(bedId, req.user);
        res.json(bed);
    } catch (error) {
        if (error.message === 'Bed not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function create(req, res) {
    try {
        const bed = await bedService.create(req.validated.body, req.user);
        res.status(201).json(bed);
    } catch (error) {
        if (error.code === '23505' || error.message.includes('already exists')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not found') || error.message.includes('format')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function assignTenant(req, res) {
    try {
        const result = await bedService.assignTenant(req.validated.body, req.user);
        res.status(201).json({
            message: 'Tenant assigned successfully',
            bed: result.bed,
            tenant: result.tenant,
            contract: result.contract
        });
    } catch (error) {
        if (
            error.code === '23505' ||
            error.message.includes('not available') ||
            error.message.includes('already has') ||
            error.message.includes('already assigned')
        ) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        if (
            error.message.includes('not active') ||
            error.message.includes('flagged debt') ||
            error.message.includes('not eligible') ||
            error.message.includes('unpaid or overdue') ||
            error.message.includes('positive') ||
            error.message.includes('non-negative')
        ) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function transferTenant(req, res) {
    try {
        const { tenantId, newBedId } = req.validated.body;
        const result = await bedService.transferTenant(tenantId, newBedId, req.user);
        res.json({
            message: 'Tenant transferred successfully',
            bed: result.bed,
            tenant: result.tenant,
            contract: result.contract
        });
    } catch (error) {
        if (error.code === '23505' || error.message.includes('not available') || error.message.includes('already has')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not found') || error.message.includes('No active contract')) {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('not active')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function updateStatus(req, res) {
    try {
        const { bedId } = req.validated.params;
        const { status } = req.validated.body;
        const bed = await bedService.updateStatus(bedId, status, req.user);
        res.json(bed);
    } catch (error) {
        if (error.message === 'Bed not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('active contract')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('Invalid status') || error.message.includes('directly')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function deleteBed(req, res) {
    try {
        const { bedId } = req.validated.params;
        const result = await bedService.delete(bedId, req.user);
        res.json({ message: 'Bed deleted successfully', bed: result });
    } catch (error) {
        if (error.message === 'Bed not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('occupied') || error.message.includes('non-vacant')) {
            return res.status(409).json({ error: error.message });
        }
        console.error('Bed controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    getAll,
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
