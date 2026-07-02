const Settlement = require('../models/Settlement');
const Group = require('../models/Group');
const { getNetBalance } = require('../utils/balanceCalculator');
const { sendNotification } = require('../utils/sendNotification');

/**
 * POST /api/group/:groupId/settlement
 * Body: { paidTo, amount, proofImage, note }
 * Creates a settlement with status pending_confirmation (section 7F)
 */
const createSettlement = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { paidTo, amount, proofImage, note } = req.body;

    // Validate group exists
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

    // Verify requester is a member
    if (!group.members.some((m) => m.toString() === req.userId.toString())) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_A_MEMBER',
          message: 'You are not a member of this group.',
        },
      });
    }

    // Validate paidTo is a member
    if (!paidTo || !group.members.some((m) => m.toString() === paidTo)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_RECIPIENT',
          message: 'Payment recipient must be a group member.',
        },
      });
    }

    // Cannot pay yourself
    if (paidTo === req.userId.toString()) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_SETTLEMENT',
          message: 'You cannot settle a payment to yourself.',
        },
      });
    }

    // Proof image is optional; no strictly enforced check.

    // Validate amount
    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_AMOUNT',
          message: 'Amount must be greater than ₹0.',
        },
      });
    }

    // Validate note: optional, max 200 chars
    if (note && note.length > 200) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_NOTE',
          message: 'Note must be under 200 characters.',
        },
      });
    }

    // Settlement amount must match exact net balance (section 14, 15)
    const netBalance = await getNetBalance(groupId, req.userId.toString(), paidTo);

    if (netBalance <= 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NO_DUES',
          message: 'You do not owe this person any amount.',
        },
      });
    }

    // Amount must match exact net balance — no overpay or underpay
    const roundedNet = Math.round(netBalance * 100) / 100;
    const roundedAmount = Math.round(amount * 100) / 100;

    if (roundedAmount !== roundedNet) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'AMOUNT_MISMATCH',
          message: `Settlement amount must equal exact net balance of ₹${roundedNet}.`,
        },
      });
    }

    // Check for existing pending settlement between same parties
    const existingPending = await Settlement.findOne({
      groupId,
      paidBy: req.userId,
      paidTo,
      status: 'pending_confirmation',
    });

    if (existingPending) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'SETTLEMENT_PENDING',
          message: 'A payment is already pending confirmation from this person.',
        },
      });
    }

    const settlement = await Settlement.create({
      groupId,
      paidBy: req.userId,
      paidTo,
      amount: roundedAmount,
      proofImage,
      note: note || '',
      status: 'pending_confirmation',
    });

    // Notify the receiver (section 8: payment_submitted)
    const payer = req.user;
    await sendNotification({
      recipientId: paidTo,
      type: 'payment_submitted',
      title: `${payer.name || 'Someone'} says they paid ₹${roundedAmount}`,
      body: 'Tap to confirm or dispute',
      actor: {
        _id: payer._id,
        name: payer.name,
        profilePhoto: payer.profilePhoto || '',
      },
      io: req.io,
      data: { groupId, settlementId: settlement._id },
    });

    // Broadcast real-time refresh to both parties (payer & receiver)
    if (req.io) {
      req.io.to(`user_${req.userId}`).emit('refetch_data', {
        type: 'settlement_created',
        groupId,
      });
      req.io.to(`user_${paidTo}`).emit('refetch_data', {
        type: 'settlement_created',
        groupId,
      });
    }

    res.status(201).json({
      success: true,
      data: { settlement },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/settlement/:settlementId/confirm
 * Receiver confirms payment (section 7G)
 */
const confirmSettlement = async (req, res, next) => {
  try {
    const settlement = await Settlement.findById(req.params.settlementId);

    if (!settlement) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SETTLEMENT_NOT_FOUND',
          message: 'Settlement not found.',
        },
      });
    }

    // Only the receiver (paidTo) can confirm (section 17)
    if (settlement.paidTo.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_AUTHORIZED',
          message: 'Only the payment receiver can confirm this settlement.',
        },
      });
    }

    // Must be in pending_confirmation status
    if (settlement.status !== 'pending_confirmation') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_STATUS',
          message: `Settlement is already ${settlement.status}.`,
        },
      });
    }

    settlement.status = 'confirmed';
    await settlement.save();

    // Notify the payer (section 8: payment_confirmed)
    const receiver = req.user;
    await sendNotification({
      recipientId: settlement.paidBy,
      type: 'payment_confirmed',
      title: `${receiver.name || 'Someone'} confirmed your payment`,
      body: `₹${settlement.amount} settled`,
      actor: {
        _id: receiver._id,
        name: receiver.name,
        profilePhoto: receiver.profilePhoto || '',
      },
      io: req.io,
      data: { groupId: settlement.groupId, settlementId: settlement._id },
    });

    // Broadcast real-time refresh to both parties (payer & receiver)
    if (req.io) {
      req.io.to(`user_${settlement.paidBy}`).emit('refetch_data', {
        type: 'settlement_confirmed',
        groupId: settlement.groupId,
      });
      req.io.to(`user_${req.userId}`).emit('refetch_data', {
        type: 'settlement_confirmed',
        groupId: settlement.groupId,
      });
    }

    res.json({
      success: true,
      data: { settlement },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/settlement/:settlementId/dispute
 * Receiver disputes payment (section 7G)
 */
const disputeSettlement = async (req, res, next) => {
  try {
    const settlement = await Settlement.findById(req.params.settlementId);

    if (!settlement) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SETTLEMENT_NOT_FOUND',
          message: 'Settlement not found.',
        },
      });
    }

    // Only the receiver (paidTo) can dispute (section 17)
    if (settlement.paidTo.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_AUTHORIZED',
          message: 'Only the payment receiver can dispute this settlement.',
        },
      });
    }

    // Must be in pending_confirmation status
    if (settlement.status !== 'pending_confirmation') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_STATUS',
          message: `Settlement is already ${settlement.status}.`,
        },
      });
    }

    settlement.status = 'disputed';
    await settlement.save();

    // Notify the payer (section 8: payment_disputed)
    const receiver = req.user;
    await sendNotification({
      recipientId: settlement.paidBy,
      type: 'payment_disputed',
      title: `${receiver.name || 'Someone'} disputed your payment`,
      body: 'Please recheck and try again',
      actor: {
        _id: receiver._id,
        name: receiver.name,
        profilePhoto: receiver.profilePhoto || '',
      },
      io: req.io,
      data: { groupId: settlement.groupId, settlementId: settlement._id },
    });

    // Broadcast real-time refresh to both parties (payer & receiver)
    if (req.io) {
      req.io.to(`user_${settlement.paidBy}`).emit('refetch_data', {
        type: 'settlement_disputed',
        groupId: settlement.groupId,
      });
      req.io.to(`user_${req.userId}`).emit('refetch_data', {
        type: 'settlement_disputed',
        groupId: settlement.groupId,
      });
    }

    res.json({
      success: true,
      data: { settlement },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { createSettlement, confirmSettlement, disputeSettlement };
