import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Modal,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { TouchableOpacity } from 'react-native-gesture-handler';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useTheme from '../hooks/useTheme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const formatCurrency = (num) => {
  if (!num || isNaN(num)) return '0';
  return Math.abs(Number(num)).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
};

// Category icon mapping
const CATEGORY_ICONS = {
  food: 'restaurant',
  travel: 'directions-car',
  transport: 'local-taxi',
  shopping: 'shopping-bag',
  entertainment: 'movie',
  utilities: 'bolt',
  rent: 'home',
  default: 'receipt',
};

const getCategoryIcon = (description) => {
  if (!description) return CATEGORY_ICONS.default;
  const desc = description.toLowerCase();
  if (desc.includes('dinner') || desc.includes('lunch') || desc.includes('food') || desc.includes('restaurant'))
    return CATEGORY_ICONS.food;
  if (desc.includes('uber') || desc.includes('cab') || desc.includes('taxi') || desc.includes('auto'))
    return CATEGORY_ICONS.transport;
  if (desc.includes('travel') || desc.includes('gas') || desc.includes('fuel') || desc.includes('petrol'))
    return CATEGORY_ICONS.travel;
  if (desc.includes('shop') || desc.includes('grocery') || desc.includes('rice') || desc.includes('soap'))
    return CATEGORY_ICONS.shopping;
  if (desc.includes('movie') || desc.includes('game'))
    return CATEGORY_ICONS.entertainment;
  if (desc.includes('electric') || desc.includes('water') || desc.includes('wifi') || desc.includes('bill'))
    return CATEGORY_ICONS.utilities;
  if (desc.includes('rent'))
    return CATEGORY_ICONS.rent;
  return CATEGORY_ICONS.default;
};

const DueDetailSheet = ({
  isVisible,
  onClose,
  otherUser = {},
  netAmount = 0,
  expenses = [],
  onPayPressed,
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const bottomSheetRef = useRef(null);
  const snapPoints = useMemo(() => ['85%'], []);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  const displayUser = otherUser || {};
  const displayExpenses = expenses || [];
  const displayAmount = Math.abs(netAmount || 0);

  const handleSheetChanges = useCallback(
    (index) => {
      if (index === -1) {
        onClose?.();
      }
    },
    [onClose],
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

  const handleCopyUpi = async () => {
    if (displayUser.upiId) {
      await Clipboard.setStringAsync(displayUser.upiId);
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 1500);
    }
  };

  const handlePayPress = () => {
    onPayPressed?.({
      otherUserId: displayUser._id,
      amount: displayAmount,
    });
  };

  if (!isVisible) return null;

  const showPayButton = displayAmount > 0;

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
      >
        <BottomSheetScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section */}
          <View style={styles.headerSection}>
            <View style={styles.headerRow}>
              {/* Avatar */}
              {displayUser.profilePhoto ? (
                <Image
                  source={{ uri: displayUser.profilePhoto }}
                  style={styles.avatar}
                />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarInitials}>
                    {getInitials(displayUser.name)}
                  </Text>
                </View>
              )}

              <View style={styles.headerText}>
                <Text style={styles.headerLabel}>Due Breakdown</Text>
                <Text style={styles.headerTitle}>
                  You will give {displayUser.name}{' '}
                  <Text style={styles.headerAmount}>
                    ₹{formatCurrency(displayAmount)}
                  </Text>
                </Text>
              </View>
            </View>
          </View>

          {/* Expense List */}
          <View style={styles.expenseList}>
            {displayExpenses.map((expense, index) => (
              <View
                key={expense._id || index}
                style={[
                  styles.expenseCard,
                  index % 2 === 0
                    ? styles.expenseCardEven
                    : styles.expenseCardOdd,
                ]}
              >
                <View style={styles.expenseLeft}>
                  <View style={styles.expenseIconWrap}>
                    <MaterialIcons
                      name={getCategoryIcon(expense.description)}
                      size={24}
                      color={colors.PRIMARY_CONTAINER}
                    />
                  </View>
                  <View style={styles.expenseInfo}>
                    <Text style={styles.expenseName} numberOfLines={1}>
                      {expense.description}
                    </Text>
                    <Text style={styles.expenseMeta}>
                      {formatDate(expense.createdAt)} • Shared expense
                    </Text>
                  </View>
                </View>
                <View style={styles.expenseRight}>
                  <Text style={styles.expenseAmount}>
                    ₹{formatCurrency(expense.yourShare)}
                  </Text>
                  <Text style={styles.expenseShareLabel}>YOUR SHARE</Text>
                </View>
              </View>
            ))}
          </View>

          {/* UPI Section */}
          <View style={styles.upiCard}>
            <View style={styles.upiRow}>
              <View style={styles.upiLeft}>
                {/* QR Thumbnail */}
                <TouchableOpacity
                  style={styles.qrThumb}
                  onPress={() => setQrModalVisible(true)}
                  activeOpacity={0.7}
                >
                  {displayUser.paymentQR ? (
                    <Image
                      source={{ uri: displayUser.paymentQR }}
                      style={styles.qrImage}
                      resizeMode="contain"
                    />
                  ) : (
                    <View style={styles.qrPlaceholder}>
                      <MaterialIcons
                        name="qr-code-2"
                        size={32}
                        color={colors.TEXT_SECONDARY}
                      />
                    </View>
                  )}
                </TouchableOpacity>

                <View style={styles.upiInfo}>
                  <Text style={styles.upiLabel}>
                    {displayUser.name?.split(' ')[0]?.toUpperCase()}'S UPI ID
                  </Text>
                  <View style={styles.upiIdRow}>
                    <Text style={styles.upiId} numberOfLines={1}>
                      {displayUser.upiId || 'Not available'}
                    </Text>
                    <TouchableOpacity
                      style={styles.copyButton}
                      onPress={handleCopyUpi}
                      activeOpacity={0.6}
                    >
                      <MaterialIcons
                        name={copiedFeedback ? 'check' : 'content-copy'}
                        size={18}
                        color={
                          copiedFeedback
                            ? '#10B981'
                            : colors.TEXT_SECONDARY
                        }
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Pay Button */}
          {showPayButton && (
            <TouchableOpacity
              style={styles.payButton}
              onPress={handlePayPress}
              activeOpacity={0.85}
            >
              <MaterialIcons name="check-circle" size={24} color="#FFFFFF" />
              <Text style={styles.payButtonText}>
                I have Paid ₹{formatCurrency(displayAmount)}
              </Text>
            </TouchableOpacity>
          )}
        </BottomSheetScrollView>
      </BottomSheet>

      {/* QR Fullscreen Modal */}
      <Modal
        visible={qrModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setQrModalVisible(false)}
      >
        <View style={styles.qrModalOverlay}>
          <TouchableOpacity
            style={styles.qrModalClose}
            onPress={() => setQrModalVisible(false)}
          >
            <MaterialIcons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.qrModalContent}>
            {displayUser.paymentQR ? (
              <Image
                source={{ uri: displayUser.paymentQR }}
                style={styles.qrModalImage}
                resizeMode="contain"
              />
            ) : (
              <View style={styles.qrModalPlaceholder}>
                <MaterialIcons
                  name="qr-code-2"
                  size={120}
                  color={colors.TEXT_SECONDARY}
                />
                <Text style={styles.qrModalPlaceholderText}>
                  QR code not available
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.qrModalLabel}>
            {displayUser.name}'s Payment QR
          </Text>
        </View>
      </Modal>
    </>
  );
};

const makeStyles = (C) => StyleSheet.create({
  sheetBackground: {
    backgroundColor: C.GLASS.FLOATING.backgroundColor,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  handleIndicator: {
    backgroundColor: '#CBD5E1',
    width: 48,
    height: 6,
    borderRadius: 3,
  },
  scrollContent: {
    paddingHorizontal: 32,
    paddingTop: 16,
    paddingBottom: 48,
  },

  // Header
  headerSection: {
    marginBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 20,
    overflow: 'hidden',
  },
  avatarFallback: {
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  avatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 22,
    color: '#FFFFFF',
  },
  headerText: {
    flex: 1,
  },
  headerLabel: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginBottom: 4,
  },
  headerTitle: {
    ...TYPOGRAPHY.HEADLINE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '800',
    color: C.TEXT_PRIMARY,
    lineHeight: 34,
  },
  headerAmount: {
    color: C.PRIMARY_CONTAINER,
  },

  // Expense List
  expenseList: {
    gap: 16,
    marginBottom: 40,
  },
  expenseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
  },
  expenseCardEven: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  expenseCardOdd: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  expenseLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
    marginRight: 12,
  },
  expenseIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expenseInfo: {
    flex: 1,
  },
  expenseName: {
    ...TYPOGRAPHY.LABEL_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 2,
  },
  expenseMeta: {
    ...TYPOGRAPHY.BODY_SM,
    fontSize: 13,
    color: C.TEXT_SECONDARY,
  },
  expenseRight: {
    alignItems: 'flex-end',
  },
  expenseAmount: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
  },
  expenseShareLabel: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 11,
    color: C.TEXT_SECONDARY,
    letterSpacing: 0.5,
    marginTop: 2,
  },

  // UPI Card
  upiCard: {
    backgroundColor: 'rgba(79, 70, 229, 0.05)',
    padding: 24,
    borderRadius: 24,
    marginBottom: 32,
  },
  upiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  upiLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  qrThumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  qrImage: {
    width: '100%',
    height: '100%',
  },
  qrPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiInfo: {
    flex: 1,
  },
  upiLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  upiIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  upiId: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: C.TEXT_PRIMARY,
    flex: 1,
  },
  copyButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Pay Button
  payButton: {
    width: '100%',
    height: 64,
    backgroundColor: C.PRIMARY_CONTAINER,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 8,
  },
  payButtonText: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 18,
    color: '#FFFFFF',
  },

  // QR Modal
  qrModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrModalClose: {
    position: 'absolute',
    top: 60,
    right: 24,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  qrModalContent: {
    width: SCREEN_WIDTH - 80,
    height: SCREEN_WIDTH - 80,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrModalImage: {
    width: '100%',
    height: '100%',
  },
  qrModalPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  qrModalPlaceholderText: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
  },
  qrModalLabel: {
    ...TYPOGRAPHY.LABEL_MD,
    color: '#FFFFFF',
    marginTop: 24,
    opacity: 0.7,
  },
});

export default DueDetailSheet;
