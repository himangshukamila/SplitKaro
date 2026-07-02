const jwt = require('jsonwebtoken');
const admin = require('../utils/firebaseAdmin');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'splitkaro_dev_secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '30d';

/**
 * POST /api/auth/firebase-verify
 * Body: { idToken }
 *
 * Client sends the Firebase ID token after successful phone auth.
 * Backend verifies with Firebase Admin SDK, creates/finds user, issues JWT.
 */
const verifyFirebaseToken = async (req, res, next) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_TOKEN',
          message: 'Firebase ID token is required.',
        },
      });
    }

    // Verify the Firebase ID token
    let decodedToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(idToken);
    } catch (err) {
      console.error('[Auth] Firebase token verification failed:', err.message);
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Firebase authentication failed. Please try again.',
        },
      });
    }

    const phone = decodedToken.phone_number;
    if (!phone) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NO_PHONE',
          message: 'No phone number associated with this Firebase account.',
        },
      });
    }

    console.log('[Auth] Firebase verified phone:', phone, 'uid:', decodedToken.uid);

    // Find or create user
    let user = await User.findOne({ phone });
    const isNewUser = !user;

    if (isNewUser) {
      user = await User.create({ phone, firebaseUid: decodedToken.uid });
      console.log('[Auth] New user created:', user._id);
    } else if (!user.firebaseUid) {
      // Link Firebase UID to existing user
      user.firebaseUid = decodedToken.uid;
      await user.save();
    }

    // Generate JWT for subsequent API calls
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });

    res.json({
      success: true,
      data: {
        token,
        isNewUser,
        user: {
          _id: user._id,
          phone: user.phone,
          name: user.name,
          profilePhoto: user.profilePhoto,
          upiId: user.upiId,
          paymentQR: user.paymentQR,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { verifyFirebaseToken };
