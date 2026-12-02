// server/services/authService.js
// Authentication business logic: login, register, token management

const { UserRepository } = require('../repositories');
const { hashPassword, comparePassword } = require('../utils/password');
const { signToken, verifyToken } = require('../utils/jwt');

class AuthService {
    constructor(pool) {
        this.userRepo = new UserRepository(pool);
    }

    async login(username, password) {
        // Find user by username
        const user = await this.userRepo.findByUsername(username);
        if (!user) {
            throw new Error('Invalid credentials');
        }

        // Verify password
        const isValid = await comparePassword(password, user.password_hash);
        if (!isValid) {
            throw new Error('Invalid credentials');
        }

        // Generate JWT token
        const token = signToken({
            userId: user.user_id,
            username: user.username,
            role: user.role
        });

        return {
            user: {
                userId: user.user_id,
                username: user.username,
                role: user.role,
                createdAt: user.created_at
            },
            token
        };
    }

    async registerTenant({ username, password, firstName, lastName, contactNumber, emergencyContact, bedId }) {
        // Check if username already exists
        const existing = await this.userRepo.findByUsername(username);
        if (existing) {
            throw new Error('Username already taken');
        }

        // Hash password
        const passwordHash = await hashPassword(password);

        // Create user with TENANT role
        const user = await this.userRepo.create({
            username,
            passwordHash,
            role: 'TENANT'
        });

        // Generate JWT token
        const token = signToken({
            userId: user.user_id,
            username: user.username,
            role: user.role
        });

        return {
            user: {
                userId: user.user_id,
                username: user.username,
                role: user.role,
                createdAt: user.created_at
            },
            token
        };
    }

    async getProfile(userId, role, encryptionKey) {
        // For AuthService, we just return user info
        // Tenant profile with PII is handled by TenantService
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        return {
            userId: user.user_id,
            username: user.username,
            role: user.role,
            createdAt: user.created_at
        };
    }

    async verifyToken(token) {
        return verifyToken(token);
    }
}

module.exports = AuthService;