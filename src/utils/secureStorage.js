import { Platform } from 'react-native';

// Web fallback: in-memory storage (for development testing only)
const memoryStore = new Map();

const isWeb = Platform.OS === 'web';

let SecureStore;
if (!isWeb) {
  SecureStore = require('expo-secure-store');
}

export async function getItem(key) {
  if (isWeb) {
    return memoryStore.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

export async function setItem(key, value) {
  if (isWeb) {
    memoryStore.set(key, value);
    return;
  }
  return SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key) {
  if (isWeb) {
    memoryStore.delete(key);
    return;
  }
  return SecureStore.deleteItemAsync(key);
}
