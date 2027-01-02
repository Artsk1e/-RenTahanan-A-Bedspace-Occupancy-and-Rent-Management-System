// server/controllers/billingController.js
// Billing HTTP handlers

const pool = require('../config/db');
const BillingService = require('../services/billingService');
const {
    validateGenerateMonthly,
    validateApplyPenalties,
    validateTenantId,
    validateMonth
} = require('../validators/billingValidator');

const billingService = new BillingService(pool);

async function getAll(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 500, 1), 1000);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const statements = await billingService.getAll({ limit, offset }, req.user);
        res.json(statements);
    } catch (error) {
        console.error('Billing controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getOverdue(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 500, 1), 1000);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const overdue = await billingService.getOverdue({ limit, offset }, req.user);
        res.json(overdue);
    } catch (error) {
        console.error('Billing controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getMonthlyRevenue(req, res) {
    try {
        const { month } = req.validated.query;
        const revenue = await billingService.getMonthlyRevenue(month, req.user);
        res.json(revenue);
    } catch (error) {
        console.error('Billing controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getByTenant(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const billing = await billingService.getByTenant(tenantId, { limit, offset }, req.user);
        res.json(billing);
    } catch (error) {
        if (error.message === 'Forbidden') {
            return res.status(403).json({ error: 'Cannot view other tenant billing statements' });
        }
        if (error.message === 'Tenant not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Billing controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function generateMonthly(req, res) {
    try {
        const result = await billingService.generateMonthly(req.user);
        res.json(result);
    } catch (error) {
        console.error('Billing controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function checkOverdue(req, res) {
    try {
        const result = await billingService.checkOverdue(req.user);
        res.json(result);
    } catch (error) {
        console.error('Billing controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function applyPenalties(req, res) {
    try {
        const { penaltyAmount = 500 } = req.validated.body;
        const result = await billingService.applyPenalties(req.user, penaltyAmount);
        res.json(result);
    } catch (error) {
        console.error('Billing controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    getAll,
    getOverdue,
    getMonthlyRevenue,
    getByTenant,
    generateMonthly,
    checkOverdue,
    applyPenalties,
    validateGenerateMonthly,
    validateApplyPenalties,
    validateTenantId,
    validateMonth
};
