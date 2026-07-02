const Notification = require('../models/Notification');

/**
 * GET /api/notifications
 * List current user's notifications (newest first)
 */
const getNotifications = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const notifications = await Notification.find({ recipientId: req.userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Notification.countDocuments({ recipientId: req.userId });
    const unreadCount = await Notification.countDocuments({
      recipientId: req.userId,
      read: false,
    });

    res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/notifications/:notificationId/read
 * Mark a single notification as read
 */
const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.notificationId,
        recipientId: req.userId,
      },
      { read: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOTIFICATION_NOT_FOUND',
          message: 'Notification not found.',
        },
      });
    }

    res.json({
      success: true,
      data: { notification },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/notifications/read-all
 * Mark all notifications as read
 */
const markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipientId: req.userId, read: false },
      { read: true }
    );

    res.json({
      success: true,
      data: { message: 'All notifications marked as read.' },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getNotifications, markNotificationRead, markAllRead };
