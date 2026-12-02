// server/controllers/paymentController.js
// Payment HTTP handlers

const paymentService = require('../services/paymentService');
const { validateProcessPayment, validateOrNumber, validateStatementId, validateTenantId, validateFilters, validateMonth } = require('../validators/paymentValidator');

async function processPayment(req, res) {
    try {
        const { billingStatementId, amount, orNumber, paymentMethod } = req.validated.body;
        const { userId, role } = req.user;
        const encryptionKey = process.env.MASTER_KEY;
        
        const result = await paymentService.processPayment(billingStatementId, amount, orNumber, paymentMethod, userId, role, encryptionKey);
        res.status(201).json({
            message: 'Payment processed successfully',
            payment: result.payment,
            statement: result.statement
        });
    } catch (error) {
        if (error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('already paid') || error.message.includes('Partial payments not allowed') || error.message.includes('Minimum due')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getByOrNumber(req, res) {
    try {
        const { orNumber } = req.validated.params;
        const payment = await paymentService.getByOrNumber(orNumber);
        res.json(payment);
    } catch (error) {
        if (error.message === 'Payment not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getByTenant(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const { limit = 50, offset = 0 } = req.query;
        const payments = await paymentService.getByTenant(tenantId, { 
            limit: parseInt(limit), 
            offset: parseInt(offset) 
        });
        res.json(payments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getByBillingStatement(req, res) {
    try {
        const { statementId } = req.validated.params;
        const payments = await paymentService.getByBillingStatement(statementId);
        res.json(payments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getMonthlyCollections(req, res) {
    try {
        const { month } = req.validated.query;
        const collections = await paymentService.getMonthlyCollections(month);
        res.json(collections);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getAll(req, res) {
    try {
        const { startDate, endDate, paymentMethod, limit = 100, offset = 0 } = req.validated.query;
        const payments = await paymentService.getAll({ startDate, endDate, paymentMethod, limit, offset });
        res.json(payments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

module.exports = {
    processPayment,
    getByOrNumber,
    getByTenant,
    getByBillingStatement,
    getMonthlyCollections,
    getAll,
    validateProcessPayment,
    validateOrNumber,
    validateStatementId,
    validateTenantId,
    validateFilters,
    validateMonth
};