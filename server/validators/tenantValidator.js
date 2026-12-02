// server/validators/tenantValidator.js
// Zod validation schemas for tenant endpoints

const { z } = require('zod');

const updateProfileSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    }),
    body: z.object({
        firstName: z.string().min(1).max(100).optional(),
        lastName: z.string().min(1).max(100).optional(),
        contactNumber: z.string().max(20).optional(),
        emergencyContact: z.string().max(20).optional(),
        // Staff-only fields (validated in service)
        bedId: z.number().int().positive().optional(),
        status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
        unpaidBalance: z.number().optional()
    }).refine(data => Object.keys(data).length > 0, 'At least one field required')
});

const tenantIdSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    })
});

const assignBedSchema = z.object({
    params: z.object({
        tenantId: z.string().regex(/^\d+$/).transform(Number)
    }),
    body: z.object({
        bedId: z.number().int().positive()
    })
});

function validateUpdateProfile(req, res, next) {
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

function validateAssignBed(req, res, next) {
    const result = assignBedSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = { validateUpdateProfile, validateTenantId, validateAssignBed };