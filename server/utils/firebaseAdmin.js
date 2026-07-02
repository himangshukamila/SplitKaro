const path = require('path');
const admin = require('firebase-admin');

if (!admin.apps.length) {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (serviceAccountPath) {
    const absolutePath = path.resolve(__dirname, '..', serviceAccountPath);
    const serviceAccount = require(absolutePath);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log('[Firebase] Admin SDK initialized');
  } else {
    console.warn('[Firebase] FIREBASE_SERVICE_ACCOUNT_PATH not set — Firebase features disabled');
    admin.initializeApp();
  }
}

module.exports = admin;
