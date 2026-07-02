/**
 * Delete all Settlement docs with status 'pending_confirmation'.
 *
 * Usage:
 *   node server/scripts/clearStalePendingSettlements.js
 *   node server/scripts/clearStalePendingSettlements.js <groupId>   # scope to one group
 */
const mongoose = require('mongoose');
require('dotenv').config();

const Settlement = require('../models/Settlement');

const run = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGODB_URI not set in env.');
    process.exit(1);
  }

  await mongoose.connect(uri);

  const filter = { status: 'pending_confirmation' };
  const groupId = process.argv[2];
  if (groupId) filter.groupId = new mongoose.Types.ObjectId(groupId);

  const countBefore = await Settlement.countDocuments(filter);
  console.log(`Found ${countBefore} pending_confirmation settlements${groupId ? ` in group ${groupId}` : ''}.`);

  const result = await Settlement.deleteMany(filter);
  console.log(`Deleted ${result.deletedCount} settlement(s).`);

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
