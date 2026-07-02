const express = require('express');
const auth = require('../middleware/auth');
const {
  createSettlement,
  confirmSettlement,
  disputeSettlement,
} = require('../controllers/settlementController');

const router = express.Router();

// All settlement routes require authentication
router.use(auth);

// POST /api/group/:groupId/settlement — note: mounted at /api/settlement but needs groupId
// The route is: POST /api/settlement/:groupId
// However, per CLAUDE.md section 9, the endpoint is POST /api/group/:groupId/settlement
// This is mounted via groupRoutes-style prefix in server.js
// We handle the create via a separate mount point

// PUT /api/settlement/:settlementId/confirm
router.put('/:settlementId/confirm', confirmSettlement);

// PUT /api/settlement/:settlementId/dispute
router.put('/:settlementId/dispute', disputeSettlement);

module.exports = router;
