import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useAuthStore from '../../store/authStore';
import { sendOtp, verifyOtp } from '../../utils/firebaseAuth';
import useTheme from '../../hooks/useTheme';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

const OTP_LENGTH = 6;
const TIMER_SECONDS = 30;
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BOX_GAP = 6;
const HORIZONTAL_PADDING = 24;
const AVAILABLE_WIDTH = SCREEN_WIDTH - HORIZONTAL_PADDING * 2;
const BOX_SIZE = Math.floor((AVAILABLE_WIDTH - BOX_GAP * (OTP_LENGTH - 1)) / OTP_LENGTH);

const formatPhoneDisplay = (phone) => {
  if (!phone) return '+91 XXXXX XXXXX';
  const cleaned = phone.replace(/\D/g, '');
  const national = cleaned.startsWith('91') ? cleaned.slice(2) : cleaned;
  if (national.length <= 5) return `+91 ${national}`;
  return `+91 ${national.slice(0, 5)} ${national.slice(5)}`;
};

const OtpVerificationScreen = ({ navigation, route }) => {
  const phone = route?.params?.phone || '';
  const verificationId = route?.params?.verificationId || '';

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [otp, setOtp] = useState('');
  const [timer, setTimer] = useState(TIMER_SECONDS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [currentVerificationId, setCurrentVerificationId] = useState(verificationId);
  const hiddenInputRef = useRef(null);
  const timerRef = useRef(null);

  const verifyFirebaseToken = useAuthStore((s) => s.verifyFirebaseToken);

  // Timer countdown
  const startTimer = useCallback(() => {
    setTimer(TIMER_SECONDS);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    startTimer();
    return () => clearInterval(timerRef.current);
  }, [startTimer]);

  const canResend = timer === 0;
  const isOtpComplete = otp.length === OTP_LENGTH;

  const timerDisplay = `00:${String(timer).padStart(2, '0')}`;

  const handleOtpChange = (text) => {
    const cleaned = text.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setOtp(cleaned);
    if (error) setError('');
  };

  const handleResend = async () => {
    if (!canResend) return;
    setOtp('');
    setError('');
    startTimer();
    try {
      console.log('Firebase: Resending OTP to', phone);
      const result = await sendOtp(phone);
      setCurrentVerificationId(result.verificationId);
      console.log('Firebase: OTP resent');
    } catch (err) {
      console.log('Firebase resend error:', err.code, err.message);
      setError('Could not resend OTP. Check your connection.');
    }
  };

  const handleVerify = async () => {
    if (!isOtpComplete || isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      // Verify OTP with Firebase (platform-aware)
      const { idToken, user } = await verifyOtp(currentVerificationId, otp);
      console.log('Firebase: Phone verified, uid:', user.uid);
      console.log('Firebase: Got ID token');

      // Send to backend for JWT
      const { isNewUser } = await verifyFirebaseToken({ idToken });
      console.log('Backend: verified, isNewUser:', isNewUser);

      if (isNewUser) {
        navigation.navigate('ProfileSetup');
      }
      // Otherwise RootNavigator auto-navigates to MainApp
    } catch (err) {
      console.log('Verify error:', err.code || err.message, err);
      if (err.code === 'auth/invalid-verification-code') {
        setError('Invalid OTP. Please check and try again.');
      } else if (err.code === 'auth/session-expired' || err.code === 'auth/code-expired') {
        setError('OTP expired. Tap Resend to get a new one.');
      } else {
        setError('Verification failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditPhone = () => {
    navigation.goBack();
  };

  const focusInput = () => {
    hiddenInputRef.current?.focus();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      {/* Header bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          onPress={handleEditPhone}
          style={styles.backButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MaterialIcons
            name="arrow-back"
            size={24}
            color={colors.PRIMARY_CONTAINER}
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>SplitKaro</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Background texture */}
          <View style={styles.bgTexture}>
            <View style={styles.bloomTopLeft} />
            <View style={styles.bloomBottomRight} />
          </View>

          {/* Heading */}
          <View style={styles.headingSection}>
            <Text style={styles.heading}>Verify your number</Text>
            <View style={styles.phoneRow}>
              <Text style={styles.phoneSubtitle}>
                OTP sent to {formatPhoneDisplay(phone)}
              </Text>
              <TouchableOpacity
                onPress={handleEditPhone}
                style={styles.editButton}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons
                  name="edit"
                  size={18}
                  color={colors.PRIMARY_CONTAINER}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* OTP Boxes */}
          <View style={styles.otpSection}>
            <TouchableOpacity
              activeOpacity={1}
              onPress={focusInput}
              style={styles.otpRow}
            >
              {Array.from({ length: OTP_LENGTH }).map((_, index) => {
                const digit = otp[index] || "";
                const isFilled = digit !== "";
                const isCurrent =
                  index === otp.length && otp.length < OTP_LENGTH;
                const hasError = error && isOtpComplete;

                return (
                  <View
                    key={index}
                    style={[
                      styles.otpBox,
                      isCurrent && styles.otpBoxFocused,
                      hasError && styles.otpBoxError,
                    ]}
                  >
                    {isFilled ? (
                      <Text style={styles.otpDigit}>{digit}</Text>
                    ) : (
                      <Text style={styles.otpPlaceholder}>{"\u00B7"}</Text>
                    )}
                  </View>
                );
              })}
            </TouchableOpacity>

            {/* Hidden input that captures keyboard */}
            <TextInput
              ref={hiddenInputRef}
              style={styles.hiddenInput}
              value={otp}
              onChangeText={handleOtpChange}
              keyboardType="number-pad"
              maxLength={OTP_LENGTH}
              autoFocus
              caretHidden
            />

            {/* Error message */}
            {error !== "" && <Text style={styles.errorText}>{error}</Text>}
          </View>

          {/* Timer & Resend */}
          <View style={styles.timerSection}>
            <View style={styles.timerPill}>
              <MaterialIcons
                name="schedule"
                size={18}
                color={colors.TEXT_SECONDARY}
              />
              <Text style={styles.timerText}>{timerDisplay}</Text>
            </View>
            <View style={styles.resendRow}>
              <Text style={styles.resendLabel}>Didn&apos;t receive the code?</Text>
              <TouchableOpacity
                onPress={handleResend}
                disabled={!canResend}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text
                  style={[
                    styles.resendLink,
                    !canResend && styles.resendLinkDisabled,
                  ]}
                >
                  Resend OTP
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Verify button */}
          <View style={styles.ctaSection}>
            <TouchableOpacity
              style={[
                styles.verifyButton,
                !isOtpComplete && styles.verifyButtonDisabled,
              ]}
              onPress={handleVerify}
              disabled={!isOtpComplete || isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator
                  color={colors.TEXT_ON_PRIMARY}
                  size="small"
                />
              ) : (
                <View style={styles.verifyButtonContent}>
                  <Text style={styles.verifyButtonText}>Verify & Continue</Text>
                  <MaterialIcons
                    name="chevron-right"
                    size={22}
                    color={colors.TEXT_ON_PRIMARY}
                  />
                </View>
              )}
            </TouchableOpacity>
          </View>

          
          {/* Security card */}
          <AnimatedCardFrame style={styles.securityCard} glowVariant="cool">
            <View style={styles.securityIconContainer}>
              <MaterialIcons
                name="shield"
                size={22}
                color={colors.PRIMARY_CONTAINER}
              />
            </View>
            <View style={styles.securityTextBlock}>
              <Text style={styles.securityTitle}>Secure Verification</Text>
              <Text style={styles.securityBody}>
                Your security is our priority. Never share your OTP with anyone,
                including SplitKaro employees.
              </Text>
            </View>
            {/* Decorative blur */}
            <View style={styles.securityBloom} />
          </AnimatedCardFrame>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const makeStyles = (C) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: C.BACKGROUND,
    },
    flex: {
      flex: 1,
    },

    // Header bar
    headerBar: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 24,
      height: 56,
      backgroundColor: C.SURFACE,
      borderBottomWidth: 0,
    },
    backButton: {
      marginRight: 16,
    },
    headerTitle: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 20,
      color: C.PRIMARY_CONTAINER,
      letterSpacing: -0.3,
    },

    // Scroll
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: HORIZONTAL_PADDING,
      paddingTop: 32,
      paddingBottom: 32,
    },

    // Background texture
    bgTexture: {
      ...StyleSheet.absoluteFillObject,
      overflow: "hidden",
      zIndex: -1,
    },
    bloomTopLeft: {
      position: "absolute",
      top: "10%",
      left: "-10%",
      width: "40%",
      aspectRatio: 1,
      borderRadius: 9999,
      backgroundColor: "rgba(224, 221, 255, 0.5)",
    },
    bloomBottomRight: {
      position: "absolute",
      bottom: "20%",
      right: "-5%",
      width: "30%",
      aspectRatio: 1,
      borderRadius: 9999,
      backgroundColor: "rgba(195, 192, 255, 0.3)",
    },

    // Heading
    headingSection: {
      marginBottom: 40,
    },
    heading: {
      ...TYPOGRAPHY.HEADLINE_MD,
      fontWeight: "800",
      color: C.TEXT_PRIMARY,
      marginBottom: 12,
    },
    phoneRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    phoneSubtitle: {
      ...TYPOGRAPHY.BODY_MD,
      color: C.TEXT_SECONDARY,
    },
    editButton: {
      padding: 4,
      borderRadius: 9999,
    },

    // OTP boxes
    otpSection: {
      marginBottom: 32,
    },
    otpRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: BOX_GAP,
    },
    otpBox: {
      width: BOX_SIZE,
      height: BOX_SIZE,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: C.OUTLINE_VARIANT_40,
      backgroundColor: C.SURFACE,
      alignItems: "center",
      justifyContent: "center",
    },
    otpBoxFocused: {
      borderColor: C.PRIMARY_CONTAINER,
      shadowColor: C.PRIMARY_CONTAINER,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 2,
    },
    otpBoxError: {
      borderColor: "#BA1A1A",
    },
    otpDigit: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 20,
      color: "#4779e6",
      fontWeight: "1000",
    },
    otpPlaceholder: {
      fontSize: 24,
      color: C.OUTLINE_VARIANT,
    },
    hiddenInput: {
      position: "absolute",
      width: 1,
      height: 1,
      opacity: 0,
    },
    errorText: {
      ...TYPOGRAPHY.BODY_SM,
      color: "#BA1A1A",
      textAlign: "center",
      marginTop: 16,
    },

    // Timer & Resend
    timerSection: {
      alignItems: "center",
      gap: 16,
      marginBottom: 32,
    },
    timerPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: C.SURFACE_CONTAINER_LOW,
      borderRadius: 9999,
    },
    timerText: {
      fontFamily: FONT_FAMILY.MEDIUM,
      fontSize: 14,
      color: C.TEXT_SECONDARY,
      fontVariant: ["tabular-nums"],
    },
    resendRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    resendLabel: {
      ...TYPOGRAPHY.BODY_SM,
      fontFamily: FONT_FAMILY.MEDIUM,
      color: C.TEXT_SECONDARY,
    },
    resendLink: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 14,
      color: C.PRIMARY_CONTAINER,
    },
    resendLinkDisabled: {
      opacity: 0.4,
    },

    // Security card
    securityCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 16,
      padding: 24,
      borderRadius: 24,
      backgroundColor: "rgba(255, 255, 255, 0.4)",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.2)",
      marginTop:170,
      overflow: "hidden",
    },
    securityIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: "rgba(79, 70, 229, 0.1)",
      alignItems: "center",
      justifyContent: "center",
    },
    securityTextBlock: {
      flex: 1,
    },
    securityTitle: {
      ...TYPOGRAPHY.LABEL_MD,
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      color: C.TEXT_PRIMARY,
      marginBottom: 4,
    },
    securityBody: {
      ...TYPOGRAPHY.BODY_SM,
      color: C.TEXT_SECONDARY,
      lineHeight: 18,
    },
    securityBloom: {
      position: "absolute",
      right: -16,
      bottom: -16,
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: "rgba(224, 221, 255, 0.5)",
    },

    // CTA
    ctaSection: {
      marginTop: 1,
      marginBottom:10
    },
    verifyButton: {
      height: 52,
      backgroundColor: C.PRIMARY_CONTAINER,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: C.PRIMARY_CONTAINER,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 16,
      elevation: 8,
    },
    verifyButtonDisabled: {
      opacity: 0.5,
    },
    verifyButtonContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    verifyButtonText: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 16,
      color: C.TEXT_ON_PRIMARY,
    },
  });

export default OtpVerificationScreen;
