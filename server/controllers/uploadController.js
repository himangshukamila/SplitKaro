const { uploadToCloudinary } = require('../utils/cloudinaryConfig');

/**
 * POST /api/upload/image
 * Accepts multipart form-data with a single 'image' field.
 * Uploads to Cloudinary and returns the URL.
 *
 * Optional query param: ?folder=expenses|settlements|profiles
 */
const uploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'IMAGE_REQUIRED',
          message: 'No image file provided.',
        },
      });
    }

    const folderMap = {
      expenses: 'splitkaro/expenses',
      settlements: 'splitkaro/settlements',
      profiles: 'splitkaro/profiles',
    };
    const folderKey = req.query.folder || 'expenses';
    const folder = folderMap[folderKey] || 'splitkaro/misc';

    const imageUrl = await uploadToCloudinary(req.file.buffer, folder);

    res.json({
      success: true,
      data: { imageUrl },
    });
  } catch (err) {
    console.error('Cloudinary upload error:', err.message);
    return res.status(500).json({
      success: false,
      error: {
        code: 'IMAGE_UPLOAD_FAIL',
        message: 'Image upload failed. Please try again.',
      },
    });
  }
};

module.exports = { uploadImage };
