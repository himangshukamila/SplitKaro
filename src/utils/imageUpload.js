import { Platform } from 'react-native';

import { API_BASE_URL, TOKEN_KEY } from '../constants/config';
import { getItem } from './secureStorage';

/**
 * Upload an image to the backend (which stores it on Cloudinary).
 *
 * @param {string} imageUri - Local file URI from image picker
 * @param {'expenses'|'settlements'|'profiles'} folder - Target folder
 * @returns {Promise<string>} The Cloudinary URL of the uploaded image
 * @throws {Error} With code IMAGE_UPLOAD_FAIL on failure
 */
export async function uploadImage(imageUri, folder = 'expenses') {
  const token = await getItem(TOKEN_KEY);

  // Build multipart form data
  const formData = new FormData();

  // Determine file extension and MIME type from URI
  const uriParts = imageUri.split('.');
  const ext = uriParts[uriParts.length - 1]?.toLowerCase() || 'jpg';
  const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';

  formData.append('image', {
    uri: Platform.OS === 'android' ? imageUri : imageUri.replace('file://', ''),
    name: `upload.${ext}`,
    type: mimeType,
  });

  const response = await fetch(
    `${API_BASE_URL}/upload/image?folder=${folder}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        // Do NOT set Content-Type — fetch sets it automatically with boundary for FormData
      },
      body: formData,
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    const err = new Error(result.error?.message || 'Image upload failed. Please try again.');
    err.code = result.error?.code || 'IMAGE_UPLOAD_FAIL';
    throw err;
  }

  return result.data.imageUrl;
}
