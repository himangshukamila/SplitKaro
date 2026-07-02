import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useTheme from '../hooks/useTheme';
import AnimatedCardFrame from './AnimatedCardFrame';
import ImagePreviewModal from './ImagePreviewModal';

const formatCurrency = (num) => {
  if (!num || Number.isNaN(Number(num))) return '0';
  return Math.abs(Number(num)).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const PaymentConfirmationSheet = ({
  isVisible,
  onClose,
  onConfirm,
  onDispute,
  settlement = {},
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  const [proofModalVisible, setProofModalVisible] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDisputing, setIsDisputing] = useState(false);

  const displaySettlement = settlement || {};
  const payer = displaySettlement.paidBy || {};
  const payerFirstName = payer.name?.split(' ')[0] || 'Sender';
  const isSubmitting = isConfirming || isDisputing;

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setIsConfirming(true);
    try {
      await onConfirm?.({
        settlementId: displaySettlement._id,
      });
    } catch {
      // Error UI is handled by the caller/store.
    } finally {
      setIsConfirming(false);
    }
  };

  const handleDispute = async () => {
    if (isSubmitting) return;
    setIsDisputing(true);
    try {
      await onDispute?.({
        settlementId: displaySettlement._id,
      });
    } catch {
      // Error UI is handled by the caller/store.
    } finally {
      setIsDisputing(false);
    }
  };

  if (!isVisible) {
    return null;
  }

  return (
    <>
      <Modal
        visible={isVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={styles.screen}>
          <View style={styles.glowTop} pointerEvents="none" />
          <View style={styles.glowBottom} pointerEvents="none" />

          <View
            style={[
              styles.header,
              {
                paddingTop: insets.top + 8,
              },
            ]}
          >
            <View style={styles.headerCopy}>
              <View style={styles.badgeRow}>
                <MaterialIcons
                  name="verified-user"
                  size={15}
                  color={colors.PRIMARY_CONTAINER}
                />
                <Text style={styles.badgeText}>VERIFY PAYMENT</Text>
              </View>
              <Text style={styles.headerTitle}>Review Proof Before You Confirm</Text>
              <Text style={styles.headerSubtitle}>
                Check the screenshot, amount, and sender details before clearing the due.
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              activeOpacity={0.8}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MaterialIcons name="close" size={22} color={colors.TEXT_PRIMARY} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <AnimatedCardFrame style={styles.heroCard} glowVariant="warm">
              <View style={styles.heroOrb} pointerEvents="none" />
              <View style={styles.heroTopRow}>
                <View style={styles.heroLeft}>
                  <Text style={styles.amountLabel}>Settlement Amount</Text>
                  <View style={styles.amountRow}>
                    <Text style={styles.amountRupee}>₹</Text>
                    <Text style={styles.amountValue} numberOfLines={1} adjustsFontSizeToFit>
                      {formatCurrency(displaySettlement.amount)}
                    </Text>
                  </View>
                </View>

                <View style={styles.statusBadge}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusText}>PENDING REVIEW</Text>
                </View>
              </View>

              {displaySettlement.note ? (
                <View style={styles.noteChip}>
                  <MaterialIcons
                    name="notes"
                    size={14}
                    color={colors.PRIMARY_CONTAINER}
                  />
                  <Text style={styles.noteText} numberOfLines={3}>
                    {displaySettlement.note}
                  </Text>
                </View>
              ) : null}

              <View style={styles.metaStrip}>
                <View style={styles.metaPill}>
                  <Text style={styles.metaLabel}>Sender</Text>
                  <Text style={styles.metaValue} numberOfLines={1}>
                    {payerFirstName}
                  </Text>
                </View>
                <View style={styles.metaDivider} />
                <View style={styles.metaPill}>
                  <Text style={styles.metaLabel}>Next Step</Text>
                  <Text style={styles.metaValue}>Confirm or dispute</Text>
                </View>
              </View>
            </AnimatedCardFrame>

            <TouchableOpacity
              style={styles.proofCard}
              onPress={() => setProofModalVisible(true)}
              activeOpacity={0.9}
              disabled={!displaySettlement.proofImage}
            >
              {displaySettlement.proofImage ? (
                <Image
                  source={{ uri: displaySettlement.proofImage }}
                  style={styles.proofImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.proofPlaceholder}>
                  <MaterialIcons
                    name="receipt-long"
                    size={52}
                    color={colors.TEXT_SECONDARY}
                  />
                  <Text style={styles.proofPlaceholderText}>
                    Payment screenshot unavailable
                  </Text>
                </View>
              )}

              <View style={styles.proofShade} />

              <View style={styles.proofTopRow}>
                <Text style={styles.proofLabel}>PAYMENT SCREENSHOT</Text>
                <View style={styles.openPill}>
                  <MaterialIcons
                    name="fullscreen"
                    size={16}
                    color={colors.PRIMARY_CONTAINER}
                  />
                  <Text style={styles.openPillText}>OPEN</Text>
                </View>
              </View>

              <View style={styles.proofFooter}>
                <Text style={styles.proofFooterTitle}>Tap to inspect proof closely</Text>
                <Text style={styles.proofFooterSub}>
                  The preview now opens in the center with a dedicated close button.
                </Text>
              </View>
            </TouchableOpacity>

            <AnimatedCardFrame style={styles.senderCard} glowVariant="cool">
              <View style={styles.senderHeader}>
                <Text style={styles.senderHeaderText}>PAYMENT SENT BY</Text>
                <MaterialIcons
                  name="account-circle"
                  size={18}
                  color={colors.PRIMARY_CONTAINER}
                />
              </View>

              <View style={styles.senderRow}>
                <View style={styles.senderLeft}>
                  {payer.profilePhoto ? (
                    <Image
                      source={{ uri: payer.profilePhoto }}
                      style={styles.avatar}
                    />
                  ) : (
                    <View style={[styles.avatar, styles.avatarFallback]}>
                      <Text style={styles.avatarInitials}>{getInitials(payer.name)}</Text>
                    </View>
                  )}
                  <View style={styles.senderTextWrap}>
                    <Text style={styles.senderLabel}>Sender</Text>
                    <Text style={styles.senderName} numberOfLines={1}>
                      {payer.name || 'Unknown'}
                    </Text>
                  </View>
                </View>
              </View>
            </AnimatedCardFrame>

            <View style={styles.noticeCard}>
              <MaterialIcons
                name="info-outline"
                size={18}
                color={colors.PRIMARY_CONTAINER}
              />
              <Text style={styles.noticeText}>
                Only confirm if you have already received the money in your bank account.
                Confirmed payments cannot be reversed.
              </Text>
            </View>
          </ScrollView>

          <View
            style={[
              styles.footer,
              {
                paddingBottom: Math.max(insets.bottom, 18),
              },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.confirmButton,
                isSubmitting && styles.buttonDisabled,
              ]}
              onPress={handleConfirm}
              activeOpacity={0.88}
              disabled={isSubmitting}
            >
              {isConfirming ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <MaterialIcons name="check-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.confirmButtonText}>Confirm Received</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.disputeButton,
                isSubmitting && styles.buttonDisabled,
              ]}
              onPress={handleDispute}
              activeOpacity={0.82}
              disabled={isSubmitting}
            >
              {isDisputing ? (
                <ActivityIndicator color={colors.DUES_OWE} size="small" />
              ) : (
                <>
                  <MaterialIcons name="report" size={20} color={colors.DUES_OWE} />
                  <Text style={styles.disputeButtonText}>Dispute This Proof</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ImagePreviewModal
        visible={proofModalVisible}
        imageUri={displaySettlement.proofImage}
        onClose={() => setProofModalVisible(false)}
        title={`Payment proof from ${payer.name || 'sender'}`}
        emptyLabel="No payment proof image available"
      />
    </>
  );
};

const makeStyles = (C) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.SURFACE_CONTAINER_LOWEST,
  },
  glowTop: {
    position: 'absolute',
    top: 42,
    right: -42,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(79, 70, 229, 0.10)',
  },
  glowBottom: {
    position: 'absolute',
    bottom: 84,
    left: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: C.OUTLINE_VARIANT_20,
  },
  headerCopy: {
    flex: 1,
    paddingRight: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 11,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  headerTitle: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.EXTRA_BOLD,
    color: C.TEXT_PRIMARY,
    marginTop: 10,
  },
  headerSubtitle: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    marginTop: 6,
    lineHeight: 21,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 28,
    padding: 22,
    marginBottom: 18,
    overflow: 'hidden',
  },
  heroOrb: {
    position: 'absolute',
    top: -24,
    right: -20,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(79, 70, 229, 0.12)',
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroLeft: {
    flex: 1,
  },
  amountLabel: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_SECONDARY,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 10,
  },
  amountRupee: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 24,
    color: C.PRIMARY_CONTAINER,
    marginRight: 6,
    marginBottom: 5,
  },
  amountValue: {
    fontFamily: FONT_FAMILY.EXTRA_BOLD,
    fontSize: 38,
    color: C.TEXT_PRIMARY,
    flexShrink: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(79, 70, 229, 0.10)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.PRIMARY_CONTAINER,
  },
  statusText: {
    ...TYPOGRAPHY.LABEL_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: 0.8,
  },
  noteChip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 18,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    marginTop: 18,
  },
  noteText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_PRIMARY,
    flex: 1,
    lineHeight: 21,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: C.OUTLINE_VARIANT_20,
  },
  metaPill: {
    flex: 1,
  },
  metaLabel: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  metaValue: {
    ...TYPOGRAPHY.TITLE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginTop: 4,
  },
  metaDivider: {
    width: 1,
    height: 34,
    backgroundColor: C.OUTLINE_VARIANT_20,
    marginHorizontal: 16,
  },
  proofCard: {
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: C.SURFACE,
    marginBottom: 18,
    minHeight: 290,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
  },
  proofImage: {
    width: '100%',
    height: 290,
  },
  proofPlaceholder: {
    height: 290,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    gap: 10,
  },
  proofPlaceholderText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
  proofShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 12, 24, 0.18)',
  },
  proofTopRow: {
    position: 'absolute',
    top: 18,
    left: 18,
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  proofLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 11,
    color: '#FFFFFF',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  openPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  openPillText: {
    ...TYPOGRAPHY.LABEL_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },
  proofFooter: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 18,
  },
  proofFooterTitle: {
    ...TYPOGRAPHY.TITLE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: '#FFFFFF',
  },
  proofFooterSub: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: 'rgba(255, 255, 255, 0.82)',
    marginTop: 4,
    lineHeight: 20,
  },
  senderCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 24,
    padding: 20,
    marginBottom: 18,
  },
  senderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  senderHeaderText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: C.PRIMARY_CONTAINER,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  senderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.PRIMARY_CONTAINER,
  },
  avatarInitials: {
    ...TYPOGRAPHY.TITLE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: '#FFFFFF',
  },
  senderTextWrap: {
    flex: 1,
    marginLeft: 14,
  },
  senderLabel: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
  senderName: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginTop: 4,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 18,
    borderRadius: 20,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
  },
  noticeText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_PRIMARY,
    flex: 1,
    lineHeight: 21,
  },
  footer: {
    paddingTop: 16,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: C.OUTLINE_VARIANT_20,
    backgroundColor: C.SURFACE_CONTAINER_LOWEST,
  },
  confirmButton: {
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: C.PRIMARY_CONTAINER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  confirmButtonText: {
    ...TYPOGRAPHY.TITLE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: '#FFFFFF',
  },
  disputeButton: {
    minHeight: 54,
    borderRadius: 18,
    marginTop: 12,
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  disputeButtonText: {
    ...TYPOGRAPHY.TITLE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.DUES_OWE,
  },
  buttonDisabled: {
    opacity: 0.72,
  },
});

export default PaymentConfirmationSheet;
