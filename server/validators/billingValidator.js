// server/validators/billingValidator.js
// Zod validation schemas for billing endpoints

const { z } = require('zod');

const generateMonthlySchema = z.object({
    body: z.object({}).optional() // No body required
});

const applyPenaltiesSchema = z.object({
    body: z.object({
        penaltyAmount: z.number().positive().optional().default(500)
    })
});

const tenantIdSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const monthSchema = z.object({
    query: z.object({
        month: z.string().regex(/^\d{4}-\d{2}$/).optional() // YYYY-MM format
    })
});

function validateGenerateMonthly(req, res, next) {
    const result = generateMonthlySchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateApplyPenalties(req, res, next) {
    const result = applyPenaltiesSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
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

function validateMonth(req, res, next) {
    const result = monthSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid month format (YYYY-MM)', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = { validateGenerateMonthly, validateApplyPenalties, validateTenantId, validateMonth };