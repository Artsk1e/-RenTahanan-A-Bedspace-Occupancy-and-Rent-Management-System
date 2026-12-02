// server/controllers/roomController.js
// Room HTTP handlers

const roomService = require('../services/roomService');
const { validateCreateRoom, validateUpdateRoom, validateRoomId } = require('../validators/roomValidator');

async function getAllActive(req, res) {
    try {
        const { limit = 100, offset = 0 } = req.query;
        const rooms = await roomService.getAllActive({ 
            limit: parseInt(limit), 
            offset: parseInt(offset) 
        });
        res.json(rooms);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getAll(req, res) {
    try {
        const { limit = 100, offset = 0 } = req.query;
        const rooms = await roomService.getAll({ 
            limit: parseInt(limit), 
            offset: parseInt(offset) 
        });
        res.json(rooms);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
}

async function getById(req, res) {
    try {
        const { roomId } = req.validated.params;
        const room = await roomService.getById(roomId);
        res.json(room);
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function getWithBedSummary(req, res) {
    try {
        const { roomId } = req.validated.params;
        const summary = await roomService.getWithBedSummary(roomId);
        res.json(summary);
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function create(req, res) {
    try {
        const data = req.validated.body;
        const room = await roomService.create(data);
        res.status(201).json(room);
    } catch (error) {
        if (error.message.includes('required') || error.message.includes('positive') || error.message.includes('alphanumeric')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function update(req, res) {
    try {
        const { roomId } = req.validated.params;
        const data = req.validated.body;
        const room = await roomService.update(roomId, data);
        res.json(room);
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('positive') || error.message.includes('required')) {
            return res.status(400).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
    }
}

async function deleteRoom(req, res) {
    try {
        const { roomId } = req.validated.params;
        const result = await roomService.delete(roomId);
        res.json({ message: 'Room deleted successfully', room: result });
    } catch (error) {
        if (error.message === 'Room not found') {
            return res.status(404).json({ error: error.message });
        }
        if (error.message.includes('existing beds')) {
            return res.status(409).json({ error: error.message });
        }
        res.status(500).json({ error: error.message });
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