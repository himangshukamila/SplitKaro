import { create } from 'zustand';

import * as notificationService from '../services/notificationService';

const markNotificationReadLocally = (notifications, notificationId) =>
  notifications.map((notification) =>
    notification._id === notificationId
      ? { ...notification, read: true }
      : notification
  );

const useNotificationStore = create((set, get) => ({
  // State
  notifications: [],
  unreadCount: 0,
  error: null,

  // Actions

  /** Fetch notifications (on Activity tab open + pull to refresh) */
  fetchNotifications: async ({ page = 1, limit = 50 } = {}) => {
    try {
      set({ error: null });
      const result = await notificationService.getNotifications({ page, limit });
      set({
        notifications: result.data.notifications,
        unreadCount: result.data.unreadCount,
      });
      return result.data;
    } catch (err) {
      console.log('fetchNotifications error:', err.response?.status, err.message);
      set({ error: 'Could not load notifications. Pull down to retry.' });
      throw err;
    }
  },

  /** Mark all notifications as read */
  markAllRead: async () => {
    try {
      await notificationService.markAllRead();
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
        unreadCount: 0,
      }));
    } catch (err) {
      console.log('markAllRead error:', err.message);
    }
  },

  /** Mark a single notification as read and persist it to the backend */
  markOneRead: async (notificationId) => {
    const targetNotification = get().notifications.find((n) => n._id === notificationId);
    if (!targetNotification || targetNotification.read) {
      return;
    }

    set((state) => {
      const updated = markNotificationReadLocally(state.notifications, notificationId);
      const unreadCount = updated.filter((n) => !n.read).length;
      return { notifications: updated, unreadCount };
    });

    try {
      await notificationService.markNotificationRead(notificationId);
    } catch (err) {
      console.log('markOneRead error:', err.response?.status, err.message);
      await get().fetchNotifications().catch(() => {});
    }
  },

  /** Insert a realtime notification pushed from Socket.IO */
  addIncomingNotification: (notification) => {
    if (!notification?._id) return;

    set((state) => {
      const normalizedNotification = {
        ...notification,
        read: notification.read ?? false,
      };
      const nextNotifications = [
        normalizedNotification,
        ...state.notifications.filter((item) => item._id !== notification._id),
      ];
      const unreadCount = nextNotifications.filter((item) => !item.read).length;

      return {
        notifications: nextNotifications,
        unreadCount,
        error: null,
      };
    });
  },

  /** Clear local notification state on logout */
  reset: () => {
    set({
      notifications: [],
      unreadCount: 0,
      error: null,
    });
  },
}));

export default useNotificationStore;
