const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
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
    amount: {
      type: Number,
      required: true,
      min: 0.01,
      max: 9999999,
    },
    description: {
      type: String,
      required: true,
      minlength: 1,
      maxlength: 100,
    },
    proofImage: {
      type: String,
      required: true,
    },
    splitBetween: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    perPersonShare: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient group-level queries
expenseSchema.index({ groupId: 1, createdAt: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
