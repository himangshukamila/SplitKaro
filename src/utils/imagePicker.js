import { Platform, Alert } from 'react-native';

const ImagePicker = Platform.OS === 'web' ? null : require('react-native-image-crop-picker').default;

const IMAGE_MAX_MB = 5;
const IMAGE_MAX_BYTES = IMAGE_MAX_MB * 1024 * 1024;

// Shared options — crop UI, compressed output, customized button labels on Android.
// iOS uses TOCropViewController which doesn't support custom button text.
const CROP_OPTIONS = {
  mediaType: 'photo',
  cropping: true,
  compressImageQuality: 0.8,
  freeStyleCropEnabled: true,
  cropperChooseText: 'Submit',
  cropperCancelText: 'Cancel',
  cropperToolbarTitle: 'Edit Photo',
};

const toResult = (image) => ({
  uri: image.path,
  fileName: image.filename || `photo_${Date.now()}.jpg`,
});

const exceedsSizeLimit = (image) => {
  if (image.size && image.size > IMAGE_MAX_BYTES) {
    Alert.alert('Image Too Large', `Image must be under ${IMAGE_MAX_MB}MB.`);
    return true;
  }
  return false;
};

const handlePickerError = (err, permissionMessage) => {
  // User cancelled — silent no-op
  if (err?.code === 'E_PICKER_CANCELLED') return null;
  if (
    err?.code === 'E_NO_CAMERA_PERMISSION' ||
    err?.code === 'E_NO_LIBRARY_PERMISSION'
  ) {
    Alert.alert('Permission Needed', permissionMessage);
  }
  return null;
};

/**
 * Launch camera with crop UI.
 * Returns { uri, fileName } or null if cancelled/failed.
 */
export const pickFromCamera = async () => {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.capture = 'environment';
      input.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        if (file.size > IMAGE_MAX_BYTES) {
          alert(`Image must be under ${IMAGE_MAX_MB}MB.`);
          resolve(null);
          return;
        }
        const uri = URL.createObjectURL(file);
        resolve({ uri, fileName: file.name || `photo_${Date.now()}.jpg` });
      };
      input.click();
    });
  }

  try {
    const image = await ImagePicker.openCamera(CROP_OPTIONS);
    if (exceedsSizeLimit(image)) return null;
    return toResult(image);
  } catch (err) {
    return handlePickerError(
      err,
      'SplitKaro needs camera access. Please enable it in Settings.',
    );
  }
};

/**
 * Launch gallery picker with crop UI.
 * Returns { uri, fileName } or null if cancelled/failed.
 */
export const pickFromGallery = async () => {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        if (file.size > IMAGE_MAX_BYTES) {
          alert(`Image must be under ${IMAGE_MAX_MB}MB.`);
          resolve(null);
          return;
        }
        const uri = URL.createObjectURL(file);
        resolve({ uri, fileName: file.name || `photo_${Date.now()}.jpg` });
      };
      input.click();
    });
  }

  try {
    const image = await ImagePicker.openPicker(CROP_OPTIONS);
    if (exceedsSizeLimit(image)) return null;
    return toResult(image);
  } catch (err) {
    return handlePickerError(
      err,
      'SplitKaro needs access to your photos. Please enable it in Settings.',
    );
  }
};
