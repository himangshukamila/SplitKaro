const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: [
        'expense_added',
        'payment_submitted',
        'payment_confirmed',
        'payment_disputed',
        'member_joined',
        'member_removed',
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      default: '',
    },
    actor: {
      _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      name: { type: String, default: '' },
      profilePhoto: { type: String, default: '' },
    },
    data: {
      groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
      expenseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense' },
      settlementId: { type: mongoose.Schema.Types.ObjectId, ref: 'Settlement' },
    },
    read: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient user notification queries
notificationSchema.index({ recipientId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
