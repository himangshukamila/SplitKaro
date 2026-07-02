const express = require('express');
const auth = require('../middleware/auth');
const {
  createExpense,
  getExpenses,
  getExpenseById,
} = require('../controllers/expenseController');
const { createSettlement } = require('../controllers/settlementController');

const router = express.Router();

// All expense routes require authentication
router.use(auth);

// POST /api/group/:groupId/expense
router.post('/:groupId/expense', createExpense);

// GET /api/group/:groupId/expenses
router.get('/:groupId/expenses', getExpenses);

// GET /api/group/:groupId/expense/:expenseId
router.get('/:groupId/expense/:expenseId', getExpenseById);

// POST /api/group/:groupId/settlement (section 9)
router.post('/:groupId/settlement', createSettlement);

module.exports = router;
