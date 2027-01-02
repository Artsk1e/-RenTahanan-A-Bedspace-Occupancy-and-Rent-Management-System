// server/services/roomService.js
// Room business logic: CRUD, capacity management, occupancy protection (pure ERD + RLS)

const { RoomRepository, BedRepository } = require('../repositories');
const { withRls } = require('../utils/transaction');

class RoomService {
    constructor(pool) {
        this.roomRepo = new RoomRepository(pool);
        this.bedRepo = new BedRepository(pool);
    }

    async getAllActive({ limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.roomRepo.findActive({ limit, offset }, client)
        );
    }

    async getAll({ limit = 100, offset = 0 } = {}, userContext = {}) {
        return withRls(userContext, (client) =>
            this.roomRepo.findAll({ limit, offset, orderBy: 'room_number ASC' }, client)
        );
    }

    async getById(roomId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const room = await this.roomRepo.findById(roomId, client);
            if (!room) {
                throw new Error('Room not found');
            }
            if (userContext.role === 'TENANT' && room.status !== 'ACTIVE') {
                throw new Error('Room not found');
            }
            return room;
        });
    }

    async getWithBedSummary(roomId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const summary = await this.roomRepo.findWithBedSummary(roomId, client);
            if (!summary) {
                throw new Error('Room not found');
            }
            return summary;
        });
    }

    async create({ roomNumber, type, capacity, floorLevel, status = 'ACTIVE' }, userContext = {}) {
        if (!roomNumber || !type || !capacity || !floorLevel) {
            throw new Error('roomNumber, type, capacity, and floorLevel are required');
        }
        if (capacity <= 0 || floorLevel <= 0) {
            throw new Error('Capacity and floorLevel must be positive');
        }
        if (!/^[A-Z0-9-]+$/i.test(roomNumber)) {
            throw new Error('roomNumber must contain only alphanumeric characters and hyphens');
        }

        return withRls(userContext, (client) =>
            this.roomRepo.create({ roomNumber, type, capacity, floorLevel, status }, client)
        );
    }

    async update(roomId, data, userContext = {}) {
        if (data.status === 'DECOMMISSIONED' && userContext.role !== 'OWNER') {
            throw new Error('Forbidden: Only the owner can decommission rooms');
        }
        const allowedFields = ['room_number', 'type', 'capacity', 'floor_level', 'status'];
        const hasValidField = Object.keys(data).some((key) => {
            const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
            return allowedFields.includes(snakeKey);
        });

        if (!hasValidField) {
            throw new Error('No valid fields to update');
        }
        if (data.capacity !== undefined && data.capacity <= 0) {
            throw new Error('Capacity must be positive');
        }
        if (data.floorLevel !== undefined && data.floorLevel <= 0) {
            throw new Error('Floor level must be positive');
        }

        return withRls(userContext, async (client) => {
            const existing = await this.roomRepo.findById(roomId, client);
            if (!existing) {
                throw new Error('Room not found');
            }
            if (
                existing.status === 'DECOMMISSIONED' &&
                data.status &&
                data.status !== 'DECOMMISSIONED' &&
                userContext.role !== 'OWNER'
            ) {
                throw new Error('Forbidden: Only the owner can modify a decommissioned room');
            }
            if (
                data.status &&
                ['UNDER_MAINTENANCE', 'DECOMMISSIONED'].includes(data.status) &&
                existing.status !== data.status
            ) {
                const activeCount = await this.roomRepo.countActiveContractsInRoom(roomId, client);
                if (activeCount > 0) {
                    throw new Error('Cannot take room offline while beds have active contracts');
                }
            }

            const updated = await this.roomRepo.update(roomId, data, client);
            if (!updated) {
                throw new Error('Room not found');
            }
            if (
                data.status &&
                ['UNDER_MAINTENANCE', 'DECOMMISSIONED'].includes(data.status) &&
                existing.status !== data.status
            ) {
                await this.bedRepo.cascadeStatusByRoom(roomId, 'VACANT', 'UNAVAILABLE', client);
            } else if (data.status === 'ACTIVE' && existing.status !== 'ACTIVE') {
                await this.bedRepo.cascadeStatusByRoom(roomId, 'UNAVAILABLE', 'VACANT', client);
            }
            return updated;
        });
    }

    async delete(roomId, userContext = {}) {
        return withRls(userContext, async (client) => {
            const existing = await this.roomRepo.findById(roomId, client);
            if (!existing) {
                throw new Error('Room not found');
            }
            const beds = await this.bedRepo.findByRoomId(roomId, {}, client);
            if (beds.length > 0) {
                throw new Error('Cannot delete room with existing beds');
            }
            return this.roomRepo.delete(roomId, client);
        });
    }
}

module.exports = RoomService;
