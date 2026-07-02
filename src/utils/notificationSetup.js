import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

const messaging = Platform.OS === 'web' ? null : require('@react-native-firebase/messaging').default;

import api from '../services/api';

// Configure how notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const normalizeNotificationData = (data = {}) =>
  Object.entries(data || {}).reduce((acc, [key, value]) => {
    if (value === undefined || value === null) {
      return acc;
    }

    acc[key] = String(value);
    return acc;
  }, {});

const getApnsTokenWithRetry = async () => {
  if (Platform.OS !== 'ios') {
    return null;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const apnsToken = await messaging().getAPNSToken();
    if (apnsToken) {
      return apnsToken;
    }

    await wait(400);
  }

  return null;
};

/**
 * Request notification permissions and return the device's FCM token.
 * On Android, also creates the notification channel.
 */
export async function registerForPushNotifications() {
  if (Platform.OS === 'web') {
    return null;
  }
  // Android emulators with Play services can receive FCM, but iOS simulators cannot.
  if (Platform.OS === 'ios' && !Device.isDevice) {
    console.log('[Notifications] Push notifications require a physical iOS device');
    return null;
  }

  // Check existing permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  // Request if not already granted
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('[Notifications] Permission not granted');
    return null;
  }

  if (Platform.OS === 'ios') {
    try {
      await messaging().requestPermission();
    } catch (err) {
      console.error('[Notifications] Firebase Messaging permission request failed:', err.message);
    }
  }

  // Create Android notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('splitkaro-default', {
      name: 'SplitKaro',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      sound: 'default',
    });
  }

  // Get the FCM token from the native Firebase Messaging SDK.
  try {
    if (!messaging().isDeviceRegisteredForRemoteMessages) {
      await messaging().registerDeviceForRemoteMessages();
    }

    const apnsToken = await getApnsTokenWithRetry();
    if (Platform.OS === 'ios') {
      console.log('[Notifications] APNs token:', apnsToken || 'missing');
    }

    const token = await messaging().getToken();
    if (!token) {
      console.log('[Notifications] Firebase Messaging returned an empty token');
      return null;
    }

    // Temporary debug log:
    // This prints the exact device FCM token in Metro / Xcode logs so you can
    // copy it into Firebase Console for manual push-notification testing.
    console.log('[Notifications] FCM token:', token);

    return token;
  } catch (err) {
    console.error('[Notifications] Failed to get FCM token:', err.message);
    return null;
  }
}

/**
 * Save the FCM token to the backend.
 * Failures are logged but never block the app.
 */
export async function savePushTokenToBackend(token) {
  if (!token) return;
  try {
    await api.post('/user/fcm-token', { fcmToken: token });
  } catch (err) {
    console.error('[Notifications] Failed to save token to backend:', err.message);
  }
}

/**
 * Listen for FCM token rotation and keep the backend in sync.
 * Returns an unsubscribe function.
 */
export function subscribeToPushTokenRefresh() {
  if (Platform.OS === 'web') {
    return () => {};
  }
  return messaging().onTokenRefresh(async (token) => {
    await savePushTokenToBackend(token);
  });
}

export function extractRemoteNotificationData(remoteMessage) {
  return normalizeNotificationData(remoteMessage?.data || {});
}

export function subscribeToForegroundMessages(onMessageReceived) {
  if (Platform.OS === 'web') {
    return () => {};
  }
  return messaging().onMessage(async (remoteMessage) => {
    const data = extractRemoteNotificationData(remoteMessage);
    const title = remoteMessage?.notification?.title || '';
    const body = remoteMessage?.notification?.body || '';

    console.log('[Notifications] Foreground FCM message:', { title, body, data });

    if (typeof onMessageReceived === 'function') {
      await onMessageReceived({ remoteMessage, data });
    }

    if (!title && !body) {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: title || 'SplitKaro',
        body,
        data,
        sound: 'default',
      },
      trigger: null,
    });
  });
}

/**
 * Parse notification data and return the target screen + params for deep linking.
 * Returns null if no valid navigation target is found.
 *
 * @param {Object} data - Notification data payload
 * @returns {{ screen: string, params: Object } | null}
 */
export function getNavigationTarget(data) {
  if (!data || !data.type) return null;

  const { type, groupId, expenseId, settlementId } = data;

  switch (type) {
    case 'expense_added':
      if (expenseId && groupId) {
        return {
          screen: 'ExpenseDetail',
          params: { groupId, expenseId },
        };
      }
      break;

    case 'payment_submitted':
      if (groupId) {
        return {
          screen: 'GroupDetail',
          params: {
            groupId,
            openDues: true,
            pendingSettlementId: settlementId || null,
          },
        };
      }
      break;

    case 'payment_confirmed':
    case 'payment_disputed':
      if (groupId) {
        return {
          screen: 'GroupDetail',
          params: { groupId },
        };
      }
      break;

    case 'member_joined':
      if (groupId) {
        return {
          screen: 'GroupDetail',
          params: { groupId },
        };
      }
      break;

    case 'member_removed':
      // Navigate to home — user is no longer in the group
      return null;
  }

  return null;
}
