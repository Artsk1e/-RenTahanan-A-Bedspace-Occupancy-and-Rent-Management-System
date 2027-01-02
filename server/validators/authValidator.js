// server/validators/authValidator.js
// Zod validation schemas for auth endpoints

const { z } = require('zod');

const phoneRegex = /^\+?[0-9]{10,15}$/;

const loginSchema = z.object({
    body: z.object({
        username: z.string().trim().min(1, 'Username is required').max(50),
        password: z.string().min(1, 'Password is required').max(100)
    })
});

const registerSchema = z.object({
    body: z.object({
        username: z.string().trim().min(3, 'Username must be at least 3 characters').max(50).regex(/^[a-z0-9._-]+$/i, 'Username contains invalid characters'),
        password: z.string().trim().min(6, 'Password must be at least 6 characters').max(100),
        firstName: z.string().trim().min(1, 'First name is required').max(100),
        lastName: z.string().trim().min(1, 'Last name is required').max(100),
        contactNumber: z.string().trim().regex(phoneRegex, 'Contact number must be 10-15 digits (optional leading +)'),
        emergencyContact: z.string().trim().regex(phoneRegex, 'Emergency contact must be 10-15 digits (optional leading +)'),
        agreedToRules: z.boolean().optional()
    }).strict()
});

const changePasswordSchema = z.object({
    body: z.object({
        currentPassword: z.string().min(1, 'Current password is required').max(100),
        newPassword: z.string().trim().min(6, 'New password must be at least 6 characters').max(100)
    }).refine((data) => data.newPassword !== data.currentPassword, {
        message: 'New password must be different from current password',
        path: ['newPassword']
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

function validateChangePassword(req, res, next) {
    const result = changePasswordSchema.safeParse(req);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
    }
    req.validated = result.data;
    next();
}

module.exports = { validateLogin, validateRegister, validateChangePassword };
