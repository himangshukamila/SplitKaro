import React, { useState } from 'react';
import { View, ScrollView, Text, TextInput, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import useTheme from '../../hooks/useTheme';
import useAuthStore from '../../store/authStore';
import { pickFromGallery } from '../../utils/imagePicker';

const NAME_MIN = 2;
const NAME_MAX = 30;
const UPI_MAX = 50;
const IMAGE_MAX_MB = 5;

export default function ProfileSetupScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [upiId, setUpiId] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [paymentQR, setPaymentQR] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nameError, setNameError] = useState('');
  const [upiError, setUpiError] = useState('');
  const [nameFocused, setNameFocused] = useState(false);
  const [upiFocused, setUpiFocused] = useState(false);

  const { colors } = useTheme();
  const updateProfile = useAuthStore((s) => s.updateProfile);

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

  const handlePickProfilePhoto = async () => {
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
      if (profilePhoto) updates.profilePhoto = profilePhoto;
      if (paymentQR) updates.paymentQR = paymentQR;
      await updateProfile(updates);
      navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] });
    } catch {
      // TODO: show toast with error
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    updateProfile({ name: 'User' })
      .then(() => navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] }))
      .catch(() => navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] }));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.BACKGROUND, paddingTop: insets.top }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 80 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={true}
        overScrollMode="always"
      >

        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={{ alignSelf: 'flex-start', marginBottom: 16 }}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.PRIMARY_CONTAINER} />
        </TouchableOpacity>

        <Text style={{ fontSize: 28, fontWeight: 'bold', color: colors.TEXT_PRIMARY, marginBottom: 8 }}>Set up your profile</Text>
        <Text style={{ fontSize: 14, color: colors.TEXT_SECONDARY, marginBottom: 32, lineHeight: 22 }}>Help your friends find you on SplitKaro and settle bills faster.</Text>

        {/* Avatar */}
        <View style={{ alignSelf: 'center', marginBottom: 32 }}>
          <TouchableOpacity onPress={handlePickProfilePhoto} activeOpacity={0.8}
            style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: colors.SURFACE_CONTAINER_HIGH, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.SURFACE, overflow: 'hidden' }}>
            {profilePhoto ? (
              <Image source={{ uri: profilePhoto }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            ) : (
              <MaterialIcons name="person" size={40} color={colors.TEXT_SECONDARY} style={{ opacity: 0.6 }} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={handlePickProfilePhoto} activeOpacity={0.85}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.PRIMARY_CONTAINER, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.SURFACE, alignSelf: 'flex-end', marginTop: -40, marginRight: 2, elevation: 4 }}>
            <MaterialIcons name="photo-camera" size={18} color={colors.TEXT_ON_PRIMARY} />
          </TouchableOpacity>
        </View>

        {/* Full Name */}
        <View style={{ marginLeft: 16, marginBottom: -10, zIndex: 1, backgroundColor: colors.BACKGROUND, paddingHorizontal: 4, alignSelf: 'flex-start' }}>
          <Text style={{ fontSize: 12, fontWeight: '500', color: nameError ? '#BA1A1A' : colors.PRIMARY_CONTAINER }}>Full Name</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: 16, borderWidth: 1.5, borderColor: nameError ? '#BA1A1A' : nameFocused ? colors.PRIMARY_CONTAINER : colors.OUTLINE_VARIANT_40, borderRadius: 16, backgroundColor: colors.SURFACE }}>
          <TextInput
            style={{ flex: 1, fontSize: 14, color: colors.TEXT_PRIMARY, height: '100%', padding: 0 }}
            value={name}
            onChangeText={(t) => { setName(t); if (nameError) setNameError(''); }}
            placeholder="e.g. Rahul Sharma"
            placeholderTextColor="rgba(119,117,135,0.5)"
            maxLength={NAME_MAX}
            onFocus={() => setNameFocused(true)}
            onBlur={() => { setNameFocused(false); if (name.trim().length > 0) setNameError(validateName(name.trim())); }}
          />
        </View>
        {nameError !== '' && <Text style={{ fontSize: 12, color: '#BA1A1A', marginTop: 6, marginLeft: 16 }}>{nameError}</Text>}

        {/* UPI ID */}
        <View style={{ marginLeft: 16, marginBottom: -10, zIndex: 1, backgroundColor: colors.BACKGROUND, paddingHorizontal: 4, alignSelf: 'flex-start', marginTop: 28 }}>
          <Text style={{ fontSize: 12, fontWeight: '500', color: upiError ? '#BA1A1A' : colors.TEXT_SECONDARY }}>UPI ID (optional)</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: 16, borderWidth: 1.5, borderColor: upiError ? '#BA1A1A' : upiFocused ? colors.PRIMARY_CONTAINER : colors.OUTLINE_VARIANT_40, borderRadius: 16, backgroundColor: colors.SURFACE }}>
          <TextInput
            style={{ flex: 1, fontSize: 14, color: colors.TEXT_PRIMARY, height: '100%', padding: 0 }}
            value={upiId}
            onChangeText={(t) => { setUpiId(t); if (upiError) setUpiError(''); }}
            placeholder="e.g. rahul@okaxis"
            placeholderTextColor="rgba(119,117,135,0.5)"
            maxLength={UPI_MAX}
            autoCapitalize="none"
            keyboardType="email-address"
            onFocus={() => setUpiFocused(true)}
            onBlur={() => { setUpiFocused(false); if (upiId.trim().length > 0) setUpiError(validateUpi(upiId.trim())); }}
          />
          <MaterialIcons name="payments" size={22} color="rgba(119,117,135,0.4)" />
        </View>
        {upiError !== '' && <Text style={{ fontSize: 12, color: '#BA1A1A', marginTop: 6, marginLeft: 16 }}>{upiError}</Text>}

        {/* QR Upload */}
        <Text style={{ fontSize: 12, fontWeight: '500', color: colors.TEXT_SECONDARY, paddingHorizontal: 4, marginTop: 28, marginBottom: 8 }}>Upload Payment QR (optional)</Text>
        <TouchableOpacity onPress={handlePickQR} activeOpacity={0.7}
          style={{ height: 120, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.OUTLINE_VARIANT, backgroundColor: colors.SURFACE_CONTAINER_LOW, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {paymentQR ? (
            <Image source={{ uri: paymentQR }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          ) : (
            <>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.SURFACE_CONTAINER_HIGH, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                <MaterialIcons name="qr-code-2" size={22} color={colors.PRIMARY_CONTAINER} />
              </View>
              <Text style={{ fontSize: 14, fontWeight: '500', color: colors.TEXT_PRIMARY }}>Tap to upload QR image</Text>
              <Text style={{ fontSize: 12, color: colors.TEXT_SECONDARY, marginTop: 2 }}>JPEG or PNG, max {IMAGE_MAX_MB}MB</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Save & Continue */}
        <TouchableOpacity
          onPress={handleSave}
          disabled={!name.trim() || isSubmitting}
          activeOpacity={0.85}
          style={{ backgroundColor: colors.PRIMARY_CONTAINER, borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 24, opacity: (!name.trim() || isSubmitting) ? 0.5 : 1 }}
        >
          {isSubmitting ? (
            <ActivityIndicator color={colors.TEXT_ON_PRIMARY} size="small" />
          ) : (
            <Text style={{ color: colors.TEXT_ON_PRIMARY, fontSize: 16, fontWeight: '600' }}>Save & Continue</Text>
          )}
        </TouchableOpacity>

        {/* Skip */}
        <TouchableOpacity onPress={handleSkip} activeOpacity={0.7} style={{ marginTop: 16, alignItems: 'center' }}>
          <Text style={{ color: colors.TEXT_SECONDARY, fontSize: 14, fontWeight: '500' }}>Skip for now</Text>
        </TouchableOpacity>

        {/* Progress dots */}
        <View style={{ flexDirection: 'row', alignSelf: 'center', marginTop: 32, gap: 8 }}>
          <View style={{ width: 32, height: 6, borderRadius: 3, backgroundColor: colors.PRIMARY_CONTAINER }} />
          <View style={{ width: 8, height: 6, borderRadius: 3, backgroundColor: colors.OUTLINE_VARIANT }} />
          <View style={{ width: 8, height: 6, borderRadius: 3, backgroundColor: colors.OUTLINE_VARIANT }} />
        </View>

      </ScrollView>
    </View>
  );
}
