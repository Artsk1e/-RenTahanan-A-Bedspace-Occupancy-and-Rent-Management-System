// server/repositories/notificationRepository.js
// Notification data access strictly matching the ERD notifications table

const BaseRepository = require('./baseRepository');

class NotificationRepository extends BaseRepository {
    constructor(pool) {
        super('notifications', pool);
    }

    getPkColumn() {
        return 'notification_id';
    }

    async findByUserId(userId, { limit = 100 } = {}, client) {
        const sql = `
            SELECT notification_id, user_id, title, message, type, is_read,
                   linked_entity_type, linked_entity_id, created_at
            FROM notifications
            WHERE user_id = $1
            ORDER BY created_at DESC, notification_id DESC
            LIMIT $2
        `;
        const result = await this.queryWithClient(client, sql, [userId, limit]);
        return result.rows;
    }

    async create({
        userId,
        title,
        message,
        type = 'SYSTEM',
        linkedEntityType = null,
        linkedEntityId = null
    }, client) {
        const sql = `
            INSERT INTO notifications (
                user_id, title, message, type, is_read, linked_entity_type, linked_entity_id
            )
            VALUES ($1, $2, $3, $4, FALSE, $5, $6)
            RETURNING notification_id, user_id, title, message, type, is_read,
                      linked_entity_type, linked_entity_id, created_at
        `;
        const result = await this.queryWithClient(client, sql, [
            userId,
            title,
            message,
            type,
            linkedEntityType,
            linkedEntityId
        ]);
        return result.rows[0];
    }

    async notifyRoles(roles, {
        title,
        message,
        type = 'SYSTEM',
        linkedEntityType = null,
        linkedEntityId = null
    }, client) {
        const sql = `
            INSERT INTO notifications (
                user_id, title, message, type, is_read, linked_entity_type, linked_entity_id
            )
            SELECT u.user_id, $1, $2, $3, FALSE, $4, $5
            FROM users u
            WHERE u.role = ANY($6::user_role[])
            RETURNING notification_id, user_id, title, message, type, is_read,
                      linked_entity_type, linked_entity_id, created_at
        `;
        const result = await this.queryWithClient(client, sql, [
            title,
            message,
            type,
            linkedEntityType,
            linkedEntityId,
            roles
        ]);
        return result.rows;
    }

    async markRead(notificationId, userId, client) {
        const sql = `
            UPDATE notifications
            SET is_read = TRUE
            WHERE notification_id = $1 AND user_id = $2
            RETURNING notification_id, user_id, title, message, type, is_read,
                      linked_entity_type, linked_entity_id, created_at
        `;
        const result = await this.queryWithClient(client, sql, [notificationId, userId]);
        return result.rows[0] || null;
    }

    async deleteOne(notificationId, userId, client) {
        const sql = `
            DELETE FROM notifications
            WHERE notification_id = $1 AND user_id = $2
            RETURNING notification_id
        `;
        const result = await this.queryWithClient(client, sql, [notificationId, userId]);
        return result.rows[0] || null;
    }

    async deleteAllForUser(userId, client) {
        const sql = `DELETE FROM notifications WHERE user_id = $1`;
        const result = await this.queryWithClient(client, sql, [userId]);
        return result.rowCount || 0;
    }
}

module.exports = NotificationRepository;
