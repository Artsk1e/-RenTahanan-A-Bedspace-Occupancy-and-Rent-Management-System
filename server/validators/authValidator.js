// server/validators/authValidator.js
// Zod validation schemas for auth endpoints

const { z } = require('zod');

const loginSchema = z.object({
    body: z.object({
        username: z.string().min(3).max(50),
        password: z.string().min(6).max(100)
    })
});

const registerSchema = z.object({
    body: z.object({
        username: z.string().min(3).max(50),
        password: z.string().min(6).max(100),
        firstName: z.string().min(1).max(100),
        lastName: z.string().min(1).max(100),
        contactNumber: z.string().max(20).optional(),
        emergencyContact: z.string().max(20).optional(),
        bedId: z.number().int().positive().optional()
    })
});

function validateLogin(req, res, next) {
    const result = loginSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

function validateRegister(req, res, next) {
    const result = registerSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = { validateLogin, validateRegister };