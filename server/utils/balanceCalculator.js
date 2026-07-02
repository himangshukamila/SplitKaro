const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');

/**
 * Computes the net balance between two users within a group.
 * Following CLAUDE.md section 7D EXACTLY:
 *
 * totalAowesB = sum of (perPersonShare) from all expenses where B paid AND A was in splitBetween
 *               MINUS
 *               sum of (amount) from all confirmed settlements where A paid B
 *
 * totalBowesA = (same logic reversed)
 *
 * netBalance = totalAowesB - totalBowesA
 *
 * If netBalance > 0 → A owes B that amount
 * If netBalance < 0 → B owes A (absolute value)
 * If netBalance == 0 → settled
 *
 * @param {string} groupId
 * @param {string} userAId
 * @param {string} userBId
 * @returns {number} Net balance (positive = A owes B, negative = B owes A)
 */
const getNetBalance = async (groupId, userAId, userBId) => {
  const userAStr = userAId.toString();
  const userBStr = userBId.toString();

  // Get all expenses in this group
  const expenses = await Expense.find({ groupId });

  // Only confirmed settlements reduce dues.
  // Pending confirmations must NOT change the balance until the receiver confirms.
  const settlements = await Settlement.find({
    groupId,
    status: 'confirmed',
    $or: [
      { paidBy: userAId, paidTo: userBId },
      { paidBy: userBId, paidTo: userAId },
    ],
  });

  // totalAowesB: expenses where B paid and A is in splitBetween
  let totalAowesB_expenses = 0;
  for (const exp of expenses) {
    if (
      exp.paidBy.toString() === userBStr &&
      exp.splitBetween.some((id) => id.toString() === userAStr)
    ) {
      totalAowesB_expenses += exp.perPersonShare;
    }
  }

  // Subtract confirmed settlements where A paid B
  let totalAowesB_settled = 0;
  for (const s of settlements) {
    if (s.paidBy.toString() === userAStr && s.paidTo.toString() === userBStr) {
      totalAowesB_settled += s.amount;
    }
  }

  const totalAowesB = totalAowesB_expenses - totalAowesB_settled;

  // totalBowesA: expenses where A paid and B is in splitBetween
  let totalBowesA_expenses = 0;
  for (const exp of expenses) {
    if (
      exp.paidBy.toString() === userAStr &&
      exp.splitBetween.some((id) => id.toString() === userBStr)
    ) {
      totalBowesA_expenses += exp.perPersonShare;
    }
  }

  // Subtract confirmed settlements where B paid A
  let totalBowesA_settled = 0;
  for (const s of settlements) {
    if (s.paidBy.toString() === userBStr && s.paidTo.toString() === userAStr) {
      totalBowesA_settled += s.amount;
    }
  }

  const totalBowesA = totalBowesA_expenses - totalBowesA_settled;

  // Net balance: positive = A owes B, negative = B owes A
  const netBalance = Math.round((totalAowesB - totalBowesA) * 100) / 100;

  return netBalance;
};

/**
 * Get all net balances for a user within a group against every other member.
 *
 * @param {string} groupId
 * @param {string} userId - The current user
 * @param {string[]} memberIds - All member IDs in the group
 * @returns {Array<{ userId: string, name: string, amount: number, direction: string }>}
 */
const getAllBalances = async (groupId, userId, memberIds) => {
  const balances = [];

  for (const memberId of memberIds) {
    if (memberId.toString() === userId.toString()) continue;

    const netBalance = await getNetBalance(groupId, userId, memberId);

    if (netBalance !== 0) {
      balances.push({
        userId: memberId,
        amount: Math.abs(netBalance),
        direction: netBalance > 0 ? 'you_owe' : 'they_owe',
      });
    } else {
      balances.push({
        userId: memberId,
        amount: 0,
        direction: 'settled',
      });
    }
  }

  return balances;
};

/**
 * Check if a user has any pending dues (owes or is owed) in a group.
 * Used for member removal validation (section 7H).
 */
const hasPendingDues = async (groupId, userId, memberIds) => {
  for (const memberId of memberIds) {
    if (memberId.toString() === userId.toString()) continue;
    const netBalance = await getNetBalance(groupId, userId, memberId);
    if (netBalance !== 0) return true;
  }
  return false;
};

module.exports = { getNetBalance, getAllBalances, hasPendingDues };
