const mongoose = require('mongoose');

const settlementSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    paidTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    proofImage: {
      type: String,
      required: true,
    },
    note: {
      type: String,
      maxlength: 200,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending_confirmation', 'confirmed', 'disputed'],
      default: 'pending_confirmation',
    },
  },
  {
    timestamps: true,
  }
);

// Index for balance calculation queries
settlementSchema.index({ groupId: 1, status: 1 });
settlementSchema.index({ paidBy: 1, paidTo: 1 });

module.exports = mongoose.model('Settlement', settlementSchema);
