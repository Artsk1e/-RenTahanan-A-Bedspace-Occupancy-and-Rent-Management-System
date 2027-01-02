// server/controllers/roomController.js
// Room HTTP handlers

const pool = require('../config/db');
const RoomService = require('../services/roomService');
const { validateCreateRoom, validateUpdateRoom, validateRoomId } = require('../validators/roomValidator');

const roomService = new RoomService(pool);

async function getAllActive(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const rooms = await roomService.getAllActive({ limit, offset }, req.user);
        res.json(rooms);
    } catch (error) {
        console.error('Room controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getAll(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
        const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
        const rooms = await roomService.getAll({ limit, offset }, req.user);
        res.json(rooms);
    } catch (error) {
        console.error('Room controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getById(req, res) {
    try {
        const { roomId } = req.validated.params;
        const room = await roomService.getById(roomId, req.user);
        res.json(room);
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Room controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function getWithBedSummary(req, res) {
    try {
        const { roomId } = req.validated.params;
        const summary = await roomService.getWithBedSummary(roomId, req.user);
        res.json(summary);
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        console.error('Room controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function create(req, res) {
    try {
        const room = await roomService.create(req.validated.body, req.user);
        res.status(201).json(room);
    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({ error: 'Room number already exists' });
        }
        if (error.message.includes('required') || error.message.includes('positive') || error.message.includes('alphanumeric')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Room controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function update(req, res) {
    try {
        const { roomId } = req.validated.params;
        const room = await roomService.update(roomId, req.validated.body, req.user);
        res.json(room);
    } catch (error) {
        if (error.message.startsWith('Forbidden')) {
            return res.status(403).json({ error: error.message });
        }
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('active contracts')) {
            return res.status(409).json({ error: error.message });
        }
        if (error.message.includes('positive') || error.message.includes('required') || error.message.includes('No valid')) {
            return res.status(400).json({ error: error.message });
        }
        console.error('Room controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function deleteRoom(req, res) {
    try {
        const { roomId } = req.validated.params;
        const result = await roomService.delete(roomId, req.user);
        res.json({ message: 'Room deleted successfully', room: result });
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('existing beds')) {
            return res.status(409).json({ error: error.message });
        }
        console.error('Room controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    getAllActive,
    getAll,
    getById,
    getWithBedSummary,
    create,
    update,
    delete: deleteRoom,
    validateCreateRoom,
    validateUpdateRoom,
    validateRoomId
};
