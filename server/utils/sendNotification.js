const Notification = require('../models/Notification');
const User = require('../models/User');
const admin = require('./firebaseAdmin');

/**
 * Creates a notification in the database and sends a push notification via FCM.
 * Notification failures are logged but NEVER block the main action (section 13).
 *
 * @param {Object} params
 * @param {string} params.recipientId - User ID of the recipient
 * @param {string} params.type - Notification type (see CLAUDE.md section 8)
 * @param {string} params.title - Notification title
 * @param {string} params.body - Notification body text
 * @param {Object} params.actor - Optional actor snapshot ({ _id, name, profilePhoto })
 * @param {Object} params.data - Additional data (groupId, expenseId, settlementId)
 * @param {Object} params.io - Optional Socket.IO server instance for realtime delivery
 */
const sendNotification = async ({ recipientId, type, title, body, actor, data, io }) => {
  try {
    // Save notification to database
    const notification = await Notification.create({
      recipientId,
      type,
      title,
      body: body || '',
      actor: actor
        ? {
            _id: actor._id,
            name: actor.name || '',
            profilePhoto: actor.profilePhoto || '',
          }
        : undefined,
      data: data || {},
    });

    if (io) {
      io.to(`user_${recipientId}`).emit('notification_created', notification.toObject());
    }

    // Send push notification via FCM
    const recipient = await User.findById(recipientId).select('fcmToken');
    if (recipient?.fcmToken && admin.apps.length) {
      try {
        const messageId = await admin.messaging().send({
          token: recipient.fcmToken,
          notification: { title, body: body || '' },
          data: {
            type: type || '',
            groupId: data?.groupId?.toString() || '',
            expenseId: data?.expenseId?.toString() || '',
            settlementId: data?.settlementId?.toString() || '',
            notificationId: notification._id.toString(),
          },
          android: {
            priority: 'high',
            notification: {
              channelId: 'splitkaro-default',
              sound: 'default',
            },
          },
          apns: {
            payload: {
              aps: {
                sound: 'default',
                badge: 1,
              },
            },
          },
        });
        console.log(`[FCM] Sent ${type || 'notification'} to user ${recipientId}: ${messageId}`);
      } catch (fcmErr) {
        // If token is invalid/expired, clear it from the user record
        if (
          fcmErr.code === 'messaging/invalid-registration-token' ||
          fcmErr.code === 'messaging/registration-token-not-registered'
        ) {
          await User.findByIdAndUpdate(recipientId, { fcmToken: null });
          console.warn(`[FCM] Cleared stale token for user ${recipientId}`);
        } else {
          console.error(`[FCM] Send failed for ${recipientId}:`, fcmErr.message);
        }
      }
    } else if (recipient?.fcmToken && !admin.apps.length) {
      console.log(`[FCM] Would send to ${recipientId}: ${title} (SDK not initialized)`);
    } else {
      console.warn(`[FCM] Skipped send for user ${recipientId}: no device token saved`);
    }

    return notification;
  } catch (err) {
    // Notification failures should not break the main flow (section 13)
    console.error('sendNotification error:', err.message);
  }
};

/**
 * Send the same notification to multiple recipients.
 */
const sendNotificationToMany = async ({ recipientIds, type, title, body, actor, data, io }) => {
  const promises = recipientIds.map((recipientId) =>
    sendNotification({ recipientId, type, title, body, actor, data, io })
  );
  await Promise.allSettled(promises);
};

module.exports = { sendNotification, sendNotificationToMany };
