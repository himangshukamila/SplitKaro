import api from './api';

export const getMe = async () => {
  const { data } = await api.get('/user/me');
  return data;
};

export const updateMe = async (updates) => {
  const { data } = await api.put('/user/me', updates);
  return data;
};

export const getUserById = async (userId) => {
  const { data } = await api.get(`/user/${userId}`);
  return data;
};

export const saveFcmToken = async (fcmToken) => {
  const { data } = await api.post('/user/fcm-token', { fcmToken });
  return data;
};

export const getActivity = async ({ page = 1, limit = 30 } = {}) => {
  const { data } = await api.get('/user/activity', { params: { page, limit } });
  return data;
};
