// server/services/roomService.js
// Room business logic: CRUD, capacity management

const { RoomRepository, BedRepository } = require('../repositories');

class RoomService {
    constructor(pool) {
        this.roomRepo = new RoomRepository(pool);
        this.bedRepo = new BedRepository(pool);
    }

    async getAllActive({ limit = 100, offset = 0 } = {}) {
        return this.roomRepo.findActive({ limit, offset });
    }

    async getAll({ limit = 100, offset = 0 } = {}) {
        return this.roomRepo.findAll({ limit, offset });
    }

    async getById(roomId) {
        const room = await this.roomRepo.findById(roomId);
        if (!room) {
            throw new Error('Room not found');
        }
        return room;
    }

    async getWithBedSummary(roomId) {
        const summary = await this.roomRepo.findWithBedSummary(roomId);
        if (!summary) {
            throw new Error('Room not found');
        }
        return summary;
    }

    async create({ roomNumber, type, capacity, floorLevel, status = 'ACTIVE' }) {
        // Validate required fields
        if (!roomNumber || !type || !capacity || !floorLevel) {
            throw new Error('roomNumber, type, capacity, and floorLevel are required');
        }

        // Validate capacity and floorLevel are positive
        if (capacity <= 0 || floorLevel <= 0) {
            throw new Error('Capacity and floorLevel must be positive');
        }

        // Validate room_number format
        if (!/^[A-Z0-9-]+$/i.test(roomNumber)) {
            throw new Error('roomNumber must contain only alphanumeric characters and hyphens');
        }

        return this.roomRepo.create({ roomNumber, type, capacity, floorLevel, status });
    }

    async update(roomId, data) {
        const allowedFields = ['room_number', 'type', 'capacity', 'floor_level', 'status'];
        const hasValidField = Object.keys(data).some(key => {
            const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
            return allowedFields.includes(snakeKey);
        });

        if (!hasValidField) {
            throw new Error('No valid fields to update');
        }

        // Validate capacity if provided
        if (data.capacity !== undefined && data.capacity <= 0) {
            throw new Error('Capacity must be positive');
        }
        if (data.floorLevel !== undefined && data.floorLevel <= 0) {
            throw new Error('Floor level must be positive');
        }

        const updated = await this.roomRepo.update(roomId, data);
        if (!updated) {
            throw new Error('Room not found');
        }
        return updated;
    }

    async delete(roomId) {
        // Check if room has beds
        const beds = await this.bedRepo.findByRoomId(roomId);
        if (beds.length > 0) {
            throw new Error('Cannot delete room with existing beds');
        }

        const deleted = await this.roomRepo.delete(roomId);
        if (!deleted) {
            throw new Error('Room not found');
        }
        return deleted;
    }
}

module.exports = RoomService;