// server/validators/paymentValidator.js
// Zod validation schemas for payment endpoints

const { z } = require('zod');

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const processPaymentSchema = z.object({
    body: z.object({
        billingStatementId: z.number().int().positive(),
        amount: z.number().positive(),
        orNumber: z.string().trim().min(1, 'Official Receipt (OR) number is required').max(50),
        signatureVerified: z.literal(true, {
            errorMap: () => ({ message: 'Tenant acknowledgement of cash payment and OR is required' })
        }),
        paymentDate: z.string().regex(isoDateRegex).optional(),
        remarks: z.string().trim().max(500).optional()
    })
});

const advancePaymentSchema = z.object({
    body: z.object({
        tenantId: z.number().int().positive(),
        monthsCount: z.number().int().min(1).max(6),
        orNumber: z.string().trim().min(1, 'Official Receipt (OR) number is required').max(45),
        signatureVerified: z.literal(true, {
            errorMap: () => ({ message: 'Tenant acknowledgement of advance payment and OR is required' })
        }),
        paymentDate: z.string().regex(isoDateRegex).optional(),
        remarks: z.string().trim().max(500).optional()
    })
});

const orNumberSchema = z.object({
    params: z.object({
        orNumber: z.string().trim().min(1)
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
        startDate: z.string().regex(isoDateRegex).optional(),
        endDate: z.string().regex(isoDateRegex).optional(),
        limit: z.string().regex(/^\d+$/).default('100').transform(Number),
        offset: z.string().regex(/^\d+$/).default('0').transform(Number)
    })
});

const monthSchema = z.object({
    query: z.object({
        month: z.string().regex(/^\d{4}-\d{2}$/).optional()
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

function validateAdvancePayment(req, res, next) {
    const result = advancePaymentSchema.safeParse(req);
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
    validateAdvancePayment,
    validateOrNumber,
    validateStatementId,
    validateTenantId,
    validateFilters,
    validateMonth
};
