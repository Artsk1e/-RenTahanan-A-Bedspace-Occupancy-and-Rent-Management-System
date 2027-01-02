// server/validators/bedValidator.js
// Zod validation schemas for bed endpoints

const { z } = require('zod');

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createBedSchema = z.object({
    body: z.object({
        roomId: z.number().int().positive(),
        bedCode: z.string().trim().regex(/^R[0-9]{3}-[A-Z]$/)
    })
});

const assignTenantSchema = z.object({
    body: z.object({
        bedId: z.number().int().positive(),
        tenantId: z.number().int().positive(),
        monthlyRate: z.number().positive(),
        advanceRentPaid: z.number().min(0).optional().default(0),
        depositPaid: z.number().min(0).optional().default(0),
        startDate: z.string().regex(isoDateRegex).optional(),
        endDate: z.string().regex(isoDateRegex).optional(),
        signatureBase64: z.string().max(500000).optional()
    })
});

const transferTenantSchema = z.object({
    body: z.object({
        tenantId: z.number().int().positive(),
        newBedId: z.number().int().positive()
    })
});

const updateStatusSchema = z.object({
    params: z.object({
        bedId: z.string().regex(/^\d+$/).transform(Number)
    }),
    body: z.object({
        status: z.enum(['VACANT', 'OVERDUE', 'UNAVAILABLE'])
    })
});

const bedIdSchema = z.object({
    params: z.object({
        bedId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const roomIdSchema = z.object({
    params: z.object({
        roomId: z.string().regex(/^\d+$/).transform(Number)
    })
});

function validateCreateBed(req, res, next) {
    const result = createBedSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateAssignTenant(req, res, next) {
    const result = assignTenantSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateTransferTenant(req, res, next) {
    const result = transferTenantSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateUpdateStatus(req, res, next) {
    const result = updateStatusSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateBedId(req, res, next) {
    const result = bedIdSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid bedId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateRoomId(req, res, next) {
    const result = roomIdSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid roomId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = {
    validateCreateBed,
    validateAssignTenant,
    validateTransferTenant,
    validateUpdateStatus,
    validateBedId,
    validateRoomId
};
