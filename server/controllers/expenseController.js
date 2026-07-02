const Expense = require('../models/Expense');
const Group = require('../models/Group');
const { sendNotificationToMany } = require('../utils/sendNotification');

/**
 * POST /api/group/:groupId/expense
 * Body: { amount, description, proofImage, splitBetween[] }
 */
const createExpense = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { amount, description, proofImage, splitBetween } = req.body;

    // Validate group exists and user is a member
    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'Group not found.',
        },
      });
    }

    if (!group.members.some((m) => m.toString() === req.userId.toString())) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_A_MEMBER',
          message: 'You are not a member of this group.',
        },
      });
    }

    // Group must have at least 2 members to submit expense (section 15)
    if (group.members.length < 2) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_MEMBERS',
          message: 'Add at least one more member to start adding expenses.',
        },
      });
    }

    // Validate amount: must be > 0, max 2 decimal places, max 99,99,999
    if (!amount || typeof amount !== 'number' || amount <= 0 || amount > 9999999) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_AMOUNT',
          message: 'Amount must be greater than ₹0 and less than ₹99,99,999.',
        },
      });
    }

    // Check max 2 decimal places
    const decimalParts = amount.toString().split('.');
    if (decimalParts[1] && decimalParts[1].length > 2) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_AMOUNT',
          message: 'Amount can have at most 2 decimal places.',
        },
      });
    }

    // Validate description: 1-100 chars
    if (!description || typeof description !== 'string' || description.trim().length < 1 || description.trim().length > 100) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_DESCRIPTION',
          message: 'Description must be 1-100 characters.',
        },
      });
    }

    // Validate proof image (section 10, rule 4)
    if (!proofImage || typeof proofImage !== 'string') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'IMAGE_REQUIRED',
          message: 'Proof image is required for expense submission.',
        },
      });
    }

    // Validate splitBetween: at least 2 members, all must be group members
    if (!splitBetween || !Array.isArray(splitBetween) || splitBetween.length < 2) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_SPLIT',
          message: 'Split must include at least 2 members.',
        },
      });
    }

    // Payer must be in splitBetween
    if (!splitBetween.includes(req.userId.toString())) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_SPLIT',
          message: 'Split must include the payer.',
        },
      });
    }

    // All splitBetween members must be in the group
    const memberStrIds = group.members.map((m) => m.toString());
    for (const memberId of splitBetween) {
      if (!memberStrIds.includes(memberId)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_SPLIT',
            message: 'All split members must be part of the group.',
          },
        });
      }
    }

    // Calculate per person share (section 15: rounding)
    // Round to 2 decimal places. Payer absorbs rounding difference.
    const perPersonShare = Math.round((amount / splitBetween.length) * 100) / 100;

    const expense = await Expense.create({
      groupId,
      paidBy: req.userId,
      amount,
      description: description.trim(),
      proofImage,
      splitBetween,
      perPersonShare,
    });

    const populatedExpense = await Expense.findById(expense._id)
      .populate('paidBy', 'name profilePhoto');

    if (!populatedExpense) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'EXPENSE_NOT_FOUND',
          message: 'Expense was created but could not be loaded.',
        },
      });
    }

    // Send notifications to all split members except the payer (section 7C, 8)
    const payer = req.user;
    const recipientIds = splitBetween.filter(
      (id) => id !== req.userId.toString()
    );

    await sendNotificationToMany({
      recipientIds,
      type: 'expense_added',
      title: `${payer.name || 'Someone'} added ₹${amount} for ${description.trim()}`,
      body: `Your share: ₹${perPersonShare}`,
      actor: {
        _id: payer._id,
        name: payer.name,
        profilePhoto: payer.profilePhoto || '',
      },
      io: req.io,
      data: { groupId, expenseId: expense._id },
    });

    // Broadcast the new expense to all other group members in real time.
    if (req.io) {
      memberStrIds
        .filter((memberId) => memberId !== req.userId.toString())
        .forEach((memberId) => {
          req.io.to(`user_${memberId}`).emit('expense_created', {
            type: 'expense_created',
            groupId,
            expense: populatedExpense,
          });
        });
    }

    res.status(201).json({
      success: true,
      data: { expense: populatedExpense },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/group/:groupId/expenses
 * List all expenses in group
 */
const getExpenses = async (req, res, next) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'Group not found.',
        },
      });
    }

    // Verify membership
    if (!group.members.some((m) => m.toString() === req.userId.toString())) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_A_MEMBER',
          message: 'You are not a member of this group.',
        },
      });
    }

    const expenses = await Expense.find({ groupId })
      .populate('paidBy', 'name profilePhoto')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: { expenses },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/group/:groupId/expense/:expenseId
 * Get single expense detail
 */
const getExpenseById = async (req, res, next) => {
  try {
    const { groupId, expenseId } = req.params;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'Group not found.',
        },
      });
    }

    // Verify membership
    if (!group.members.some((m) => m.toString() === req.userId.toString())) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_A_MEMBER',
          message: 'You are not a member of this group.',
        },
      });
    }

    const expense = await Expense.findOne({ _id: expenseId, groupId })
      .populate('paidBy', 'name profilePhoto')
      .populate('splitBetween', 'name profilePhoto');

    if (!expense) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'EXPENSE_NOT_FOUND',
          message: 'Expense not found.',
        },
      });
    }

    res.json({
      success: true,
      data: { expense },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { createExpense, getExpenses, getExpenseById };
