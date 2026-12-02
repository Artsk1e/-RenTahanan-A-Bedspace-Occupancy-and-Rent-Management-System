// server/controllers/tenantController.js
// Tenant HTTP handlers

const tenantService = require('../services/tenantService');
const { validateUpdateProfile, validateTenantId, validateAssignBed } = require('../validators/tenantValidator');

async function getProfile(req, res) {
    try {
        const { userId, role } = req.user;
        const isStaff = role !== 'TENANT';
        const profile = await tenantService.getProfile(userId, isStaff);
        res.json(profile);
    } catch (error) {
        if (error.message === 'Tenant profile not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getById(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const { role } = req.user;
        const isStaff = role !== 'TENANT';
        
        // TENANT can only view their own profile
        if (!isStaff) {
            const profile = await tenantService.getProfile(req.user.userId, false);
            if (profile.tenant_id !== tenantId) {
                return res.status(403).json({ error: 'Cannot view other tenant profiles' });
            }
            return res.json(profile);
        }
        
        const tenant = await tenantService.getById(tenantId, true);
        res.json(tenant);
    } catch (error) {
        if (error.message === 'Tenant not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function updateProfile(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const data = req.validated.body;
        const { role } = req.user;
        const isStaff = role !== 'TENANT';
        
        // TENANT can only update their own profile
        if (!isStaff) {
            const profile = await tenantService.getProfile(req.user.userId, false);
            if (profile.tenant_id !== tenantId) {
                return res.status(403).json({ error: 'Cannot update other tenant profiles' });
            }
        }
        
        const updated = await tenantService.updateProfile(tenantId, data, isStaff);
        res.json(updated);
    } catch (error) {
        if (error.message === 'Tenant not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('No valid fields')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function assignBed(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const { bedId } = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await tenantService.assignBed(tenantId, bedId, userId, role, encryptionKey);
        res.status(201).json({
            message: 'Tenant assigned to bed successfully',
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

async function vacateBed(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await tenantService.vacateBed(tenantId, userId, role, encryptionKey);
        res.json({
            message: 'Tenant vacated bed successfully',
            bed: result.bed,
            tenant: result.tenant
        });
    } catch (error) {
        if (error.message.includes('not assigned') || error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getAll(req, res) {
    try {
        const { limit = 100, offset = 0, status } = req.query;
        const tenants = await tenantService.getAll({ 
            limit: parseInt(limit), 
            offset: parseInt(offset),
            status
        });
        res.json(tenants);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getByBed(req, res) {
    try {
        const { bedId } = req.validated.params;
        const { role } = req.user;
        const isStaff = role !== 'TENANT';
        const tenant = await tenantService.getByBed(bedId, isStaff);
        if (!tenant) {
            return res.status(404).json({ error: 'No tenant assigned to this bed' });
        }
        res.json(tenant);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

module.exports = {
    getProfile,
    getById,
    updateProfile,
    assignBed,
    vacateBed,
    getAll,
    getByBed,
    validateUpdateProfile,
    validateTenantId,
    validateAssignBed
};