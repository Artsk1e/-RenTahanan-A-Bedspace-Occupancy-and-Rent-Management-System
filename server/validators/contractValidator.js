// server/validators/contractValidator.js
// Zod validation schemas for contract endpoints

const { z } = require('zod');

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createContractSchema = z.object({
    body: z.object({
        tenantId: z.number().int().positive(),
        bedId: z.number().int().positive(),
        monthlyRate: z.number().positive(),
        advanceRentPaid: z.number().min(0).optional().default(0),
        depositPaid: z.number().min(0).optional().default(0),
        startDate: z.string().regex(isoDateRegex).optional(),
        endDate: z.string().regex(isoDateRegex).optional(),
        signatureBase64: z.string().max(500000).optional()
    })
});

const terminateContractSchema = z.object({
    params: z.object({
        contractId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const contractIdSchema = z.object({
    params: z.object({
        contractId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const tenantIdParamSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const bedIdParamSchema = z.object({
    params: z.object({
        bedId: z.string().regex(/^\d+$/).transform(Number)
    })
});

function validateCreateContract(req, res, next) {
    const result = createContractSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateTerminateContract(req, res, next) {
    const result = terminateContractSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateContractId(req, res, next) {
    const result = contractIdSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid contractId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateTenantIdParam(req, res, next) {
    const result = tenantIdParamSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid tenantId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateBedIdParam(req, res, next) {
    const result = bedIdParamSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid bedId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = {
    validateCreateContract,
    validateTerminateContract,
    validateContractId,
    validateTenantIdParam,
    validateBedIdParam
};
