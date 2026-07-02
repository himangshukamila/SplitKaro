const User = require('../models/User');
const Settlement = require('../models/Settlement');
const Group = require('../models/Group');
const validator = require('validator');

/**
 * GET /api/user/me
 * Get current user's profile
 */
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('-fcmToken');

    res.json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/user/me
 * Update current user's profile (name, profilePhoto, upiId, paymentQR, fcmToken)
 */
const updateMe = async (req, res, next) => {
  try {
    const { name, profilePhoto, upiId, paymentQR, fcmToken } = req.body;
    const updates = {};

    // Validate name: 2-30 chars, no special chars except spaces
    if (name !== undefined) {
      if (typeof name !== 'string' || name.length < 2 || name.length > 30) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_NAME',
            message: 'Name must be 2-30 characters.',
          },
        });
      }
      if (!/^[a-zA-Z\s]+$/.test(name)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_NAME',
            message: 'Name can only contain letters and spaces.',
          },
        });
      }
      updates.name = name.trim();
    }

    // Validate UPI ID: must contain @, max 50 chars
    if (upiId !== undefined) {
      if (upiId !== null && upiId !== '') {
        if (typeof upiId !== 'string' || !upiId.includes('@') || upiId.length > 50) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_UPI',
              message: 'UPI ID must contain @ and be under 50 characters.',
            },
          });
        }
      }
      updates.upiId = upiId || null;
    }

    if (profilePhoto !== undefined) updates.profilePhoto = profilePhoto;
    if (paymentQR !== undefined) updates.paymentQR = paymentQR;
    if (fcmToken !== undefined) updates.fcmToken = fcmToken;

    const user = await User.findByIdAndUpdate(req.userId, updates, {
      new: true,
      runValidators: true,
    }).select('-fcmToken');

    res.json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/user/:userId
 * Get another user's public profile
 */
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).select(
      'name phone profilePhoto upiId paymentQR createdAt'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found.',
        },
      });
    }

    res.json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/user/fcm-token
 * Save or update the user's FCM push notification token
 */
const saveFcmToken = async (req, res, next) => {
  try {
    const { fcmToken } = req.body;

    if (!fcmToken || typeof fcmToken !== 'string') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'FCM token is required.',
        },
      });
    }

    await User.findByIdAndUpdate(req.userId, { fcmToken });

    // Temporary debug log for Firebase Console testing:
    // this prints the exact token the backend received and stored for the
    // current user, so you can confirm the mobile app reached the server.
    console.log(`[FCM] Saved token for user ${req.userId}: ${fcmToken}`);

    res.json({
      success: true,
      data: { message: 'FCM token saved successfully.' },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/user/activity
 * Get current user's payment activity (settlements sent & received)
 */
const getActivity = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 30;
    const skip = (page - 1) * limit;

    const settlements = await Settlement.find({
      $or: [{ paidBy: req.userId }, { paidTo: req.userId }],
    })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('paidBy', 'name profilePhoto')
      .populate('paidTo', 'name profilePhoto')
      .populate('groupId', 'name');

    const total = await Settlement.countDocuments({
      $or: [{ paidBy: req.userId }, { paidTo: req.userId }],
    });

    res.json({
      success: true,
      data: {
        activities: settlements.map((s) => ({
          _id: s._id,
          type: s.paidBy._id.toString() === req.userId.toString() ? 'sent' : 'received',
          amount: s.amount,
          status: s.status,
          note: s.note,
          proofImage: s.proofImage,
          paidBy: s.paidBy,
          paidTo: s.paidTo,
          group: s.groupId,
          createdAt: s.createdAt,
        })),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMe, updateMe, getUserById, saveFcmToken, getActivity };
