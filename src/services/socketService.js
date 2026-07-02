import { io } from 'socket.io-client';
import { API_BASE_URL } from '../constants/config';
import useGroupStore from '../store/groupStore';
import useNotificationStore from '../store/notificationStore';

let socket = null;

export const initSocket = (userId) => {
  if (socket) return socket;

  // Derive the base URL from API_BASE_URL by removing /api if present
  const baseURL = API_BASE_URL.replace(/\/api\/?$/, '');

  socket = io(baseURL, {
    query: { userId },
    transports: ['websocket'],
  });

  socket.on('connect', () => {
    console.log('[Socket.io] Connected to server for user:', userId);
    useNotificationStore.getState().fetchNotifications().catch(() => {});
  });

  socket.on('expense_created', (event) => {
    console.log('[Socket.io] Received expense_created event:', event);

    const groupStore = useGroupStore.getState();
    const activeGroupId = groupStore.activeGroup?._id;
    const eventGroupId = event?.groupId;

    if (!eventGroupId) {
      return;
    }

    if (event?.expense && activeGroupId === eventGroupId) {
      groupStore.insertIncomingExpense(eventGroupId, event.expense);
    }

    groupStore.refreshGroupBalances(eventGroupId).catch(() => {});
  });

  socket.on('notification_created', (notification) => {
    console.log('[Socket.io] Received notification_created event:', notification);
    useNotificationStore.getState().addIncomingNotification(notification);
  });

  socket.on('refetch_data', (event) => {
    console.log('[Socket.io] Received refetch_data event:', event);

    // Get current stores
    const groupStore = useGroupStore.getState();
    const activeGroup = groupStore.activeGroup;
    const eventGroupId = event?.groupId;

    if (eventGroupId) {
      groupStore.refreshGroupBalances(eventGroupId).catch(() => {});
      return;
    }

    // Fallback for legacy socket events that don't identify the affected group.
    groupStore.fetchGroups().catch(() => {});

    if (activeGroup?._id) {
      groupStore.fetchBalances(activeGroup._id).catch(() => {});
    }
  });

  socket.on('disconnect', () => {
    console.log('[Socket.io] Disconnected from server');
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const getSocket = () => socket;
