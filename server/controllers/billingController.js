// server/controllers/billingController.js
// Billing HTTP handlers

const billingService = require('../services/billingService');
const { validateGenerateMonthly, validateApplyPenalties, validateTenantId, validateMonth } = require('../validators/billingValidator');

async function getOverdue(req, res) {
    try {
        const { limit = 100, offset = 0 } = req.query;
        const overdue = await billingService.getOverdue({ 
            limit: parseInt(limit), 
            offset: parseInt(offset) 
        });
        res.json(overdue);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getMonthlyRevenue(req, res) {
    try {
        const { month } = req.validated.query;
        const revenue = await billingService.getMonthlyRevenue(month);
        res.json(revenue);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getByTenant(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const { limit = 50, offset = 0 } = req.query;
        const billing = await billingService.getByTenant(tenantId, { 
            limit: parseInt(limit), 
            offset: parseInt(offset) 
        });
        res.json(billing);
    } catch (error) {
        if (error.message === 'Tenant not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function generateMonthly(req, res) {
    try {
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await billingService.generateMonthly(userId, role, encryptionKey);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function applyPenalties(req, res) {
    try {
        const { penaltyAmount = 500 } = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await billingService.applyPenalties(userId, role, encryptionKey, penaltyAmount);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

module.exports = {
    getOverdue,
    getMonthlyRevenue,
    getByTenant,
    generateMonthly,
    applyPenalties,
    validateGenerateMonthly,
    validateApplyPenalties,
    validateTenantId,
    validateMonth
};