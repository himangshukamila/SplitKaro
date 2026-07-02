const express = require('express');
const auth = require('../middleware/auth');
const {
  getNotifications,
  markNotificationRead,
  markAllRead,
} = require('../controllers/notificationController');

const router = express.Router();

// All notification routes require authentication
router.use(auth);

// GET /api/notifications
router.get('/', getNotifications);

// PUT /api/notifications/:notificationId/read
router.put('/:notificationId/read', markNotificationRead);

// PUT /api/notifications/read-all
router.put('/read-all', markAllRead);

module.exports = router;
