import axios from 'axios';

import { API_BASE_URL, TOKEN_KEY } from '../constants/config';
import { getItem, deleteItem } from '../utils/secureStorage';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach Bearer token to every request + log request (section 17)
api.interceptors.request.use(async (config) => {
  const token = await getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  console.log('API REQUEST:', config.method?.toUpperCase(), config.baseURL + config.url, config.data || '');
  console.log('API AUTH HEADER:', config.headers.Authorization ? 'Bearer ***' + config.headers.Authorization.slice(-6) : 'NONE');
  return config;
});

// Log responses and handle 401 → redirect to login (section 13)
api.interceptors.response.use(
  (response) => {
    console.log('API RESPONSE:', response.status, response.config.url, JSON.stringify(response.data).slice(0, 200));
    return response;
  },
  async (error) => {
    console.log('API ERROR:', error.response?.status, error.config?.url, error.response?.data || error.message);
    if (error.response?.status === 401) {
      // Clear token and let the auth store handle navigation
      await deleteItem(TOKEN_KEY);
      // The authStore listener in navigation will handle redirect
    }
    return Promise.reject(error);
  },
);

export default api;
