import React, { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { TouchableOpacity } from 'react-native-gesture-handler';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from '@gorhom/bottom-sheet';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import { pickFromCamera, pickFromGallery } from '../utils/imagePicker';
import useTheme from '../hooks/useTheme';
import ImagePreviewModal from './ImagePreviewModal';

const NOTE_MAX_LENGTH = 200;

const PaymentProofSheet = ({
  isVisible,
  onClose,
  onSubmit,
  amount = 0,
  payeeName = '',
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const bottomSheetRef = useRef(null);
  const snapPoints = useMemo(() => ['90%'], []);

  const [proofImage, setProofImage] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [note, setNote] = useState('');
  const [customAmountStr, setCustomAmountStr] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isVisible) {
      if (amount) {
        setCustomAmountStr(amount.toString());
      } else {
        setCustomAmountStr('');
      }
    }
  }, [isVisible, amount]);

  const parsedAmount = parseFloat(customAmountStr) || 0;
  const hasProof = !!proofImage;
  const isReadyToSubmit = hasProof && parsedAmount > 0;
  const canSubmit = !isSubmitting && isReadyToSubmit;

  const handleSheetChanges = useCallback(
    (index) => {
      if (index === -1) {
        resetState();
        onClose?.();
      }
    },
    [onClose],
  );

  const resetState = () => {
    setProofImage(null);
    setPreviewVisible(false);
    setNote('');
    setCustomAmountStr('');
    setIsSubmitting(false);
  };

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.75}
        pressBehavior="close"
      />
    ),
    [],
  );

  const handlePickCamera = async () => {
    const result = await pickFromCamera();
    if (result) {
      setProofImage(result);
    }
  };

  const handlePickGallery = async () => {
    const result = await pickFromGallery();
    if (result) {
      setProofImage(result);
    }
  };

  const handleRemoveImage = () => {
    setProofImage(null);
    setPreviewVisible(false);
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);

    try {
      await onSubmit?.({
        proofImage: proofImage?.uri || null,
        note: note.trim() || null,
        amount: parsedAmount,
      });
      // Settlement created with status pending_confirmation per CLAUDE.md 7F
      bottomSheetRef.current?.close();
    } catch (err) {
      Alert.alert(
        'Payment not submitted',
        err?.message || 'Could not submit payment. Please try again.',
        [{ text: 'OK' }],
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    bottomSheetRef.current?.close();
  };

  if (!isVisible) return null;

  return (
    <>
      <BottomSheet
        ref={bottomSheetRef}
        index={0}
        snapPoints={snapPoints}
        onChange={handleSheetChanges}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        backgroundStyle={styles.sheetBackground}
        handleIndicatorStyle={styles.handleIndicator}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
      >
        <BottomSheetScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.heading}>Upload proof</Text>
          <Text style={styles.subheading}>
            Please upload your payment screenshot to notify the group.
          </Text>
        </View>

        {/* Upload Area */}
        <View style={styles.uploadSection}>
          <Text style={styles.sectionLabel}>
            {hasProof ? 'ACTIVE PREVIEW' : 'UPLOAD SCREENSHOT'}
          </Text>

          {hasProof ? (
            /* Image Preview */
            <TouchableOpacity
              style={styles.previewContainer}
              onPress={() => setPreviewVisible(true)}
              activeOpacity={0.92}
            >
              <Image
                source={{ uri: proofImage.uri }}
                style={styles.previewImage}
                resizeMode="cover"
              />

              {/* Remove overlay */}
              <TouchableOpacity
                style={styles.removeOverlay}
                onPress={handleRemoveImage}
                activeOpacity={0.7}
              >
                <View style={styles.removeButton}>
                  <MaterialIcons name="delete" size={24} color={colors.DUES_OWE} />
                </View>
              </TouchableOpacity>

              {/* File label bar */}
              <View style={styles.fileLabel}>
                <View style={styles.fileLabelIcon}>
                  <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
                </View>
                <Text style={styles.fileLabelText} numberOfLines={1}>
                  {proofImage.fileName}
                </Text>
              </View>
            </TouchableOpacity>
          ) : (
            /* Upload Picker */
            <View style={styles.uploadArea}>
              <View style={styles.uploadIconCircle}>
                <MaterialIcons
                  name="cloud-upload"
                  size={40}
                  color={colors.PRIMARY_CONTAINER}
                />
              </View>
              <Text style={styles.uploadText}>
                Tap to upload payment screenshot
              </Text>
              <Text style={styles.uploadSubtext}>JPG, PNG up to 10 MB</Text>

              {/* Camera / Gallery Row */}
              <View style={styles.pickerRow}>
                <TouchableOpacity
                  style={styles.pickerButton}
                  onPress={handlePickCamera}
                  activeOpacity={0.7}
                >
                  <MaterialIcons
                    name="photo-camera"
                    size={24}
                    color={colors.PRIMARY_CONTAINER}
                  />
                  <Text style={styles.pickerLabel}>Camera</Text>
                </TouchableOpacity>

                <View style={styles.pickerDivider} />

                <TouchableOpacity
                  style={styles.pickerButton}
                  onPress={handlePickGallery}
                  activeOpacity={0.7}
                >
                  <MaterialIcons
                    name="photo-library"
                    size={24}
                    color={colors.PRIMARY_CONTAINER}
                  />
                  <Text style={styles.pickerLabel}>Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Amount Input */}
        <View style={styles.amountSection}>
          <Text style={styles.noteLabel}>Amount Paid</Text>
          <View style={styles.amountInputWrap}>
            <Text style={styles.amountCurrency}>₹</Text>
            <BottomSheetTextInput
              style={styles.amountInput}
              value={customAmountStr}
              onChangeText={setCustomAmountStr}
              placeholder="0"
              placeholderTextColor={colors.OUTLINE}
              keyboardType="numeric"
              returnKeyType="done"
            />
          </View>
        </View>

        {/* Note Input */}
        <View style={styles.noteSection}>
          <Text style={styles.noteLabel}>Add a note (Optional)</Text>
          <View style={styles.noteInputWrap}>
            <BottomSheetTextInput
              style={styles.noteInput}
              value={note}
              onChangeText={(text) => setNote(text.slice(0, NOTE_MAX_LENGTH))}
              placeholder="E.g. Sent via Google Pay"
              placeholderTextColor={colors.OUTLINE}
              maxLength={NOTE_MAX_LENGTH}
              returnKeyType="done"
            />
            <MaterialIcons
              name="edit-note"
              size={24}
              color={colors.TEXT_PRIMARY}
              style={styles.noteIcon}
            />
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          {/* Submit Button */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              isReadyToSubmit ? styles.submitButtonReady : styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            activeOpacity={0.85}
            disabled={!canSubmit}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <MaterialIcons name="send" size={22} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Submit Payment Proof</Text>
              </>
            )}
          </TouchableOpacity>

          {!isReadyToSubmit ? (
            <Text style={styles.submitHintText}>
              Upload a payment screenshot to enable submit.
            </Text>
          ) : null}

          {/* Cancel Link */}
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            activeOpacity={0.6}
          >
            <Text style={styles.cancelText}>Cancel and go back</Text>
          </TouchableOpacity>
        </View>
        </BottomSheetScrollView>
      </BottomSheet>

      <ImagePreviewModal
        visible={previewVisible}
        imageUri={proofImage?.uri}
        onClose={() => setPreviewVisible(false)}
        title="Payment proof preview"
        emptyLabel="No proof image available"
      />
    </>
  );
};

const makeStyles = (C) => StyleSheet.create({
  sheetBackground: {
    backgroundColor: C.SURFACE,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  handleIndicator: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    width: 48,
    height: 6,
    borderRadius: 3,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 48,
  },

  // Header
  header: {
    marginBottom: 32,
  },
  heading: {
    ...TYPOGRAPHY.HEADLINE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '800',
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.5,
  },
  subheading: {
    ...TYPOGRAPHY.BODY_LG,
    color: C.TEXT_PRIMARY,
    marginTop: 8,
    lineHeight: 24,
  },

  // Upload Section
  uploadSection: {
    marginBottom: 32,
    gap: 12,
  },
  sectionLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 14,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },

  // Upload Area (no image)
  uploadArea: {
    borderWidth: 2,
    borderColor: C.OUTLINE_VARIANT_40,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  uploadIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(79, 70, 229, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  uploadText: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 4,
  },
  uploadSubtext: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    marginBottom: 24,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  pickerLabel: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.PRIMARY_CONTAINER,
  },
  pickerDivider: {
    width: 1,
    height: 24,
    backgroundColor: C.OUTLINE_VARIANT_40,
  },

  // Preview (image selected)
  previewContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    aspectRatio: 4 / 5,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_40,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  removeOverlay: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 2,
  },
  removeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  fileLabel: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.GLASS.NAV_OVERLAY.backgroundColor,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(107, 114, 128, 0.30)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  fileLabelIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileLabelText: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    flex: 1,
  },

  // Amount Section
  amountSection: {
    marginBottom: 24,
    gap: 12,
  },
  amountInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: C.PRIMARY_CONTAINER,
    backgroundColor: 'rgba(79, 70, 229, 0.05)',
    paddingHorizontal: 20,
    gap: 8,
  },
  amountCurrency: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },
  amountInput: {
    flex: 1,
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },

  // Note Section
  noteSection: {
    marginBottom: 32,
    gap: 12,
  },
  noteLabel: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginLeft: 4,
  },
  noteInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: C.TEXT_PRIMARY,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    paddingHorizontal: 20,
  },
  noteInput: {
    flex: 1,
    ...TYPOGRAPHY.BODY_LG,
    color: C.TEXT_PRIMARY,
    paddingRight: 12,
  },
  noteIcon: {
    opacity: 0.6,
  },

  // Actions
  actions: {
    gap: 16,
    paddingTop: 8,
  },
  submitButton: {
    width: '100%',
    height: 56,
    backgroundColor: C.PRIMARY_CONTAINER,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  submitButtonReady: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    shadowOpacity: 0.34,
    elevation: 10,
  },
  submitButtonDisabled: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_40,
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    ...TYPOGRAPHY.LABEL_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: '#FFFFFF',
  },
  submitHintText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    marginTop: -4,
  },
  cancelButton: {
    width: '100%',
    paddingVertical: 8,
    alignItems: 'center',
  },
  cancelText: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
});

export default PaymentProofSheet;
