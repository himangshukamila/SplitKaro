import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useTheme from '../../hooks/useTheme';
import useAuthStore from '../../store/authStore';
import { pickFromGallery } from '../../utils/imagePicker';

const NAME_MIN = 2;
const NAME_MAX = 30;
const UPI_MAX = 50;

const EditProfileScreen = ({ navigation }) => {
  const user = useAuthStore((s) => s.user) || {};
  const updateProfile = useAuthStore((s) => s.updateProfile);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [name, setName] = useState(user.name || '');
  const [upiId, setUpiId] = useState(user.upiId || '');
  const [profilePhoto, setProfilePhoto] = useState(user.profilePhoto || null);
  const [paymentQR, setPaymentQR] = useState(user.paymentQR || null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nameError, setNameError] = useState('');
  const [upiError, setUpiError] = useState('');
  const [nameFocused, setNameFocused] = useState(false);
  const [upiFocused, setUpiFocused] = useState(false);

  const validateName = (value) => {
    if (value.length < NAME_MIN) return 'Name must be at least 2 characters.';
    if (value.length > NAME_MAX) return 'Name must be under 30 characters.';
    if (/[^a-zA-Z\s]/.test(value)) return 'Only letters and spaces allowed.';
    return '';
  };

  const validateUpi = (value) => {
    if (value.length === 0) return '';
    if (!value.includes('@')) return 'UPI ID must contain @.';
    if (value.length > UPI_MAX) return 'UPI ID must be under 50 characters.';
    return '';
  };

  const handlePickPhoto = async () => {
    const result = await pickFromGallery();
    if (result) setProfilePhoto(result.uri);
  };

  const handlePickQR = async () => {
    const result = await pickFromGallery();
    if (result) setPaymentQR(result.uri);
  };

  const handleSave = async () => {
    const nameErr = validateName(name.trim());
    const upiErr = validateUpi(upiId.trim());
    setNameError(nameErr);
    setUpiError(upiErr);
    if (nameErr || upiErr) return;

    setIsSubmitting(true);
    try {
      const updates = { name: name.trim() };
      if (upiId.trim()) updates.upiId = upiId.trim();
      if (profilePhoto && profilePhoto !== user.profilePhoto) updates.profilePhoto = profilePhoto;
      if (paymentQR !== user.paymentQR) updates.paymentQR = paymentQR;

      await updateProfile(updates);
      navigation.goBack();
    } catch {
      Alert.alert('Error', 'Could not update profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getInitials = (n) => {
    if (!n) return '?';
    const parts = n.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return n.slice(0, 2).toUpperCase();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.backButton}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.TEXT_PRIMARY} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={handlePickPhoto} activeOpacity={0.8} style={styles.avatarWrap}>
            {profilePhoto ? (
              <Image source={{ uri: profilePhoto }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitials}>{getInitials(name)}</Text>
              </View>
            )}
            <View style={styles.cameraIcon}>
              <MaterialIcons name="photo-camera" size={16} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHint}>Tap to change photo</Text>
        </View>

        {/* Full Name */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, nameError ? styles.fieldLabelError : null]}>Full Name</Text>
          <View
            style={[
              styles.inputRow,
              nameFocused && styles.inputFocused,
              nameError ? styles.inputError : null,
            ]}
          >
            <MaterialIcons name="person" size={20} color={nameFocused ? colors.PRIMARY_CONTAINER : colors.OUTLINE} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(t) => { setName(t); if (nameError) setNameError(''); }}
              maxLength={NAME_MAX}
              onFocus={() => setNameFocused(true)}
              onBlur={() => { setNameFocused(false); if (name.trim()) setNameError(validateName(name.trim())); }}
            />
          </View>
          {nameError !== '' && <Text style={styles.errorText}>{nameError}</Text>}
        </View>

        {/* UPI ID */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, upiError ? styles.fieldLabelError : null]}>UPI ID (optional)</Text>
          <View
            style={[
              styles.inputRow,
              upiFocused && styles.inputFocused,
              upiError ? styles.inputError : null,
            ]}
          >
            <MaterialIcons name="payments" size={20} color={upiFocused ? colors.PRIMARY_CONTAINER : colors.OUTLINE} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={upiId}
              onChangeText={(t) => { setUpiId(t); if (upiError) setUpiError(''); }}
              placeholder="yourname@upi"
              placeholderTextColor={colors.OUTLINE}
              maxLength={UPI_MAX}
              autoCapitalize="none"
              keyboardType="email-address"
              onFocus={() => setUpiFocused(true)}
              onBlur={() => { setUpiFocused(false); if (upiId.trim()) setUpiError(validateUpi(upiId.trim())); }}
            />
          </View>
          {upiError !== '' && <Text style={styles.errorText}>{upiError}</Text>}
        </View>

        {/* Payment QR */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Payment QR (optional)</Text>
          <TouchableOpacity onPress={handlePickQR} activeOpacity={0.7} style={styles.qrUploadArea}>
            {paymentQR ? (
              <Image source={{ uri: paymentQR }} style={styles.qrImage} resizeMode="contain" />
            ) : (
              <View style={styles.qrPlaceholder}>
                <View style={styles.qrIconCircle}>
                  <MaterialIcons name="qr-code-2" size={24} color={colors.PRIMARY_CONTAINER} />
                </View>
                <Text style={styles.qrUploadText}>Tap to upload QR image</Text>
              </View>
            )}
          </TouchableOpacity>
          {paymentQR && (
            <TouchableOpacity onPress={() => setPaymentQR(null)} style={styles.removeQrButton}>
              <MaterialIcons name="delete-outline" size={16} color="#BA1A1A" />
              <Text style={styles.removeQrText}>Remove QR</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Save Button */}
        <TouchableOpacity
          onPress={handleSave}
          disabled={!name.trim() || isSubmitting}
          activeOpacity={0.85}
          style={[styles.saveButton, (!name.trim() || isSubmitting) && styles.saveButtonDisabled]}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.saveButtonText}>Save Changes</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (C) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.BACKGROUND,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },

  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 80,
  },

  // Avatar
  avatarSection: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 8,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 4,
    borderColor: C.SURFACE,
  },
  avatarFallback: {
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 32,
    color: '#FFFFFF',
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.SURFACE,
  },
  avatarHint: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    marginTop: 8,
  },

  // Fields
  fieldGroup: {
    marginBottom: 24,
  },
  fieldLabel: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 13,
    color: C.TEXT_SECONDARY,
    marginBottom: 8,
    marginLeft: 4,
  },
  fieldLabelError: {
    color: '#BA1A1A',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: C.OUTLINE_VARIANT_40,
    borderRadius: 16,
    backgroundColor: C.SURFACE,
  },
  inputFocused: {
    borderColor: C.PRIMARY_CONTAINER,
  },
  inputError: {
    borderColor: '#BA1A1A',
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 15,
    color: C.TEXT_PRIMARY,
    height: '100%',
    padding: 0,
  },
  errorText: {
    ...TYPOGRAPHY.BODY_SM,
    color: '#BA1A1A',
    marginTop: 6,
    marginLeft: 4,
  },

  // QR Upload
  qrUploadArea: {
    height: 140,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.OUTLINE_VARIANT_40,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  qrImage: {
    width: '100%',
    height: '100%',
  },
  qrPlaceholder: {
    alignItems: 'center',
    gap: 8,
  },
  qrIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(79, 70, 229, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrUploadText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
  removeQrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-end',
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  removeQrText: {
    ...TYPOGRAPHY.BODY_SM,
    color: '#BA1A1A',
  },

  // Save Button
  saveButton: {
    height: 52,
    borderRadius: 12,
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 16,
    color: '#FFFFFF',
  },
});

export default EditProfileScreen;
