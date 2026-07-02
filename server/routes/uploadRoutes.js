const express = require('express');
const auth = require('../middleware/auth');
const { upload, handleUploadError } = require('../middleware/upload');
const { uploadImage } = require('../controllers/uploadController');

const router = express.Router();

// All upload routes require authentication
router.use(auth);

// POST /api/upload/image?folder=expenses|settlements|profiles
router.post('/image', upload.single('image'), handleUploadError, uploadImage);

module.exports = router;
