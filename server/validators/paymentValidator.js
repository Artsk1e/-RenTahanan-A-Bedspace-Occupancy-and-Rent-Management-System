// server/validators/paymentValidator.js
// Zod validation schemas for payment endpoints

const { z } = require('zod');

const processPaymentSchema = z.object({
    body: z.object({
        billingStatementId: z.number().int().positive(),
        amount: z.number().positive(),
        orNumber: z.string().optional(),
        paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'GCASH', 'PAYMAYA', 'OTHER']).optional().default('CASH')
    })
});

const orNumberSchema = z.object({
    params: z.object({
        orNumber: z.string().min(1)
    })
});

const statementIdSchema = z.object({
    params: z.object({
        statementId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const tenantIdSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const filterSchema = z.object({
    query: z.object({
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'GCASH', 'PAYMAYA', 'OTHER']).optional(),
        limit: z.string().regex(/^\d+$/).transform(Number).optional().default('100'),
        offset: z.string().regex(/^\d+$/).transform(Number).optional().default('0')
    })
});

const monthSchema = z.object({
    query: z.object({
        month: z.string().regex(/^\d{4}-\d{2}$/).optional() // YYYY-MM format
    })
});

function validateProcessPayment(req, res, next) {
    const result = processPaymentSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateOrNumber(req, res, next) {
    const result = orNumberSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid OR number', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateStatementId(req, res, next) {
    const result = statementIdSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid statementId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateTenantId(req, res, next) {
    const result = tenantIdSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid tenantId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateFilters(req, res, next) {
    const result = filterSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid filters', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateMonth(req, res, next) {
    const result = monthSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid month format (YYYY-MM)', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = {
    validateProcessPayment,
    validateOrNumber,
    validateStatementId,
    validateTenantId,
    validateFilters,
    validateMonth
};