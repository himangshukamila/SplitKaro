const express = require('express');
const auth = require('../middleware/auth');
const { getMe, updateMe, getUserById, saveFcmToken, getActivity } = require('../controllers/userController');

const router = express.Router();

// All user routes require authentication
router.use(auth);

// GET /api/user/me
router.get('/me', getMe);

// PUT /api/user/me
router.put('/me', updateMe);

// GET /api/user/activity
router.get('/activity', getActivity);

// POST /api/user/fcm-token
router.post('/fcm-token', saveFcmToken);

// GET /api/user/:userId
router.get('/:userId', getUserById);

module.exports = router;
