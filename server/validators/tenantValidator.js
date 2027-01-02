// server/validators/tenantValidator.js
// Zod validation schemas for tenant endpoints

const { z } = require('zod');

const phoneRegex = /^\+?[0-9]{10,15}$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const updateProfileSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    }),
    body: z.object({
        firstName: z.string().trim().min(1).max(100).optional(),
        lastName: z.string().trim().min(1).max(100).optional(),
        contactNumber: z.string().trim().regex(phoneRegex, 'Contact number must be 10-15 digits').optional(),
        emergencyContact: z.string().trim().regex(phoneRegex, 'Emergency contact must be 10-15 digits').optional()
    }).refine(data => Object.keys(data).length > 0, 'At least one field required')
});

const tenantIdSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const bedIdParamSchema = z.object({
    params: z.object({
        bedId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const assignBedSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    }),
    body: z.object({
        bedId: z.number().int().positive(),
        monthlyRate: z.number().positive(),
        advanceRentPaid: z.number().min(0).optional().default(0),
        depositPaid: z.number().min(0).optional().default(0),
        startDate: z.string().regex(isoDateRegex).optional(),
        endDate: z.string().regex(isoDateRegex).optional(),
        signatureBase64: z.string().max(500000).optional()
    })
});

const forceMoveOutSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    }),
    body: z.object({
        reason: z.string().trim().max(500).optional()
    }).optional()
});

function validateUpdateProfile(req, res, next) {
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'status')) {
        return res.status(403).json({
            error: 'Tenant status cannot be modified directly; use lifecycle or debt-settlement endpoints'
        });
    }
    const result = updateProfileSchema.safeParse(req);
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

function validateBedIdParam(req, res, next) {
    const result = bedIdParamSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Invalid bedId', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateAssignBed(req, res, next) {
    const result = assignBedSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateForceMoveOut(req, res, next) {
    const result = forceMoveOutSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = {
    validateUpdateProfile,
    validateTenantId,
    validateBedIdParam,
    validateAssignBed,
    validateForceMoveOut
};
