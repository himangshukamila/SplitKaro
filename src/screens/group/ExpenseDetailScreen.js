import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import { getActivity } from '../../services/userService';
import useAuthStore from '../../store/authStore';
import useGroupStore from '../../store/groupStore';
import useTheme from '../../hooks/useTheme';
import PaymentProofSheet from '../../components/PaymentProofSheet';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';
import ImagePreviewModal from '../../components/ImagePreviewModal';
import * as settlementService from '../../services/settlementService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const formatCurrency = (num) => {
  if (!num || isNaN(num)) return '0.00';
  return Number(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

const ExpenseDetailScreen = ({ navigation, route }) => {
  const { expenseId, groupId } = route.params || {};

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [proofModalVisible, setProofModalVisible] = useState(false);
  const [showPaymentProof, setShowPaymentProof] = useState(false);
  const [settlementActivities, setSettlementActivities] = useState([]);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const currentUserId = useAuthStore((s) => s.user?._id);
  const expense = useGroupStore((s) => s.activeExpense);
  const balances = useGroupStore((s) => s.balances);
  const fetchExpenseDetail = useGroupStore((s) => s.fetchExpenseDetail);
  const fetchBalances = useGroupStore((s) => s.fetchBalances);

  const payerId = expense?.paidBy?._id || null;
  const isPayer = payerId === currentUserId;
  const payerName = expense?.paidBy?.name || '';
  const currentUserInSplit = expense?.splitBetween?.some(
    (member) => member._id === currentUserId,
  );

  const loadSettlementActivity = useCallback(async () => {
    if (!groupId || !currentUserId) {
      setSettlementActivities([]);
      return [];
    }

    try {
      const result = await getActivity({ limit: 200 });
      const nextActivities = (result.data.activities || []).filter((activity) => {
        const activityGroupId = activity.group?._id || activity.groupId;
        return activityGroupId === groupId;
      });

      setSettlementActivities(nextActivities);
      return nextActivities;
    } catch {
      setSettlementActivities([]);
      return [];
    }
  }, [currentUserId, groupId]);

  const loadScreenData = useCallback(async (showLoader = false) => {
    if (!groupId || !expenseId) return;

    if (showLoader) {
      setIsLoading(true);
    }

    try {
      await Promise.all([
        fetchExpenseDetail(groupId, expenseId),
        fetchBalances(groupId),
      ]);
    } finally {
      if (showLoader) {
        setIsLoading(false);
      }
    }
  }, [expenseId, fetchBalances, fetchExpenseDetail, groupId]);

  useEffect(() => {
    loadScreenData(true).catch(() => {});
  }, [loadScreenData]);

  useEffect(() => {
    if (!expense?._id) return;
    loadSettlementActivity();
  }, [expense?._id, loadSettlementActivity]);

  useFocusEffect(
    useCallback(() => {
      loadScreenData().catch(() => {});
      loadSettlementActivity().catch(() => {});
    }, [loadScreenData, loadSettlementActivity]),
  );

  const balanceMap = useMemo(
    () => new Map(balances.map((item) => [item.userId, item])),
    [balances],
  );

  const balanceAgainstPayer = useMemo(() => {
    if (!payerId || isPayer) {
      return null;
    }

    return balanceMap.get(payerId) || { userId: payerId, amount: 0, direction: 'settled' };
  }, [balanceMap, isPayer, payerId]);

  const pendingSettlementToPayer = useMemo(() => {
    if (!payerId) return null;

    return settlementActivities.find((activity) => (
      activity.status === 'pending_confirmation' &&
      activity.paidBy?._id === currentUserId &&
      activity.paidTo?._id === payerId
    )) || null;
  }, [currentUserId, payerId, settlementActivities]);

  const incomingPendingByMemberId = useMemo(() => {
    const nextMap = new Map();

    settlementActivities.forEach((activity) => {
      if (
        activity.status === 'pending_confirmation' &&
        activity.paidTo?._id === currentUserId &&
        activity.paidBy?._id
      ) {
        nextMap.set(activity.paidBy._id, activity);
      }
    });

    return nextMap;
  }, [currentUserId, settlementActivities]);

  const currentAmountDueToPayer =
    balanceAgainstPayer?.direction === 'you_owe'
      ? Number(balanceAgainstPayer.amount || 0)
      : 0;

  const settlementAmount =
    currentAmountDueToPayer > 0
      ? currentAmountDueToPayer
      : Number(pendingSettlementToPayer?.amount || 0);

  const hasPendingSettlement = !!pendingSettlementToPayer;
  const viewerNeedsToPay = !isPayer && currentUserInSplit && currentAmountDueToPayer > 0;
  const shouldShowPayBar =
    !isPayer && currentUserInSplit && (viewerNeedsToPay || hasPendingSettlement);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadScreenData(),
        loadSettlementActivity(),
      ]);
    } catch {
      // Silently fail
    } finally {
      setRefreshing(false);
    }
  }, [loadScreenData, loadSettlementActivity]);

  const handlePayNow = () => {
    if (hasPendingSettlement) return;
    setShowPaymentProof(true);
  };

  const handlePaymentProofSubmit = async ({ proofImage, note, amount }) => {
    try {
      await settlementService.submitSettlement(groupId, {
        paidTo: payerId,
        amount: amount || settlementAmount,
        proofImage,
        note,
      });
      await Promise.all([
        fetchBalances(groupId).catch(() => {}),
        loadSettlementActivity(),
      ]);
    } catch (err) {
      const serverMsg = err?.response?.data?.error?.message;
      throw new Error(serverMsg || 'Could not submit payment. Please try again.');
    }
  };

  const handleShare = () => {
    // TODO: share expense details
  };

  const getMemberStatusMeta = useCallback((member) => {
    const memberId = member._id;

    if (memberId === payerId) {
      return {
        statusText: 'SETTLED',
        statusColor: colors.DUES_OWED,
        subLabel: `Paid ₹${formatCurrency(expense.amount)}`,
      };
    }

    if (isPayer) {
      const incomingPending = incomingPendingByMemberId.get(memberId);
      const memberBalance = balanceMap.get(memberId);
      const memberStillOwes =
        memberBalance?.direction === 'they_owe' && Number(memberBalance.amount || 0) > 0;

      if (incomingPending) {
        return {
          statusText: 'TO CONFIRM',
          statusColor: '#D97706',
          subLabel: 'Payment proof submitted. Review it in dues.',
        };
      }

      if (memberStillOwes) {
        return {
          statusText: 'PENDING',
          statusColor: colors.PRIMARY_CONTAINER,
          subLabel: `Still owes ${payerName}`,
        };
      }

      return {
        statusText: 'SETTLED',
        statusColor: colors.DUES_OWED,
        subLabel: 'No payment pending from this member.',
      };
    }

    if (memberId === currentUserId) {
      if (hasPendingSettlement) {
        return {
          statusText: 'AWAITING CONFIRMATION',
          statusColor: '#D97706',
          subLabel: `Proof sent to ${payerName}. Waiting for review.`,
        };
      }

      if (viewerNeedsToPay) {
        return {
          statusText: 'PENDING',
          statusColor: colors.PRIMARY_CONTAINER,
          subLabel: `You still owe ${payerName}.`,
        };
      }

      return {
        statusText: 'SETTLED',
        statusColor: colors.DUES_OWED,
        subLabel: 'Your payment is settled.',
      };
    }

    return {
      statusText: 'SHARE ADDED',
      statusColor: colors.TEXT_SECONDARY,
      subLabel: 'Included in this expense split.',
    };
  }, [
    balanceMap,
    colors.DUES_OWED,
    colors.PRIMARY_CONTAINER,
    colors.TEXT_SECONDARY,
    currentUserId,
    expense?.amount,
    hasPendingSettlement,
    incomingPendingByMemberId,
    isPayer,
    payerId,
    payerName,
    viewerNeedsToPay,
  ]);

  const renderSplitItem = (member, index) => {
    const isCurrentUser = member._id === currentUserId;
    const displayName = isCurrentUser
      ? `${member.name} (You)`
      : member.name;

    // Alternating backgrounds
    const bgColor =
      index % 2 === 0
        ? colors.SURFACE
        : colors.SURFACE_CONTAINER_LOW;

    const { statusText, statusColor, subLabel } = getMemberStatusMeta(member);

    return (
      <View
        key={member._id}
        style={[styles.splitItem, { backgroundColor: bgColor }]}
      >
        <View style={styles.splitItemLeft}>
          <View style={styles.splitAvatar}>
            {member.profilePhoto ? (
              <Image
                source={{ uri: member.profilePhoto }}
                style={styles.splitAvatarImage}
              />
            ) : (
              <View style={styles.splitAvatarPlaceholder}>
                <MaterialIcons
                  name="person"
                  size={20}
                  color={colors.TEXT_SECONDARY}
                />
              </View>
            )}
          </View>
          <View>
            <Text style={styles.splitName}>{displayName}</Text>
            <Text style={styles.splitSub}>{subLabel}</Text>
          </View>
        </View>
        <View style={styles.splitItemRight}>
          <Text style={styles.splitAmount}>
            ₹{formatCurrency(expense.perPersonShare)}
          </Text>
          <Text style={[styles.splitStatus, { color: statusColor }]}>
            {statusText}
          </Text>
        </View>
      </View>
    );
  };

  if (isLoading || !expense) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.PRIMARY_CONTAINER} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.headerBar}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <MaterialIcons
              name="arrow-back"
              size={24}
              color={colors.TEXT_PRIMARY}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Expense Detail</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            onPress={handleShare}
            style={styles.headerIconButton}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <MaterialIcons name="share" size={22} color={colors.OUTLINE} />
          </TouchableOpacity>
          <View style={styles.headerAvatar}>
            {/* TODO: current user avatar */}
            <View style={styles.headerAvatarPlaceholder}>
              <MaterialIcons
                name="person"
                size={16}
                color={colors.TEXT_SECONDARY}
              />
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          shouldShowPayBar && { paddingBottom: 120 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.PRIMARY_CONTAINER}
          />
        }
      >
        {/* Hero Section */}
        <View style={styles.heroSection}>
          {/* Payer Avatar */}
          <View style={styles.payerAvatarWrap}>
            {expense.paidBy.profilePhoto ? (
              <Image
                source={{ uri: expense.paidBy.profilePhoto }}
                style={styles.payerAvatarImage}
              />
            ) : (
              <View style={styles.payerAvatarPlaceholder}>
                <MaterialIcons
                  name="person"
                  size={40}
                  color={colors.OUTLINE}
                />
              </View>
            )}
          </View>

          <Text style={styles.payerLabel}>
            {payerName} paid for
          </Text>
          <Text style={styles.expenseDescription}>
            {expense.description}
          </Text>

          {/* Amount */}
          <View style={styles.amountRow}>
            <Text style={styles.amountRupee}>₹</Text>
            <Text style={styles.amountValue}>
              {formatCurrency(expense.amount)}
            </Text>
          </View>
        </View>

        {/* Date & Time Bento */}
        <View style={styles.bentoRow}>
          <AnimatedCardFrame style={styles.bentoCard} glowVariant="primary">
            <MaterialIcons
              name="calendar-today"
              size={24}
              color={colors.PRIMARY_CONTAINER}
            />
            <View style={styles.bentoBottom}>
              <Text style={styles.bentoLabel}>DATE</Text>
              <Text style={styles.bentoValue}>
                {formatDate(expense.createdAt)}
              </Text>
            </View>
          </AnimatedCardFrame>
          <AnimatedCardFrame style={styles.bentoCard} glowVariant="cool">
            <MaterialIcons
              name="schedule"
              size={24}
              color={colors.PRIMARY_CONTAINER}
            />
            <View style={styles.bentoBottom}>
              <Text style={styles.bentoLabel}>TIME</Text>
              <Text style={styles.bentoValue}>
                {formatTime(expense.createdAt)}
              </Text>
            </View>
          </AnimatedCardFrame>
        </View>

        {/* Proof Image */}
        <AnimatedCardFrame
          style={styles.proofCard}
          activeOpacity={0.85}
          glowVariant="warm"
          onPress={() => setProofModalVisible(true)}
        >
          {expense.proofImage ? (
            <Image
              source={{ uri: expense.proofImage }}
              style={styles.proofImage}
            />
          ) : (
            <View style={styles.proofPlaceholder}>
              <MaterialIcons
                name="receipt-long"
                size={40}
                color="rgba(255,255,255,0.6)"
              />
            </View>
          )}
          {/* Overlay */}
          <View style={styles.proofOverlay}>
            <MaterialIcons name="zoom-in" size={28} color="#FFFFFF" />
            <Text style={styles.proofOverlayText}>View Receipt Proof</Text>
          </View>
        </AnimatedCardFrame>

        {/* Split Breakdown */}
        <View style={styles.splitSection}>
          <View style={styles.splitHeader}>
            <Text style={styles.splitHeading}>Split Breakdown</Text>
            <Text style={styles.splitCount}>
              {expense.splitBetween.length} People
            </Text>
          </View>
          <View style={styles.splitList}>
            {expense.splitBetween.map((member, index) =>
              renderSplitItem(member, index),
            )}
          </View>
        </View>
      </ScrollView>

      {/* Bottom Pay Now Bar */}
      {shouldShowPayBar && (
        <View style={styles.payBar}>
          <View style={styles.payBarInner}>
            <View style={styles.payBarLeft}>
              <Text style={styles.payBarLabel}>
                {hasPendingSettlement
                  ? `PAYMENT SENT TO ${payerName.toUpperCase()}`
                  : `YOU WILL GIVE ${payerName.toUpperCase()}`}
              </Text>
              <View style={styles.payBarAmountRow}>
                <Text style={styles.payBarRupee}>₹</Text>
                <Text style={styles.payBarAmount}>
                  {formatCurrency(settlementAmount)}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[
                styles.payNowButton,
                hasPendingSettlement && styles.payNowButtonDisabled,
              ]}
              onPress={handlePayNow}
              activeOpacity={hasPendingSettlement ? 1 : 0.85}
              disabled={hasPendingSettlement}
            >
              <Text style={styles.payNowText}>
                {hasPendingSettlement ? 'Submitted' : 'Pay Now'}
              </Text>
              <MaterialIcons
                name={hasPendingSettlement ? 'schedule' : 'arrow-forward'}
                size={18}
                color={colors.TEXT_ON_PRIMARY}
              />
            </TouchableOpacity>
          </View>
          {hasPendingSettlement ? (
            <Text style={styles.payPendingHint}>
              Payment proof already sent. Waiting for {payerName} to confirm this settlement.
            </Text>
          ) : viewerNeedsToPay ? (
            <Text style={styles.payPendingHint}>
              This uses your live net balance with {payerName}, so it stays correct even after other expenses.
            </Text>
          ) : null}
        </View>
      )}

      <ImagePreviewModal
        visible={proofModalVisible}
        imageUri={expense.proofImage}
        onClose={() => setProofModalVisible(false)}
        title={`Proof for ${expense.description || 'this expense'}`}
        emptyLabel="No proof image available"
      />

      {/* Payment Proof Default Flow */}
      <PaymentProofSheet
        isVisible={showPaymentProof}
        onClose={() => setShowPaymentProof(false)}
        onSubmit={handlePaymentProofSubmit}
        amount={settlementAmount || 0}
        payeeName={payerName}
      />
    </SafeAreaView>
  );
};

const makeStyles = (C) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.BACKGROUND,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Header
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    height: 64,
    backgroundColor: C.GLASS.NAV_OVERLAY.backgroundColor,
    shadowColor: '#1B1F3B',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    padding: 8,
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
  },
  headerAvatarPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Scroll
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 48,
  },

  // Hero
  heroSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  payerAvatarWrap: {
    width: 80,
    height: 80,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(226, 223, 255, 0.5)',
    borderWidth: 2,
    borderColor: C.SURFACE,
    marginBottom: 16,
    shadowColor: 'rgba(79, 70, 229, 0.15)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  payerAvatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  payerAvatarPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(226, 223, 255, 0.6)',
  },
  payerLabel: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginBottom: 4,
  },
  expenseDescription: {
    ...TYPOGRAPHY.HEADLINE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
    textAlign: 'center',
    marginBottom: 24,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  amountRupee: {
    fontSize: 24,
    fontFamily: FONT_FAMILY.REGULAR,
    color: C.TEXT_SECONDARY,
  },
  amountValue: {
    fontSize: 48,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
    letterSpacing: -2,
  },

  // Bento Cards
  bentoRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  bentoCard: {
    flex: 1,
    height: 128,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 16,
    padding: 20,
    justifyContent: 'space-between',
  },
  bentoBottom: {},
  bentoLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.TEXT_SECONDARY,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  bentoValue: {
    ...TYPOGRAPHY.BODY_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },

  // Proof Image
  proofCard: {
    height: 192,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 40,
    backgroundColor: '#374151',
  },
  proofImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  proofPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4B5563',
  },
  proofOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  proofOverlayText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },

  // Split Breakdown
  splitSection: {
    marginBottom: 24,
  },
  splitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  splitHeading: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  splitCount: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
  splitList: {
    gap: 16,
  },
  splitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
  },
  splitItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  splitAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
  },
  splitAvatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  splitAvatarPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  splitName: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  splitSub: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
  },
  splitItemRight: {
    alignItems: 'flex-end',
  },
  splitAmount: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  splitStatus: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 2,
  },

  // Pay Now Bar
  payBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
  },
  payBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.GLASS.FLOATING.backgroundColor,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.1,
    shadowRadius: 50,
    elevation: 16,
  },
  payBarLeft: {
    paddingLeft: 8,
  },
  payBarLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.TEXT_SECONDARY,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  payBarAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  payBarRupee: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 14,
    color: C.TEXT_SECONDARY,
  },
  payBarAmount: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 20,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
  },
  payNowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.PRIMARY_CONTAINER,
    paddingHorizontal: 24,
    height: 48,
    borderRadius: 16,
  },
  payNowButtonDisabled: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
  },
  payNowText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 16,
    color: C.TEXT_ON_PRIMARY,
  },
  payPendingHint: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    marginTop: 10,
    textAlign: 'center',
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: SCREEN_WIDTH - 32,
    height: SCREEN_WIDTH - 32,
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  modalPlaceholder: {
    flex: 1,
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  modalPlaceholderText: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.OUTLINE,
  },
  modalCloseButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ExpenseDetailScreen;
