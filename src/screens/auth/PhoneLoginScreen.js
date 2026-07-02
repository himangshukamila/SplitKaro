import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  Image,
  Animated,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import { sendOtp, setupRecaptcha } from '../../utils/firebaseAuth';
import useTheme from '../../hooks/useTheme';

const PHONE_LENGTH = 10;

const formatPhone = (raw) => {
  const digits = raw.replace(/\D/g, '').slice(0, PHONE_LENGTH);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
};

const PhoneLoginScreen = ({ navigation }) => {
  const [phone, setPhone] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const inputShiftAnim = useRef(new Animated.Value(0)).current;
  const buttonShiftAnim = useRef(new Animated.Value(0)).current;

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  useEffect(() => {
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        setIsFocused(false);
        inputRef.current?.blur();
      }
    );

    return () => {
      keyboardDidHideListener.remove();
    };
  }, []);

  useEffect(() => {
    Animated.timing(inputShiftAnim, {
      toValue: isFocused ? -30 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();

    Animated.timing(buttonShiftAnim, {
      toValue: isFocused ? -45 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [isFocused]);

  const digits = phone.replace(/\D/g, '');
  const isValid = digits.length === PHONE_LENGTH;

  // Set up reCAPTCHA for web
  useEffect(() => {
    if (Platform.OS === 'web') {
      setupRecaptcha('recaptcha-container');
    }
  }, []);

  const handleChangeText = (text) => {
    const cleaned = text.replace(/\D/g, '').slice(0, PHONE_LENGTH);
    setPhone(cleaned);
  };

  const handleSendOtp = async () => {
    if (!isValid || isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      const phoneNumber = `+91${digits}`;
      console.log('Firebase: Sending OTP to', phoneNumber);
      const result = await sendOtp(phoneNumber);
      console.log('Firebase: OTP sent, navigating to verification');
      navigation.navigate('OtpVerification', {
        phone: phoneNumber,
        verificationId: result.verificationId,
      });
    } catch (err) {
      console.log('Firebase phone auth error:', err.code, err.message);
      if (err.code === 'auth/too-many-requests') {
        setError('Too many attempts. Please try again later.');
      } else if (err.code === 'auth/invalid-phone-number') {
        setError('Invalid phone number. Please check and try again.');
      } else {
        setError('Something went wrong. Check your internet and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Invisible reCAPTCHA container for web */}
      {Platform.OS === 'web' && <View nativeID="recaptcha-container" />}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Top section: Illustration + heading */}
          <View style={styles.topSection}>
            <View style={styles.illustrationWrapper}>
              <Image
                source={require('../../../assets/images/logo.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>

            <View style={styles.headingBlock}>
              <Text style={styles.heading}>Welcome to SplitKaro</Text>
              <Text style={styles.subtitle}>
                Enter Your Phone Number To Get Started
              </Text>
            </View>
          </View>

          {/* Middle section: Phone input + button */}
          <View style={styles.formSection}>
            {/* Floating label */}
            <Animated.View style={[styles.inputGroup, { transform: [{ translateY: inputShiftAnim }] }]}>
              <View style={styles.floatingLabelContainer}>
                <Text style={styles.floatingLabel}>Phone Number</Text>
              </View>

              <TouchableOpacity
                activeOpacity={1}
                onPress={() => inputRef.current?.focus()}
                style={[
                  styles.inputRow,
                  isFocused && styles.inputRowFocused,
                ]}
              >
                <View style={styles.countryCode}>
                  <Text style={styles.countryCodeText}>+91</Text>
                </View>
                <View style={styles.separator} />
                <TextInput
                  ref={inputRef}
                  style={styles.phoneInput}
                  value={formatPhone(phone)}
                  onChangeText={handleChangeText}
                  placeholder="00000 00000"
                  placeholderTextColor="rgba(107, 114, 128, 0.4)"
                  keyboardType="phone-pad"
                  maxLength={11}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                />
              </TouchableOpacity>
            </Animated.View>

            <Animated.View style={{ transform: [{ translateY: buttonShiftAnim }] }}>
              <TouchableOpacity
                style={[styles.sendButton, !isValid && styles.sendButtonDisabled]}
              onPress={handleSendOtp}
              disabled={!isValid || isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator color={colors.TEXT_ON_PRIMARY} size="small" />
              ) : (
                <Text style={styles.sendButtonText}>Send OTP</Text>
              )}
              </TouchableOpacity>
            </Animated.View>

            {error !== '' && (
              <Text style={styles.errorText}>{error}</Text>
            )}
          </View>

          {/* Bottom section: Terms */}
          <View style={styles.termsSection}>
            <Text style={styles.termsText}>
              by continuing you agree to our{'\n'}
              <Text style={styles.termsLink}>terms &amp; conditions</Text>
              {' and '}
              <Text style={styles.termsLink}>privacy policy</Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const makeStyles = (C) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.BACKGROUND,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 32,
    paddingVertical: 48,
  },

  // Top section
  topSection: {
    alignItems: 'center',
  },
  illustrationWrapper: {
    width: 240,
    height: 240,
    marginBottom: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '70%',
    height: '70%',
    marginTop: -50,
    borderRadius: 32, // to give it a nice rounded corner look if the logo is square
  },
  headingBlock: {
    width: '100%',
    alignItems: 'flex-start',
    marginTop: -80
  },
  heading: {
    ...TYPOGRAPHY.HEADLINE_MD,
    color: C.TEXT_PRIMARY,
    marginTop: 2,
    marginBottom: 1,
    fontWeight:900
  },
  subtitle: {
    ...TYPOGRAPHY.BODY_LG,
    color: C.TEXT_SECONDARY,
    fontWeight:900,

  },

  // Form section
  formSection: {
    marginTop: 40,
    gap: 24,
  },
  inputGroup: {
    position: 'relative',
  },
  floatingLabelContainer: {
    position: 'absolute',
    top: -10,
    left: 16,
    zIndex: 1,
    backgroundColor: C.BACKGROUND,
    paddingHorizontal: 4,
  },
  floatingLabel: {
    ...TYPOGRAPHY.LABEL_SM,
    color: C.PRIMARY_CONTAINER,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderWidth: 1.5,
    borderColor: C.OUTLINE_VARIANT_40,
    borderRadius: 16,
    backgroundColor: C.SURFACE,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  inputRowFocused: {
    borderColor: C.PRIMARY_CONTAINER,
  },
  countryCode: {
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  countryCodeText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: C.TEXT_PRIMARY,
  },
  separator: {
    width: 1.5,
    height: '60%',
    backgroundColor: C.OUTLINE_VARIANT_20,
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 16,
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 14,
    color: C.TEXT_PRIMARY,
    letterSpacing: 1.5,
    height: '100%',
  },

  // Send button
  sendButton: {
    height: 48,
    backgroundColor: C.PRIMARY_CONTAINER,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 8,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    ...TYPOGRAPHY.LABEL_LG,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_ON_PRIMARY,
  },
  errorText: {
    ...TYPOGRAPHY.BODY_SM,
    color: '#BA1A1A',
    textAlign: 'center',
    marginTop: 12,
  },

  // Terms section
  termsSection: {
    marginTop: 'auto',
    paddingTop: 32,
  },
  termsText: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 20,
  },
  termsLink: {
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_PRIMARY,
    textDecorationLine: 'underline',
  },
});

export default PhoneLoginScreen;
