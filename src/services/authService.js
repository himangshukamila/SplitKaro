import api from './api';

/**
 * Send Firebase ID token to backend for verification.
 * Backend verifies with Firebase Admin SDK, creates/finds user, returns JWT.
 */
export const verifyFirebaseToken = async ({ idToken }) => {
  const { data } = await api.post('/auth/firebase-verify', { idToken });
  return data;
};
