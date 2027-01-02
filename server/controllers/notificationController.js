// server/controllers/notificationController.js
// Notification HTTP handlers (pure ERD notifications table, scoped strictly to req.user.userId)

const pool = require('../config/db');
const { NotificationRepository } = require('../repositories');
const { withRls } = require('../utils/transaction');

const notifRepo = new NotificationRepository(pool);

async function listMine(req, res) {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200);
        const rows = await withRls(req.user, (client) =>
            notifRepo.findByUserId(req.user.userId, { limit }, client)
        );
        res.json(rows);
    } catch (error) {
        console.error('Notification controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function markRead(req, res) {
    try {
        const notificationId = Number(req.params.notificationId);
        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            return res.status(400).json({ error: 'Invalid notificationId' });
        }
        const updated = await withRls(req.user, (client) =>
            notifRepo.markRead(notificationId, req.user.userId, client)
        );
        if (!updated) {
            return res.status(404).json({ error: 'Notification not found' });
        }
        res.json(updated);
    } catch (error) {
        console.error('Notification controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function deleteOne(req, res) {
    try {
        const notificationId = Number(req.params.notificationId);
        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            return res.status(400).json({ error: 'Invalid notificationId' });
        }
        const deleted = await withRls(req.user, (client) =>
            notifRepo.deleteOne(notificationId, req.user.userId, client)
        );
        if (!deleted) {
            return res.status(404).json({ error: 'Notification not found' });
        }
        res.json({ message: 'Notification deleted', notification_id: deleted.notification_id });
    } catch (error) {
        console.error('Notification controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

async function deleteAll(req, res) {
    try {
        const deletedCount = await withRls(req.user, (client) =>
            notifRepo.deleteAllForUser(req.user.userId, client)
        );
        res.json({ message: 'All notifications deleted', deletedCount });
    } catch (error) {
        console.error('Notification controller error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = {
    listMine,
    markRead,
    deleteOne,
    deleteAll
};
