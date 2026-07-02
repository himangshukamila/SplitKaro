import { create } from 'zustand';

import { TOKEN_KEY } from '../constants/config';
import { getItem, setItem, deleteItem } from '../utils/secureStorage';
import * as authService from '../services/authService';
import * as userService from '../services/userService';
import useNotificationStore from './notificationStore';
import { uploadImage } from '../utils/imageUpload';
import {
  registerForPushNotifications,
  savePushTokenToBackend,
} from '../utils/notificationSetup';
import { initSocket, disconnectSocket } from '../services/socketService';

const isLocalImageUri = (uri) => {
  if (typeof uri !== 'string' || uri.length === 0) return false;
  return !uri.startsWith('http://') && !uri.startsWith('https://');
};

const useAuthStore = create((set, get) => ({
  // State
  token: null,
  user: null,
  isAuthenticated: false,
  isLoading: true, // true during initial token check
  viewedUser: null, // Other user's profile (for OtherUserProfileScreen)

  // Actions

  /** Check for stored token on app launch (section 16) */
  initialize: async () => {
    const MIN_SPLASH_MS = 3500; // guarantee splash is visible for at least 3.5s
    const startedAt = Date.now();

    try {
      const token = await getItem(TOKEN_KEY);
      if (token) {
        set({ token, isAuthenticated: true });
        // Fetch fresh profile
        await get().fetchProfile();
      }
    } catch {
      // Token invalid or expired
      await deleteItem(TOKEN_KEY);
    } finally {
      // Wait out any remaining minimum time before hiding the splash
      const remaining = MIN_SPLASH_MS - (Date.now() - startedAt);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }
      set({ isLoading: false });
    }
  },

  /**
   * Verify Firebase ID token with backend.
   * Called after Firebase phone auth succeeds on the client.
   */
  verifyFirebaseToken: async ({ idToken }) => {
    const result = await authService.verifyFirebaseToken({ idToken });
    const { token, user, isNewUser } = result.data;

    await setItem(TOKEN_KEY, token);
    set({ token, user, isAuthenticated: true });

    // Register and save FCM token for push notifications
    registerForPushNotifications()
      .then((pushToken) => savePushTokenToBackend(pushToken))
      .catch(() => {}); // notification setup failures never block auth

    if (user?._id) initSocket(user._id);

    return { isNewUser, user };
  },

  /** Fetch current user profile */
  fetchProfile: async () => {
    try {
      const result = await userService.getMe();
      set({ user: result.data.user });
      if (result.data.user?._id) {
        initSocket(result.data.user._id);
      }
    } catch {
      // If 401, interceptor handles token removal
    }
  },

  /** Update profile (name, upiId, profilePhoto, paymentQR) */
  updateProfile: async (updates) => {
    const preparedUpdates = { ...updates };

    if (isLocalImageUri(preparedUpdates.profilePhoto)) {
      preparedUpdates.profilePhoto = await uploadImage(preparedUpdates.profilePhoto, 'profiles');
    }

    if (isLocalImageUri(preparedUpdates.paymentQR)) {
      preparedUpdates.paymentQR = await uploadImage(preparedUpdates.paymentQR, 'profiles');
    }

    const result = await userService.updateMe(preparedUpdates);
    set({ user: result.data.user });
    return result.data.user;
  },

  /** Fetch another user's public profile */
  fetchUserById: async (userId) => {
    const result = await userService.getUserById(userId);
    set({ viewedUser: result.data.user });
    return result.data.user;
  },

  /** Clear viewed user when leaving profile screen */
  clearViewedUser: () => {
    set({ viewedUser: null });
  },

  /** Logout — clear token and state */
  logout: async () => {
    await deleteItem(TOKEN_KEY);
    disconnectSocket();
    useNotificationStore.getState().reset();
    set({ token: null, user: null, isAuthenticated: false });
  },
}));

export default useAuthStore;
