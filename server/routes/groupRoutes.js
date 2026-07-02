const express = require('express');
const auth = require('../middleware/auth');
const {
  createGroup,
  joinGroup,
  renameGroup,
  getGroup,
  removeMember,
  getBalances,
  deleteGroup,
} = require('../controllers/groupController');
const { createSettlement } = require('../controllers/settlementController');

const router = express.Router();

// All group routes require authentication
router.use(auth);

// POST /api/group/create
router.post('/create', createGroup);

// POST /api/group/join
router.post('/join', joinGroup);

// PUT /api/group/:groupId
router.put('/:groupId', renameGroup);

// GET /api/group/:groupId
router.get('/:groupId', getGroup);

// GET /api/group/:groupId/balances
router.get('/:groupId/balances', getBalances);

// DELETE /api/group/:groupId/member/:userId
router.delete('/:groupId/member/:userId', removeMember);

// DELETE /api/group/:groupId
router.delete('/:groupId', deleteGroup);

// POST /api/group/:groupId/settlement — receiver creates a pending settlement (section 9)
router.post('/:groupId/settlement', createSettlement);

module.exports = router;
