const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      unique: true,
      match: /^\+91\d{10}$/,
    },
    firebaseUid: {
      type: String,
      default: null,
      sparse: true,
    },
    name: {
      type: String,
      minlength: 2,
      maxlength: 30,
      default: null,
    },
    profilePhoto: {
      type: String,
      default: null,
    },
    upiId: {
      type: String,
      maxlength: 50,
      default: null,
    },
    paymentQR: {
      type: String,
      default: null,
    },
    groups: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group',
      },
    ],
    fcmToken: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('User', userSchema);
