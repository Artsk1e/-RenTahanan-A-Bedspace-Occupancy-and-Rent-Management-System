// server/validators/roomValidator.js
// Zod validation schemas for room endpoints

const { z } = require('zod');

const createRoomSchema = z.object({
    body: z.object({
        roomNumber: z.string().min(1).max(10).regex(/^[A-Z0-9-]+$/i),
        type: z.enum(['SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD', 'DORMITORY']),
        capacity: z.number().int().positive(),
        floorLevel: z.number().int().positive(),
        status: z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']).optional()
    })
});

const updateRoomSchema = z.object({
    params: z.object({
        roomId: z.string().regex(/^\d+$/).transform(Number)
    }),
    body: z.object({
        roomNumber: z.string().min(1).max(10).regex(/^[A-Z0-9-]+$/i).optional(),
        type: z.enum(['SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD', 'DORMITORY']).optional(),
        capacity: z.number().int().positive().optional(),
        floorLevel: z.number().int().positive().optional(),
        status: z.enum(['ACTIVE', 'INACTIVE', 'MAINTENANCE']).optional()
    }).refine(data => Object.keys(data).length > 0, 'At least one field required')
});

const roomIdSchema = z.object({
    params: z.object({
        roomId: z.string().regex(/^\d+$/).transform(Number)
    })
});

function validateCreateRoom(req, res, next) {
    const result = createRoomSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateUpdateRoom(req, res, next) {
    const result = updateRoomSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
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

module.exports = { validateCreateRoom, validateUpdateRoom, validateRoomId };