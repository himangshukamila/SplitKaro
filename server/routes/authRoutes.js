const express = require('express');
const { verifyFirebaseToken } = require('../controllers/authController');

const router = express.Router();

// POST /api/auth/firebase-verify — verify Firebase ID token and issue JWT
router.post('/firebase-verify', verifyFirebaseToken);

module.exports = router;
