// server/routes/notifications.js
const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { listMine, markRead, deleteOne, deleteAll } = require('../controllers/notificationController');

router.use(authenticateToken);

router.get('/', listMine);
router.patch('/:notificationId/read', markRead);
router.delete('/:notificationId', deleteOne);
router.delete('/', deleteAll);

module.exports = router;
