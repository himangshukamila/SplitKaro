const Group = require('../models/Group');
const User = require('../models/User');
const generateCode = require('../utils/generateCode');
const { sendNotificationToMany, sendNotification } = require('../utils/sendNotification');
const { getAllBalances, hasPendingDues } = require('../utils/balanceCalculator');

/**
 * POST /api/group/create
 * Body: { name }
 */
const createGroup = async (req, res, next) => {
  try {
    const { name } = req.body;

    // Validate group name: 2-40 chars
    if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 40) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_GROUP_NAME',
          message: 'Group name must be 2-40 characters.',
        },
      });
    }

    // Generate unique 6-char code (section 7A)
    const code = await generateCode();

    const group = await Group.create({
      name: name.trim(),
      code,
      admin: req.userId,
      members: [req.userId],
    });

    // Add group to user's groups list
    await User.findByIdAndUpdate(req.userId, {
      $addToSet: { groups: group._id },
    });

    res.status(201).json({
      success: true,
      data: { group },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/group/join
 * Body: { code }
 */
const joinGroup = async (req, res, next) => {
  try {
    const { code } = req.body;

    // Validate code: exactly 6 chars, alphanumeric
    if (!code || !/^[A-Z0-9]{6}$/.test(code.toUpperCase())) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_CODE',
          message: 'Group code must be exactly 6 alphanumeric characters.',
        },
      });
    }

    const group = await Group.findOne({ code: code.toUpperCase() });
    if (!group) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'No group found with this code. Double check and try again.',
        },
      });
    }

    // Check if already a member (section 15)
    if (group.members.some((m) => m.toString() === req.userId.toString())) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'ALREADY_IN_GROUP',
          message: "You're already a member of this group.",
        },
      });
    }

    // Add user to group
    group.members.push(req.userId);
    await group.save();

    // Add group to user's groups list
    await User.findByIdAndUpdate(req.userId, {
      $addToSet: { groups: group._id },
    });

    // Notify all existing members (section 8: member_joined)
    const joiner = req.user;
    const existingMembers = group.members.filter(
      (m) => m.toString() !== req.userId.toString()
    );

    await sendNotificationToMany({
      recipientIds: existingMembers,
      type: 'member_joined',
      title: `${joiner.name || 'Someone'} joined ${group.name}`,
      body: '',
      actor: {
        _id: joiner._id,
        name: joiner.name,
        profilePhoto: joiner.profilePhoto || '',
      },
      io: req.io,
      data: { groupId: group._id },
    });

    // Populate members before returning so the client gets full user objects
    const populatedGroup = await Group.findById(group._id).populate(
      'members',
      'name phone profilePhoto upiId paymentQR'
    );

    res.json({
      success: true,
      data: { group: populatedGroup },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/group/:groupId
 * Admin renames the group
 */
const renameGroup = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { name } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 40) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_GROUP_NAME',
          message: 'Group name must be 2-40 characters.',
        },
      });
    }

    const group = await Group.findById(groupId).populate(
      'members',
      'name phone profilePhoto upiId paymentQR'
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'Group not found.',
        },
      });
    }

    if (!group.members.some((member) => member._id.toString() === req.userId.toString())) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_A_MEMBER',
          message: 'You are not a member of this group.',
        },
      });
    }

    if (group.admin.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_ADMIN',
          message: 'Only the group admin can rename the group.',
        },
      });
    }

    group.name = name.trim();
    await group.save();

    res.json({
      success: true,
      data: { group },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/group/:groupId
 * Get group details + members
 */
const getGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.groupId).populate(
      'members',
      'name phone profilePhoto upiId paymentQR'
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'Group not found.',
        },
      });
    }

    // Verify membership (section 17)
    if (!group.members.some((m) => m._id.toString() === req.userId.toString())) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_A_MEMBER',
          message: 'You are not a member of this group.',
        },
      });
    }

    res.json({
      success: true,
      data: { group },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/group/:groupId/member/:userId
 * Admin removes a member (section 7H)
 */
const removeMember = async (req, res, next) => {
  try {
    const { groupId, userId: targetUserId } = req.params;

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

    // Verify requester is admin (section 17)
    if (group.admin.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_ADMIN',
          message: 'Only the group admin can remove members.',
        },
      });
    }

    // Admin cannot remove themselves (section 15)
    if (targetUserId === req.userId.toString()) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CANNOT_REMOVE_ADMIN',
          message: 'Admin cannot be removed from the group.',
        },
      });
    }

    // Verify target is a member
    if (!group.members.some((m) => m.toString() === targetUserId)) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'MEMBER_NOT_FOUND',
          message: 'This user is not a member of the group.',
        },
      });
    }

    // Check for pending dues (section 7H)
    const memberIds = group.members.map((m) => m.toString());
    const hasDues = await hasPendingDues(groupId, targetUserId, memberIds);

    if (hasDues) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MEMBER_HAS_DUES',
          message: 'Cannot remove. This member has pending dues.',
        },
      });
    }

    // Remove member from group
    group.members = group.members.filter((m) => m.toString() !== targetUserId);
    await group.save();

    // Remove group from user's groups list
    await User.findByIdAndUpdate(targetUserId, {
      $pull: { groups: group._id },
    });

    // Notify the removed member (section 8: member_removed)
    await sendNotification({
      recipientId: targetUserId,
      type: 'member_removed',
      title: `You were removed from ${group.name}`,
      body: '',
      io: req.io,
      data: { groupId: group._id },
    });

    res.json({
      success: true,
      data: { message: 'Member removed successfully.' },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/group/:groupId/balances
 * Get net balances for current user with all members
 */
const getBalances = async (req, res, next) => {
  try {
    const { groupId } = req.params;

    const group = await Group.findById(groupId).populate(
      'members',
      'name profilePhoto'
    );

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
    if (!group.members.some((m) => m._id.toString() === req.userId.toString())) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_A_MEMBER',
          message: 'You are not a member of this group.',
        },
      });
    }

    const memberIds = group.members.map((m) => m._id.toString());
    const balances = await getAllBalances(groupId, req.userId.toString(), memberIds);

    // Attach member names to balances
    const balancesWithNames = balances.map((b) => {
      const member = group.members.find((m) => m._id.toString() === b.userId.toString());
      return {
        ...b,
        name: member?.name || 'Unknown',
        profilePhoto: member?.profilePhoto || null,
      };
    });

    res.json({
      success: true,
      data: { balances: balancesWithNames },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/group/:groupId
 * Admin deletes the group
 */
const deleteGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.groupId);

    if (!group) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'GROUP_NOT_FOUND',
          message: 'Group not found.',
        },
      });
    }

    // Verify requester is admin
    if (group.admin.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NOT_ADMIN',
          message: 'Only the group admin can delete the group.',
        },
      });
    }

    // Remove group from all members' groups lists
    await User.updateMany(
      { _id: { $in: group.members } },
      { $pull: { groups: group._id } }
    );

    await Group.findByIdAndDelete(group._id);

    res.json({
      success: true,
      data: { message: 'Group deleted successfully.' },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createGroup,
  joinGroup,
  renameGroup,
  getGroup,
  removeMember,
  getBalances,
  deleteGroup,
};
