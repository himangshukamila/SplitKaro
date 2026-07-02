// API base URL — reads from EXPO_PUBLIC_API_URL env var, falls back to localhost
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__ ? 'http://localhost:3000/api' : 'https://api.splitkaro.com/api');

export const TOKEN_KEY = 'splitkaro_auth_token';
