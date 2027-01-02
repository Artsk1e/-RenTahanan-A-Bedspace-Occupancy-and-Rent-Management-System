// server/controllers/tenantController.js
// Tenant HTTP handlers

const pool = require('../config/db');
const TenantService = require('../services/tenantService');
const {
    validateUpdateProfile,
    validateTenantId,
    validateBedIdParam,
    validateAssignBed,
    validateForceMoveOut
} = require('../validators/tenantValidator');

const tenantService = new TenantService(pool);

async function getProfile(req, res) {
    try {
        const profile = await tenantService.getProfile(req.user.userId, req.user);
        res.json(profile);
    } catch (error) {
        if (error.message === 'Tenant profile not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getById(req, res) {
    try {
        const { tenantId } = req.validated.params;
        if (req.user.role === 'TENANT') {
            const profile = await tenantService.getProfile(req.user.userId, req.user);
            if (profile.tenant_id !== tenantId) {
                return res.status(403).json({ error: 'Cannot view other tenant profiles' });
            }
            return res.json(profile);
        }
        const tenant = await tenantService.getById(tenantId, req.user);
        res.json(tenant);
    } catch (error) {
        if (error.message === 'Tenant not found' || error.message === 'Tenant profile not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function updateProfile(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const updated = await tenantService.updateProfile(tenantId, req.validated.body, req.user);
        res.json(updated);
    } catch (error) {
        if (error.message === 'Tenant portal is read-only' || error.message.startsWith('Forbidden')) {
            return res.status(403).json({ error: error.message });
        }
        if (error.message === 'Tenant not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('No valid fields')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function assignBed(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const result = await tenantService.assignBed(tenantId, req.validated.body, req.user);
        res.status(201).json({
            message: 'Tenant assigned to bed successfully',
            bed: result.bed,
            tenant: result.tenant,
            contract: result.contract
        });
    } catch (error) {
        if (error.code === '23505' || error.message.includes('not available') || error.message.includes('already assigned')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('not active') || error.message.includes('positive') || error.message.includes('non-negative')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function vacateBed(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const result = await tenantService.vacateBed(tenantId, req.user);
        res.json({
            message: 'Move-out cleared successfully',
            bed: result.bed,
            tenant: result.tenant,
            contract: result.contract,
            refundAmount: result.refundAmount,
            newStatus: result.newStatus
        });
    } catch (error) {
        if (error.message.includes('Pay-before-leave')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not assigned') || error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function forceMoveOut(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const reason = req.validated.body?.reason || '';
        const result = await tenantService.forceMoveOut(tenantId, reason, req.user);
        res.json({
            message: 'Forced move-out completed',
            tenant: result.tenant,
            newStatus: result.newStatus,
            refundAmount: result.refundAmount,
            remainingDebt: result.remainingDebt
        });
    } catch (error) {
        if (error.message.includes('not found') || error.message.includes('active contract')) {
            return res.status(404).json({ error: error.message });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function settleFlaggedDebt(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const result = await tenantService.settleFlaggedDebt(tenantId, req.user);
        res.json({
            message: 'Flagged debt settled and cleared',
            tenant: result.tenant,
            settledStatements: result.settledStatements,
            newStatus: result.newStatus
        });
    } catch (error) {
        if (error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('not flagged')) {
            return res.status(409).json({ error: error.message });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getAll(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 500, 1), 1000);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const status = req.query.status;
        if (status && !['ACTIVE', 'MOVED_OUT', 'FLAGGED_DEBT'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status filter' });
        }
        const tenants = await tenantService.getAll({ limit, offset, status }, req.user);
        res.json(tenants);
    } catch (error) {
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getByBed(req, res) {
    try {
        const { bedId } = req.validated.params;
        const tenant = await tenantService.getByBed(bedId, req.user);
        if (!tenant) {
            return res.status(404).json({ error: 'No tenant assigned to this bed' });
        }
        res.json(tenant);
    } catch (error) {
        if (error.message === 'Forbidden') {
            return res.status(403).json({ error: 'Cannot view other tenant profiles' });
        }
        console.error('Tenant controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    getProfile,
    getById,
    updateProfile,
    assignBed,
    vacateBed,
    forceMoveOut,
    settleFlaggedDebt,
    getAll,
    getByBed,
    validateUpdateProfile,
    validateTenantId,
    validateBedIdParam,
    validateAssignBed,
    validateForceMoveOut
};
