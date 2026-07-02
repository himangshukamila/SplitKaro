const Group = require('../models/Group');

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CODE_LENGTH = 6;

const generateCode = async () => {
  let code;
  let exists = true;

  // Keep generating until we get a unique code
  while (exists) {
    code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
    }
    exists = await Group.findOne({ code });
  }

  return code;
};

module.exports = generateCode;
