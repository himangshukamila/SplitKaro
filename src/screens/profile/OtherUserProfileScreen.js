import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  Modal,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import Svg, { Circle } from 'react-native-svg';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useAuthStore from '../../store/authStore';
import useTheme from '../../hooks/useTheme';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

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

const formatPhone = (phone) => {
  if (!phone) return '';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    const num = cleaned.slice(2);
    return `+91 ${num.slice(0, 5)} ${num.slice(5)}`;
  }
  return phone;
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now - d;
  const oneDay = 86400000;
  if (diff < oneDay) return 'Yesterday, ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const CATEGORY_ICONS = {
  food: 'restaurant',
  transport: 'directions-car',
  default: 'receipt',
};

const getCategoryIcon = (desc) => {
  if (!desc) return CATEGORY_ICONS.default;
  const d = desc.toLowerCase();
  if (d.includes('coffee') || d.includes('dinner') || d.includes('lunch') || d.includes('food'))
    return CATEGORY_ICONS.food;
  if (d.includes('uber') || d.includes('cab') || d.includes('taxi') || d.includes('auto'))
    return CATEGORY_ICONS.transport;
  return CATEGORY_ICONS.default;
};

const OtherUserProfileScreen = ({ navigation, route }) => {
  const userId = route?.params?.userId;
  const [refreshing, setRefreshing] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const user = useAuthStore((s) => s.viewedUser);
  const fetchUserById = useAuthStore((s) => s.fetchUserById);
  const clearViewedUser = useAuthStore((s) => s.clearViewedUser);

  // Fetch user profile on mount, clear on unmount
  useEffect(() => {
    if (userId) fetchUserById(userId).catch(() => {});
    return () => clearViewedUser();
  }, [clearViewedUser, fetchUserById, userId]);

  // Net balance: negative = you owe them, positive = they owe you, 0 = settled
  // TODO: compute from group balances when groupId is available
  const netBalance = 0;
  const settledPercent = 100;
  const lastSplitName = '';
  // TODO: wire up to real expense/settlement data between these two users
  const recentActivity = [];

  const youOwe = netBalance < 0;
  const theyOwe = netBalance > 0;
  const isSettled = netBalance === 0;
  const absBalance = Math.abs(netBalance);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchUserById(userId);
    } catch {
      // Silently fail
    } finally {
      setRefreshing(false);
    }
  };

  if (!user) return null;

  const handleCopyUpi = async () => {
    if (user.upiId) {
      await Clipboard.setStringAsync(user.upiId);
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 1500);
    }
  };

  const handleSettleUp = () => {
    // TODO: Open DueDetailSheet or navigate to settlement flow
  };

  // SVG ring
  const ringSize = 48;
  const strokeWidth = 1.5;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - settledPercent / 100);

  const balanceColor = youOwe ? colors.DUES_OWE : theyOwe ? colors.DUES_OWED : colors.TEXT_SECONDARY;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation?.goBack()}
          activeOpacity={0.7}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.TEXT_SECONDARY} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity style={styles.headerButton} activeOpacity={0.7}>
          <MaterialIcons name="more-vert" size={24} color={colors.TEXT_SECONDARY} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Identity Section */}
        <View style={styles.identitySection}>
          <View style={styles.avatarContainer}>
            {user.profilePhoto ? (
              <Image source={{ uri: user.profilePhoto }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitials}>
                  {getInitials(user.name)}
                </Text>
              </View>
            )}
            {/* Verified badge */}
            <View style={styles.verifiedBadge}>
              <MaterialIcons name="verified" size={14} color="#FFFFFF" />
            </View>
          </View>
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userPhone}>{formatPhone(user.phone)}</Text>
        </View>

        {/* UPI Card */}
        <AnimatedCardFrame style={styles.upiCard} glowVariant="primary">
          <View style={styles.upiLeft}>
            <View style={styles.upiIconWrap}>
              <MaterialIcons
                name="account-balance-wallet"
                size={24}
                color={colors.PRIMARY_CONTAINER}
              />
            </View>
            <View>
              <Text style={styles.upiLabel}>UPI ID</Text>
              <Text style={styles.upiValue}>{user.upiId || 'Not available'}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.copyButton}
            onPress={handleCopyUpi}
            activeOpacity={0.6}
          >
            <MaterialIcons
              name={copiedFeedback ? 'check' : 'content-copy'}
              size={20}
              color={copiedFeedback ? '#10B981' : colors.PRIMARY_CONTAINER}
            />
          </TouchableOpacity>
        </AnimatedCardFrame>

        {/* QR Section */}
        <AnimatedCardFrame
          style={styles.qrCard}
          onPress={() => setQrModalVisible(true)}
          activeOpacity={0.8}
          glowVariant="cool"
        >
          <View style={styles.qrCardHeader}>
            <Text style={styles.qrTitle}>Payment QR</Text>
            <MaterialIcons
              name="fullscreen"
              size={20}
              color={colors.PRIMARY_CONTAINER}
            />
          </View>
          <View style={styles.qrImageContainer}>
            {user.paymentQR ? (
              <Image
                source={{ uri: user.paymentQR }}
                style={styles.qrImage}
                resizeMode="contain"
              />
            ) : (
              <View style={styles.qrPlaceholder}>
                <MaterialIcons
                  name="qr-code-2"
                  size={80}
                  color={colors.TEXT_SECONDARY}
                />
              </View>
            )}
          </View>
          <Text style={styles.qrHint}>
            Tap to enlarge and let {user.name?.split(' ')[0]} scan for quick split settlements
          </Text>
        </AnimatedCardFrame>

        {/* Net Balance Card */}
        <AnimatedCardFrame
          style={styles.balanceCard}
          glowVariant={youOwe ? 'danger' : theyOwe ? 'success' : 'primary'}
        >
          {/* Decorative blob */}
          <View
            style={[
              styles.balanceBlob,
              { backgroundColor: youOwe ? 'rgba(254, 202, 202, 0.20)' : 'rgba(187, 247, 208, 0.20)' },
            ]}
          />

          <View style={styles.balanceContent}>
            {/* Header row */}
            <View style={styles.balanceHeaderRow}>
              <View>
                <View
                  style={[
                    styles.balanceBadge,
                    {
                      backgroundColor: youOwe
                        ? 'rgba(254, 202, 202, 0.30)'
                        : theyOwe
                        ? 'rgba(187, 247, 208, 0.30)'
                        : 'rgba(209, 213, 219, 0.30)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.balanceBadgeText,
                      { color: balanceColor },
                    ]}
                  >
                    {isSettled ? 'ALL SETTLED' : 'OUTSTANDING BALANCE'}
                  </Text>
                </View>

                {!isSettled && (
                  <Text style={styles.balanceSubtitle}>
                    {youOwe ? 'You will give' : theyOwe ? `${user.name?.split(' ')[0]} will give` : ''}{'\n'}
                    <Text style={styles.cardHeaderTitleBold}>
                      {youOwe ? user.name : 'you'}
                    </Text>
                  </Text>
                )}
              </View>

              {!isSettled && (
                <View style={styles.balanceAmountCol}>
                  <Text style={styles.balanceRupee}>₹</Text>
                  <Text style={[styles.balanceAmount, { color: balanceColor }]}>
                    {formatCurrency(absBalance)}
                  </Text>
                </View>
              )}
            </View>

            {/* Progress ring + last split */}
            {!isSettled && (
              <View style={styles.progressRow}>
                <View style={styles.progressRing}>
                  <Svg width={ringSize} height={ringSize}>
                    <Circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      stroke={colors.SURFACE_CONTAINER_HIGH}
                      strokeWidth={strokeWidth}
                      fill="transparent"
                    />
                    <Circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      stroke={balanceColor}
                      strokeWidth={strokeWidth}
                      fill="transparent"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                      rotation={-90}
                      origin={`${ringSize / 2}, ${ringSize / 2}`}
                    />
                  </Svg>
                </View>
                <View>
                  <Text style={styles.progressText}>
                    Last split:{' '}
                    <Text style={styles.progressTextBold}>{lastSplitName}</Text>
                  </Text>
                  <Text style={styles.progressText}>
                    Settled{' '}
                    <Text style={styles.progressTextBold}>{settledPercent}%</Text>{' '}
                    of total dues
                  </Text>
                </View>
              </View>
            )}

            {/* Settle Up Button */}
            {!isSettled && (
              <TouchableOpacity
                style={styles.settleButton}
                onPress={handleSettleUp}
                activeOpacity={0.85}
              >
                <MaterialIcons name="payments" size={20} color="#FFFFFF" />
                <Text style={styles.settleButtonText}>Settle Up Now</Text>
              </TouchableOpacity>
            )}

            {isSettled && (
              <View style={styles.settledRow}>
                <MaterialIcons name="check-circle" size={32} color={colors.DUES_OWED} />
                <Text style={styles.settledText}>All dues settled!</Text>
              </View>
            )}
          </View>
        </AnimatedCardFrame>

        {/* Recent Activity */}
        <View style={styles.activitySection}>
          <View style={styles.activityHeader}>
            <Text style={styles.activityTitle}>Recent Activity</Text>
            <TouchableOpacity activeOpacity={0.6}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {recentActivity.length === 0 ? (
            <Text style={styles.activityEmpty}>
              No shared activity yet.
            </Text>
          ) : (
            recentActivity.map((item) => (
              <View key={item._id} style={styles.activityRow}>
                <View style={styles.activityLeft}>
                  <View style={styles.activityIconWrap}>
                    <MaterialIcons
                      name={getCategoryIcon(item.description)}
                      size={20}
                      color={colors.TEXT_SECONDARY}
                    />
                  </View>
                  <View>
                    <Text style={styles.activityName}>{item.description}</Text>
                    <Text style={styles.activityDate}>
                      {formatDate(item.createdAt)}
                    </Text>
                  </View>
                </View>
                <View style={styles.activityRight}>
                  <Text style={styles.activityAmount}>
                    - ₹{formatCurrency(item.yourShare)}
                  </Text>
                  <Text style={styles.activityShareLabel}>YOUR SHARE</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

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
            {user.paymentQR ? (
              <Image
                source={{ uri: user.paymentQR }}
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
                  No QR code available
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.qrModalLabel}>{user.name}&apos;s Payment QR</Text>
        </View>
      </Modal>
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
    borderBottomWidth: 1,
    borderBottomColor: C.OUTLINE_VARIANT_20,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },

  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 120,
  },

  // Identity
  identitySection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 24,
  },
  avatar: {
    width: 128,
    height: 128,
    borderRadius: 32,
    overflow: 'hidden',
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
  avatarFallback: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 44,
    color: C.TEXT_SECONDARY,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -8,
    right: -8,
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  userName: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 30,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  userPhone: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    letterSpacing: 0.5,
  },

  // UPI Card
  upiCard: {
    backgroundColor: C.SURFACE,
    padding: 20,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    marginBottom: 16,
  },
  upiLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  upiIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(216, 218, 255, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 11,
    color: C.TEXT_SECONDARY,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  upiValue: {
    ...TYPOGRAPHY.LABEL_LG,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
  },
  copyButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(226, 223, 255, 0.50)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // QR Card
  qrCard: {
    backgroundColor: C.SURFACE,
    padding: 24,
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  qrCardHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  qrTitle: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_SECONDARY,
  },
  qrImageContainer: {
    padding: 16,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    marginBottom: 16,
  },
  qrImage: {
    width: 160,
    height: 160,
  },
  qrPlaceholder: {
    width: 160,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrHint: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    paddingHorizontal: 16,
  },

  // Balance Card
  balanceCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 32,
    padding: 32,
    marginBottom: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  balanceBlob: {
    position: 'absolute',
    top: -16,
    right: -16,
    width: 128,
    height: 128,
    borderRadius: 64,
  },
  balanceContent: {
    position: 'relative',
    zIndex: 1,
  },
  balanceHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 32,
  },
  balanceBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  balanceBadgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  balanceSubtitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    lineHeight: 26,
  },
  balanceSubtitleBold: {
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  balanceAmountCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  balanceRupee: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 18,
    color: C.TEXT_SECONDARY,
    marginRight: 2,
  },
  balanceAmount: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: -1.5,
  },

  // Progress
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 32,
  },
  progressRing: {},
  progressText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    lineHeight: 20,
  },
  progressTextBold: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
  },

  // Settle Button
  settleButton: {
    width: '100%',
    height: 56,
    backgroundColor: C.PRIMARY_CONTAINER,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  settleButtonText: {
    ...TYPOGRAPHY.LABEL_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },

  // Settled state
  settledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingTop: 8,
  },
  settledText: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.DUES_OWED,
  },

  // Activity
  activitySection: {
    marginBottom: 24,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  activityTitle: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.2,
  },
  viewAllText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  activityIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityName: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  activityDate: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    marginTop: 2,
  },
  activityRight: {
    alignItems: 'flex-end',
  },
  activityAmount: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.DUES_OWE,
  },
  activityShareLabel: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 10,
    color: C.TEXT_SECONDARY,
    letterSpacing: 0.3,
    marginTop: 2,
  },
  activityEmpty: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    paddingVertical: 16,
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

export default OtherUserProfileScreen;
