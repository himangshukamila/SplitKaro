import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { TouchableOpacity } from 'react-native-gesture-handler';
import { MaterialIcons } from '@expo/vector-icons';
import BottomSheet, { BottomSheetBackdrop, BottomSheetScrollView, BottomSheetTextInput } from '@gorhom/bottom-sheet';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useGroupStore from '../store/groupStore';
import { pickFromCamera, pickFromGallery } from '../utils/imagePicker';
import useTheme from '../hooks/useTheme';
import ImagePreviewModal from './ImagePreviewModal';

const SNAP_POINT = '85%';

const MAX_AMOUNT = 9999999; // ₹99,99,999
const DESC_MAX = 100;
const IMAGE_MAX_MB = 5;

const formatCurrency = (num) => {
  if (!num || isNaN(num)) return '0.00';
  return Number(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const SubmitExpenseSheet = ({ isVisible, onClose, members = [], currentUserId, groupId }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const bottomSheetRef = useRef(null);
  const snapPoints = useMemo(() => [SNAP_POINT], []);

  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [proofImage, setProofImage] = useState(null);
  const [proofPreviewVisible, setProofPreviewVisible] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState(() =>
    members.map((m) => m._id),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [amountFocused, setAmountFocused] = useState(false);
  const [descFocused, setDescFocused] = useState(false);

  const selectedCount = selectedMembers.length;

  const parsedAmount = useMemo(() => {
    const num = parseFloat(amount);
    return isNaN(num) ? 0 : num;
  }, [amount]);

  const perPersonDisplay = useMemo(() => {
    if (selectedCount === 0 || parsedAmount <= 0) return '0.00';
    // Round to 2 decimal places
    const share = Math.floor((parsedAmount / selectedCount) * 100) / 100;
    return formatCurrency(share);
  }, [parsedAmount, selectedCount]);

  const toggleMember = (memberId) => {
    setSelectedMembers((prev) => {
      if (prev.includes(memberId)) {
        return prev.filter((id) => id !== memberId);
      }
      return [...prev, memberId];
    });
    if (errors.split) {
      setErrors((prev) => ({ ...prev, split: '' }));
    }
  };

  const handleAmountChange = (text) => {
    // Allow only numbers and one decimal point, max 2 decimal places
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) return; // multiple dots
    if (parts[1] && parts[1].length > 2) return; // more than 2 decimals
    const num = parseFloat(cleaned);
    if (num > MAX_AMOUNT) return;
    setAmount(cleaned);
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
  };

  const handleDescChange = (text) => {
    if (text.length <= DESC_MAX) {
      setDescription(text);
      if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
    }
  };

  const handlePickCamera = async () => {
    const result = await pickFromCamera();
    if (result) {
      setProofImage(result.uri);
      if (errors.proof) setErrors((prev) => ({ ...prev, proof: '' }));
    }
  };

  const handlePickGallery = async () => {
    const result = await pickFromGallery();
    if (result) {
      setProofImage(result.uri);
      if (errors.proof) setErrors((prev) => ({ ...prev, proof: '' }));
    }
  };

  const handleRemoveProof = () => {
    setProofImage(null);
    setProofPreviewVisible(false);
  };

  const resetForm = useCallback(() => {
    setAmount('');
    setDescription('');
    setProofImage(null);
    setProofPreviewVisible(false);
    setSelectedMembers(members.map((m) => m._id));
    setErrors({});
  }, [members]);

  const validate = () => {
    const newErrors = {};

    if (!amount || parsedAmount <= 0) {
      newErrors.amount = 'Amount must be greater than ₹0.';
    } else if (parsedAmount > MAX_AMOUNT) {
      newErrors.amount = 'Amount exceeds maximum limit.';
    }

    if (!description.trim()) {
      newErrors.description = 'Description is required.';
    }

    if (!proofImage) {
      newErrors.proof = 'Proof image is required.';
    }

    if (selectedCount < 2) {
      newErrors.split = 'Split must include at least 2 members.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate() || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      const storeSubmitExpense = useGroupStore.getState().submitExpense;
      await storeSubmitExpense(groupId, {
        amount: parsedAmount,
        description: description.trim(),
        proofImage,
        splitBetween: selectedMembers,
      });
      onClose?.();
      resetForm();
    } catch (error) {
      setErrors({
        submit: error?.message || 'Could not add expense. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSheetChange = useCallback(
    (index) => {
      if (index === -1) {
        onClose?.();
        resetForm();
      }
    },
    [onClose, resetForm],
  );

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

  const renderMemberChip = (member) => {
    const isSelected = selectedMembers.includes(member._id);
    const isCurrentUser = member._id === currentUserId;
    const displayName = isCurrentUser ? 'You' : member.name;

    return (
      <TouchableOpacity
        key={member._id}
        style={[
          styles.chip,
          isSelected ? styles.chipSelected : styles.chipDeselected,
        ]}
        onPress={() => toggleMember(member._id)}
        activeOpacity={0.8}
      >
        <View
          style={[
            styles.chipAvatar,
            !isSelected && styles.chipAvatarDeselected,
          ]}
        >
          {member.profilePhoto ? (
            <Image source={{ uri: member.profilePhoto }} style={styles.chipAvatarImage} />
          ) : (
            <View style={styles.chipAvatarPlaceholder}>
              <MaterialIcons
                name="person"
                size={14}
                color={isSelected ? 'rgba(255,255,255,0.7)' : colors.TEXT_SECONDARY}
              />
            </View>
          )}
        </View>
        <Text
          style={[
            styles.chipName,
            isSelected ? styles.chipNameSelected : styles.chipNameDeselected,
          ]}
          numberOfLines={1}
        >
          {displayName}
        </Text>
        <MaterialIcons
          name={isSelected ? 'check-circle' : 'radio-button-unchecked'}
          size={18}
          color={isSelected ? colors.TEXT_ON_PRIMARY : 'rgba(107,114,128,0.4)'}
        />
      </TouchableOpacity>
    );
  };

  if (!isVisible) return null;

  return (
    <>
      <BottomSheet
      ref={bottomSheetRef}
      index={0}
      snapPoints={snapPoints}
      onChange={handleSheetChange}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.sheetBackground}
      handleIndicatorStyle={styles.handleIndicator}
      style={styles.sheetShadow}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Add Expense</Text>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => bottomSheetRef.current?.close()}
          activeOpacity={0.8}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <MaterialIcons name="close" size={22} color={colors.TEXT_SECONDARY} />
        </TouchableOpacity>
      </View>

        {/* Scrollable Form */}
        <BottomSheetScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Amount Input */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>AMOUNT</Text>
          <View
            style={[
              styles.amountInputRow,
              amountFocused && styles.inputFocused,
              errors.amount && styles.inputError,
            ]}
          >
            <View style={styles.currencyBadge}>
              <Text style={styles.currencySymbol}>₹</Text>
            </View>
            <View style={styles.amountInputContent}>
              <Text style={styles.amountInputHint}>Total spend</Text>
              <BottomSheetTextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={handleAmountChange}
                placeholder="0.00"
                placeholderTextColor="rgba(119, 117, 135, 0.42)"
                keyboardType="decimal-pad"
                onFocus={() => setAmountFocused(true)}
                onBlur={() => setAmountFocused(false)}
              />
            </View>
          </View>
          {errors.amount ? (
            <Text style={styles.errorText}>{errors.amount}</Text>
          ) : null}
        </View>

        {/* Description Input */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>WHAT IS THIS FOR?</Text>
          <View
            style={[
              styles.descInputRow,
              descFocused && styles.inputFocused,
              errors.description && styles.inputError,
            ]}
          >
            <BottomSheetTextInput
              style={styles.descInput}
              value={description}
              onChangeText={handleDescChange}
              placeholder="Rice, Oil, Soap etc"
              placeholderTextColor="rgba(119, 117, 135, 0.4)"
              maxLength={DESC_MAX}
              onFocus={() => setDescFocused(true)}
              onBlur={() => setDescFocused(false)}
            />
          </View>
          {errors.description ? (
            <Text style={styles.errorText}>{errors.description}</Text>
          ) : null}
        </View>

        {/* Proof Upload */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>
            UPLOAD PROOF (BILL/RECEIPT PHOTO)
          </Text>
          <View
            style={[styles.proofCard, errors.proof && styles.proofCardError]}
          >
            {proofImage ? (
              <>
                <TouchableOpacity
                  style={styles.proofPreviewCard}
                  onPress={() => setProofPreviewVisible(true)}
                  activeOpacity={0.92}
                >
                  <Image
                    source={{ uri: proofImage }}
                    style={styles.proofPreviewImage}
                  />
                  <View style={styles.proofPreviewOverlay} />
                  <View style={styles.proofPreviewContent}>
                    <View style={styles.proofStatusBadge}>
                      <MaterialIcons
                        name="verified"
                        size={16}
                        color="white"
                      />
                      <Text style={styles.proofStatusText}>Proof attached</Text>
                    </View>
                    <View style={styles.proofPreviewHint}>
                      <MaterialIcons
                        name="zoom-in"
                        size={16}
                        color={colors.TEXT_ON_PRIMARY}
                      />
                      <Text style={styles.proofPreviewHintText}>Tap to expand</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.proofRemoveButton}
                    onPress={handleRemoveProof}
                    activeOpacity={0.8}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <MaterialIcons
                      name="close"
                      size={16}
                      color={colors.TEXT_ON_PRIMARY}
                    />
                  </TouchableOpacity>
                </TouchableOpacity>

                <View style={styles.proofActionRow}>
                  <TouchableOpacity
                    style={styles.proofSecondaryAction}
                    onPress={handlePickCamera}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons
                      name="photo-camera"
                      size={18}
                      marginLeft={9}
                      color={colors.PRIMARY_CONTAINER}
                    />
                    <Text style={styles.proofSecondaryActionText}>Retake</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.proofSecondaryAction}
                    onPress={handlePickGallery}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons
                      name="photo-library"
                      size={18}
                      marginLeft={9}
                      color={colors.PRIMARY_CONTAINER}
                    />
                    <Text style={styles.proofSecondaryActionText}>Replace</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <View style={styles.proofEmptyHeader}>
                  <View style={styles.proofEmptyIconWrap}>
                    <MaterialIcons
                      name="receipt-long"
                      size={28}
                      color={colors.PRIMARY_CONTAINER}
                    />
                  </View>
                  <View style={styles.proofEmptyCopy}>
                    <Text style={styles.proofEmptyTitle}>
                      Add a clear receipt or bill photo
                    </Text>
                    <Text style={styles.proofEmptySubtitle}>
                      Proof is required before this expense can be saved.
                    </Text>
                  </View>
                </View>

                <View style={styles.proofActionRow}>
                  <TouchableOpacity
                    style={styles.proofPrimaryAction}
                    onPress={handlePickCamera}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons
                      name="photo-camera"
                      size={22}
                      color={colors.TEXT_ON_PRIMARY}
                      marginLeft={5}
                    />
                    <Text style={styles.proofPrimaryActionText}>
                      Use Camera
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.proofSecondaryAction}
                    onPress={handlePickGallery}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons
                      name="photo-library"
                      size={18}
                      marginLeft={5}
                      color={colors.PRIMARY_CONTAINER}
                    />
                    <Text style={styles.proofSecondaryActionText}>
                      Choose Photo
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.proofFooter}>
                  <MaterialIcons
                    name="shield"
                    size={16}
                    color={colors.TEXT_SECONDARY}
                  />
                  <Text style={styles.proofFooterText}>
                    JPG or PNG, max {IMAGE_MAX_MB} MB
                  </Text>
                </View>
              </>
            )}
          </View>
          {errors.proof ? (
            <Text style={styles.errorText}>{errors.proof}</Text>
          ) : null}
        </View>

        {/* Split Between */}
        <View style={styles.fieldGroup}>
          <View style={styles.splitHeader}>
            <Text style={styles.fieldLabel}>SPLIT BETWEEN</Text>
            <View style={styles.selectedBadge}>
              <Text style={styles.selectedBadgeText}>
                {selectedCount} SELECTED
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {members.map((member) => renderMemberChip(member))}
          </ScrollView>

          {errors.split ? (
            <Text style={styles.errorText}>{errors.split}</Text>
          ) : null}

          {/* Split Calculation */}
          {parsedAmount > 0 && selectedCount >= 2 && (
            <View style={styles.splitResultCard}>
              <View style={styles.splitResultLeft}>
                <View style={styles.splitResultIcon}>
                  <MaterialIcons
                    name="calculate"
                    size={22}
                    color={colors.PRIMARY_CONTAINER}
                  />
                </View>
                <View>
                  <Text style={styles.splitResultLabel}>Split result</Text>
                  <Text style={styles.splitResultValue}>
                    Each person pays ₹{perPersonDisplay}
                  </Text>
                </View>
              </View>
              <MaterialIcons
                name="info-outline"
                size={20}
                color="rgba(79, 70, 229, 0.4)"
              />
            </View>
          )}
        </View>

        {/* Submit Error */}
        {errors.submit ? (
          <View style={styles.submitErrorRow}>
            <MaterialIcons name="error" size={18} color="#BA1A1A" />
            <Text style={styles.submitErrorText}>{errors.submit}</Text>
          </View>
        ) : null}

        {/* Submit Button */}
        <TouchableOpacity
          style={[
            styles.submitButton,
            isSubmitting && styles.submitButtonDisabled,
          ]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator color={colors.TEXT_ON_PRIMARY} size="small" />
          ) : (
            <View style={styles.submitButtonContent}>
              <Text style={styles.submitButtonText}>Submit Expense</Text>
              <MaterialIcons
                name="arrow-forward"
                size={20}
                color={colors.TEXT_ON_PRIMARY}
              />
            </View>
          )}
        </TouchableOpacity>
        </BottomSheetScrollView>
      </BottomSheet>

      <ImagePreviewModal
        visible={proofPreviewVisible}
        imageUri={proofImage}
        onClose={() => setProofPreviewVisible(false)}
        title="Expense proof preview"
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
    backgroundColor: C.OUTLINE_VARIANT,
    width: 40,
    height: 4,
  },
  sheetShadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -12 },
    shadowOpacity: 0.15,
    shadowRadius: 40,
    elevation: 24,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },
  headerTitle: {

    ...TYPOGRAPHY.HEADLINE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '800',
    color: C.TEXT_PRIMARY,
    marginTop:10,
    fontSize:30
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Scroll
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 60,
  },

  // Field groups
  fieldGroup: {
    marginBottom: 32,
  },
  fieldLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: C.PRIMARY_CONTAINER,
    marginBottom: 8,
    paddingHorizontal: 2,
  },

  // Amount
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 78,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 14,
  },
  currencyBadge: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE,
  },
  amountInputContent: {
    flex: 1,
    minWidth: 0,
  },
  amountInputHint: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginBottom: 2,
  },
  currencySymbol: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 22,
    color: C.PRIMARY_CONTAINER,
  },
  amountInput: {
    flex: 1,
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 30,
    lineHeight: Platform.OS === 'ios' ? 34 : 36,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
    minHeight: 38,
    padding: 0,
    paddingVertical: 0,
  },

  // Description
  descInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    paddingHorizontal: 20,
  },
  descInput: {
    flex: 1,
    ...TYPOGRAPHY.BODY_LG,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_PRIMARY,
    height: '100%',
    padding: 0,
  },

  inputFocused: {
    borderColor: C.PRIMARY_CONTAINER,
    backgroundColor: C.SURFACE,
  },
  inputError: {
    borderColor: '#BA1A1A',
  },
  errorText: {
    ...TYPOGRAPHY.BODY_SM,
    color: '#BA1A1A',
    marginTop: 6,
    paddingHorizontal: 2,
  },

  // Proof Upload
  proofCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_40,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    padding: 16,
    gap: 14,
  },
  proofCardError: {
    borderColor: '#BA1A1A',
  },
  proofEmptyHeader: {
    flexDirection: 'row',
    gap: 14,
  },
  proofEmptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE,
  },
  proofEmptyCopy: {
    flex: 1,
  },
  proofEmptyTitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 4,
  },
  proofEmptySubtitle: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    lineHeight: 20,
  },
  proofActionRow: {
    flexDirection: 'row',
    gap: 26,
    justifyContent:"center"
  },
  proofPrimaryAction: {
    flex: 1.1,
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 3,

    backgroundColor: C.PRIMARY_CONTAINER,
    marginLeft:16
  },
  proofPrimaryActionText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 15,
    color: C.TEXT_ON_PRIMARY,
    marginRight:5
  },
  proofSecondaryAction: {
    flex: 1,
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    backgroundColor: C.SURFACE,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_40,
  },
  proofSecondaryActionText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 15,
    color: C.PRIMARY_CONTAINER,
    marginRight:6
  },
  proofFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proofFooterText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
  proofPreviewCard: {
    height: 196,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: C.SURFACE,
  },
  proofPreviewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  proofPreviewOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(17, 24, 39, 0.28)',
  },
  proofPreviewContent: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    justifyContent: 'space-between',
    minHeight: 64,
  },
  proofStatusBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    position:"absolute",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 999,

    backgroundColor: 'rgba(18, 118, 3, 0.74)',
    marginBottom: 10,
    color:"white",
    top:-15,
    right:-2
  },
  proofStatusText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    color: 'white',
  },
  proofPreviewHint: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(17, 24, 39, 0.52)',
  },
  proofPreviewHintText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_ON_PRIMARY,
  },
  proofPreviewTitle: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_ON_PRIMARY,
    marginBottom: 4,
  },
  proofPreviewSubtitle: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: 'rgba(255,255,255,0.82)',
    lineHeight: 19,
  },
  proofRemoveButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(17, 24, 39, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },

  // Split Between
  splitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  selectedBadge: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  selectedBadgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    color: C.TEXT_SECONDARY,
    letterSpacing: 0.5,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 8,
    borderRadius: 9999,
  },
  chipSelected: {
    backgroundColor: C.PRIMARY_CONTAINER,
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  chipDeselected: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
  },
  chipAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  chipAvatarDeselected: {
    opacity: 0.5,
    borderColor: 'transparent',
  },
  chipAvatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  chipAvatarPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  chipName: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 14,
  },
  chipNameSelected: {
    color: C.TEXT_ON_PRIMARY,
  },
  chipNameDeselected: {
    color: C.TEXT_SECONDARY,
  },

  // Split Result
  splitResultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(45, 39, 103, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(226, 223, 255, 1)',
  },
  splitResultLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  splitResultIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitResultLabel: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
  splitResultValue: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },

  // Submit Error
  submitErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  submitErrorText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: '#BA1A1A',
  },

  // Submit Button (inside scroll)
  submitButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(79, 70, 229, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 18,
    color: C.TEXT_ON_PRIMARY,
  },
});

export default SubmitExpenseSheet;
