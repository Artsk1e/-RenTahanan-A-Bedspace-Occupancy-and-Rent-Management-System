// server/controllers/paymentController.js
// Payment HTTP handlers

const pool = require('../config/db');
const PaymentService = require('../services/paymentService');
const {
    validateProcessPayment,
    validateAdvancePayment,
    validateOrNumber,
    validateStatementId,
    validateTenantId,
    validateFilters,
    validateMonth
} = require('../validators/paymentValidator');

const paymentService = new PaymentService(pool);

async function processPayment(req, res) {
    try {
        const result = await paymentService.processPayment(req.validated.body, req.user);
        res.status(201).json({
            message: 'Payment processed successfully',
            payment: result.payment,
            statement: result.statement,
            remainingBalance: result.remainingBalance
        });
    } catch (error) {
        if (error.code === '23505' || error.message.includes('already exists')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        if (
            error.message.includes('already paid') ||
            error.message.includes('Partial payments') ||
            error.message.includes('Overpayment') ||
            error.message.includes('acknowledgement') ||
            error.message.includes('required')
        ) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Payment controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function recordAdvancePayment(req, res) {
    try {
        const result = await paymentService.recordAdvancePayment(req.validated.body, req.user);
        res.status(201).json({
            message: 'Advance rent recorded successfully',
            ...result
        });
    } catch (error) {
        if (
            error.code === '23505' ||
            error.message.includes('already exists') ||
            error.message.includes('Settle all unpaid')
        ) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('not found') || error.message.includes('active contract')) {
            return res.status(404).json({ error: error.message });
        }
        if (
            error.message.includes('acknowledgement') ||
            error.message.includes('active boarders') ||
            error.message.includes('required')
        ) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Payment controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getByOrNumber(req, res) {
    try {
        const { orNumber } = req.validated.params;
        const payment = await paymentService.getByOrNumber(orNumber, req.user);
        res.json(payment);
    } catch (error) {
        if (error.message === 'Payment not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Payment controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getByTenant(req, res) {
    try {
        const { tenantId } = req.validated.params;
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const payments = await paymentService.getByTenant(tenantId, { limit, offset }, req.user);
        res.json(payments);
    } catch (error) {
        if (error.message === 'Forbidden') {
            return res.status(403).json({ error: 'Cannot view other tenant payments' });
        }
        console.error('Payment controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getByBillingStatement(req, res) {
    try {
        const { statementId } = req.validated.params;
        const payments = await paymentService.getByBillingStatement(statementId, req.user);
        res.json(payments);
    } catch (error) {
        console.error('Payment controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getMonthlyCollections(req, res) {
    try {
        const { month } = req.validated.query;
        const collections = await paymentService.getMonthlyCollections(month, req.user);
        res.json(collections);
    } catch (error) {
        console.error('Payment controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getAll(req, res) {
    try {
        const { startDate, endDate, limit = 100, offset = 0 } = req.validated.query;
        const payments = await paymentService.getAll({ startDate, endDate, limit, offset }, req.user);
        res.json(payments);
    } catch (error) {
        console.error('Payment controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    processPayment,
    recordAdvancePayment,
    getByOrNumber,
    getByTenant,
    getByBillingStatement,
    getMonthlyCollections,
    getAll,
    validateProcessPayment,
    validateAdvancePayment,
    validateOrNumber,
    validateStatementId,
    validateTenantId,
    validateFilters,
    validateMonth
};
