// server/services/tenantService.js
// Tenant business logic: profile management, bed coordination

const { TenantRepository, UserRepository, BedRepository } = require('../repositories');
const BedService = require('./bedService');

class TenantService {
    constructor(pool) {
        this.tenantRepo = new TenantRepository(pool);
        this.userRepo = new UserRepository(pool);
        this.bedRepo = new BedRepository(pool);
        this.bedService = new BedService(pool);
    }

    async getProfile(userId, isStaff = false) {
        const tenant = await this.tenantRepo.findByUserId(userId, { isStaff });
        if (!tenant) {
            throw new Error('Tenant profile not found');
        }
        return tenant;
    }

    async getById(tenantId, isStaff = false) {
        const tenant = await this.tenantRepo.findByIdWithPii(tenantId, { isStaff });
        if (!tenant) {
            throw new Error('Tenant not found');
        }
        return tenant;
    }

    async updateProfile(tenantId, data, isStaff = false) {
        // Validate allowed fields
        const allowedSelf = ['firstName', 'lastName', 'contactNumber', 'emergencyContact'];
        const allowedStaff = [...allowedSelf, 'bedId', 'status', 'unpaidBalance'];

        const allowed = isStaff ? allowedStaff : allowedSelf;
        const hasValidField = Object.keys(data).some(key => allowed.includes(key));

        if (!hasValidField) {
            throw new Error('No valid fields to update');
        }

        const updated = await this.tenantRepo.update(tenantId, data, { isStaff });
        if (!updated) {
            throw new Error('Tenant not found');
        }
        return updated;
    }

    async assignBed(tenantId, bedId, userId, role, encryptionKey) {
        // Delegate to BedService for the full assignment flow
        return this.bedService.assignTenant(bedId, tenantId, userId, role, encryptionKey);
    }

    async vacateBed(tenantId, userId, role, encryptionKey) {
        const tenant = await this.tenantRepo.findByIdWithPii(tenantId, { isStaff: true });
        if (!tenant || !tenant.bed_id) {
            throw new Error('Tenant not assigned to a bed');
        }
        return this.bedService.vacateBed(tenant.bed_id, userId, role, encryptionKey);
    }

    async getAll({ limit = 100, offset = 0, status } = {}) {
        return this.tenantRepo.findAllWithPii({ limit, offset, status });
    }

    async getByBed(bedId, isStaff = false) {
        return this.tenantRepo.findByBedId(bedId, { isStaff });
    }
}

module.exports = TenantService;