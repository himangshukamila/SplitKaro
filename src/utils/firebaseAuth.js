import { Platform } from 'react-native';
import {
  signInWithPhoneNumber as webSignInWithPhoneNumber,
  PhoneAuthProvider,
  signInWithCredential,
  RecaptchaVerifier,
} from 'firebase/auth';
import { firebaseAuth } from './firebaseConfig';

/**
 * Platform-aware Firebase Phone Auth.
 * - Web: uses Firebase JS SDK with reCAPTCHA
 * - Native: uses @react-native-firebase/auth
 */

let recaptchaVerifier = null;

/**
 * Set up invisible reCAPTCHA for web.
 * Must be called once before sending OTP on web.
 * @param {string} buttonId - The DOM element ID for the reCAPTCHA container
 */
export const setupRecaptcha = (buttonId = 'recaptcha-container') => {
  if (Platform.OS !== 'web') return;

  if (!recaptchaVerifier) {
    recaptchaVerifier = new RecaptchaVerifier(firebaseAuth, buttonId, {
      size: 'invisible',
      callback: () => {
        console.log('reCAPTCHA solved');
      },
    });
  }
  return recaptchaVerifier;
};

/**
 * Send OTP to phone number.
 * Returns verificationId (web) or confirmation object (native).
 */
export const sendOtp = async (phoneNumber) => {
  if (Platform.OS === 'web') {
    if (!recaptchaVerifier) {
      setupRecaptcha();
    }
    const confirmationResult = await webSignInWithPhoneNumber(
      firebaseAuth,
      phoneNumber,
      recaptchaVerifier,
    );
    return {
      verificationId: confirmationResult.verificationId,
      _confirmation: confirmationResult,
    };
  } else {
    // Native: use @react-native-firebase/auth
    const auth = require('@react-native-firebase/auth').default;
    // Skip native app verification in development so Firebase test numbers
    // don't bounce through the Safari reCAPTCHA flow on iOS.
    if (__DEV__) {
      auth().settings.appVerificationDisabledForTesting = true;
    }
    const confirmation = await auth().signInWithPhoneNumber(phoneNumber);
    return {
      verificationId: confirmation.verificationId,
      _confirmation: confirmation,
    };
  }
};

/**
 * Verify OTP and return Firebase user with ID token.
 */
export const verifyOtp = async (verificationId, otp) => {
  if (Platform.OS === 'web') {
    const credential = PhoneAuthProvider.credential(verificationId, otp);
    const userCredential = await signInWithCredential(firebaseAuth, credential);
    const idToken = await userCredential.user.getIdToken();
    return { idToken, user: userCredential.user };
  } else {
    const auth = require('@react-native-firebase/auth').default;
    const credential = auth.PhoneAuthProvider.credential(verificationId, otp);
    const userCredential = await auth().signInWithCredential(credential);
    const idToken = await userCredential.user.getIdToken();
    return { idToken, user: userCredential.user };
  }
};
