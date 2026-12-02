// server/validators/contractValidator.js
// Zod validation schemas for contract endpoints

const { z } = require('zod');

const createContractSchema = z.object({
    body: z.object({
        tenantId: z.number().int().positive(),
        bedId: z.number().int().positive(),
        monthlyRate: z.number().positive(),
        advanceRentPaid: z.number().min(0).optional().default(1),
        depositPaid: z.number().min(0).optional().default(1)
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

module.exports = { validateCreateContract, validateTerminateContract, validateContractId };