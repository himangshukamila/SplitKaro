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
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useGroupStore from '../store/groupStore';
import useTheme from '../hooks/useTheme';
import { getActivity } from '../services/userService';
import { confirmSettlement, disputeSettlement } from '../services/settlementService';
import PaymentConfirmationSheet from './PaymentConfirmationSheet';

const formatCurrency = (num) => {
  if (!num || isNaN(num)) return '0';
  return Number(Math.abs(num)).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

const DuesTab = ({
  groupId,
  members = [],
  currentUserId,
  onOpenDueDetail,
  onPayAllDues,
  initialSettlementId = null,
  onInitialSettlementHandled,
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Map of payer userId → ARRAY of pending-confirmation settlements (incoming, this group).
  // Multiple pending settlements from one payer are kept so the receiver can confirm
  // each one individually via a list picker.
  const [pendingByPayerId, setPendingByPayerId] = useState({});
  // Map of payee userId → ARRAY of pending outgoing settlements (I paid, waiting on them).
  // Used to block re-submit (server's SETTLEMENT_PENDING 409).
  const [pendingByPayeeId, setPendingByPayeeId] = useState({});
  // Currently open confirmation sheet (null = closed)
  const [activeConfirmation, setActiveConfirmation] = useState(null);

  const storeBalances = useGroupStore((s) => s.balances);
  const fetchBalances = useGroupStore((s) => s.fetchBalances);

  const findSettlementActivity = useCallback(async (settlementId) => {
    if (!settlementId) return null;

    try {
      const result = await getActivity({ limit: 200 });
      return (result.data.activities || []).find((activity) => activity._id === settlementId) || null;
    } catch {
      return null;
    }
  }, []);

  // Load pending settlements for this group:
  //   incoming (type === 'received') → they paid me, I need to confirm
  //   outgoing (type === 'sent')     → I paid them, awaiting their confirmation
  const loadPendingSettlements = useCallback(async () => {
    try {
      const result = await getActivity({ limit: 100 });
      const incoming = {};
      const outgoing = {};
      (result.data.activities || []).forEach((a) => {
        const inGroup = a.group?._id === groupId || a.groupId === groupId;
        if (!inGroup || a.status !== 'pending_confirmation') return;

        if (a.type === 'received') {
          const payerId = a.paidBy?._id;
          if (payerId) {
            if (!incoming[payerId]) incoming[payerId] = [];
            incoming[payerId].push(a);
          }
        } else if (a.type === 'sent') {
          const payeeId = a.paidTo?._id;
          if (payeeId) {
            if (!outgoing[payeeId]) outgoing[payeeId] = [];
            outgoing[payeeId].push(a);
          }
        }
      });
      // Sort each bucket newest-first so the picker shows latest proof on top
      const sortDesc = (a, b) =>
        new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      Object.keys(incoming).forEach((k) => incoming[k].sort(sortDesc));
      Object.keys(outgoing).forEach((k) => outgoing[k].sort(sortDesc));
      setPendingByPayerId(incoming);
      setPendingByPayeeId(outgoing);
      return { incoming, outgoing };
    } catch {
      setPendingByPayerId({});
      setPendingByPayeeId({});
      return { incoming: {}, outgoing: {} };
    }
  }, [groupId]);

  // Fetch balances + pending settlements on mount — NEVER cached (section 16)
  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      await Promise.all([fetchBalances(groupId), loadPendingSettlements()]);
      setIsLoading(false);
    };
    if (groupId) load();
  }, [fetchBalances, groupId, loadPendingSettlements]);

  useEffect(() => {
    if (!initialSettlementId) return;

    const openInitialConfirmation = async () => {
      const { incoming } = await loadPendingSettlements();
      const matchingSettlement = Object.values(incoming)
        .flat()
        .find((settlement) => settlement._id === initialSettlementId);

      if (matchingSettlement) {
        setActiveConfirmation(matchingSettlement);
      } else {
        await fetchBalances(groupId).catch(() => {});

        const settlement = await findSettlementActivity(initialSettlementId);

        if (settlement?.status === 'confirmed') {
          Alert.alert(
            'Already settled',
            'This payment was already confirmed and the due has been settled.',
          );
        } else if (settlement?.status === 'disputed') {
          Alert.alert(
            'Payment disputed',
            'This payment was already disputed. The due is still pending.',
          );
        } else if (settlement?.status === 'pending_confirmation') {
          Alert.alert(
            'Still pending',
            'This payment is still waiting for confirmation.',
          );
        } else {
          Alert.alert(
            'No action needed',
            'This payment request is no longer available.',
          );
        }
      }

      onInitialSettlementHandled?.();
    };

    openInitialConfirmation();
  }, [
    fetchBalances,
    findSettlementActivity,
    groupId,
    initialSettlementId,
    loadPendingSettlements,
    onInitialSettlementHandled,
  ]);

  // Transform store balances to component format
  const balances = storeBalances.map((b) => ({
    userId: b.userId,
    name: b.name || 'Unknown',
    profilePhoto: b.profilePhoto || null,
    amount: b.direction === 'you_owe' ? -b.amount : b.direction === 'they_owe' ? b.amount : 0,
  }));

  // Compute total: negative = you owe overall, positive = you are owed overall
  const totalBalance = balances.reduce((sum, b) => sum + b.amount, 0);
  const youOweOverall = totalBalance < 0;
  const allSettled = balances.every((b) => b.amount === 0);
  // Only "you owe them" balances are payable from this side.
  // "They owe you" is settled by them via their own app + your confirmation flow.
  const payableDuesCount = balances.filter((b) => b.amount < 0).length;
  const hasPayableDues = payableDuesCount > 0;

  // Settlement progress for ring
  const totalMembers = balances.length;
  const settledMembers = balances.filter((b) => b.amount === 0).length;
  const progressPercent =
    totalMembers > 0 ? (settledMembers / totalMembers) * 100 : 0;

  // SVG ring calculations
  const RING_SIZE = 64;
  const RING_RADIUS = 40;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  const RING_OFFSET =
    RING_CIRCUMFERENCE - (progressPercent / 100) * RING_CIRCUMFERENCE;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchBalances(groupId), loadPendingSettlements()]);
    setRefreshing(false);
  }, [fetchBalances, groupId, loadPendingSettlements]);

  const handleConfirmIncoming = async () => {
    if (!activeConfirmation?._id) return;
    try {
      await confirmSettlement(activeConfirmation._id);
      setActiveConfirmation(null);
      // Balance cleared + pending entry removed on refetch
      await Promise.all([fetchBalances(groupId), loadPendingSettlements()]);
    } catch {
      Alert.alert('Could not confirm', 'Please try again in a moment.');
    }
  };

  const handleDisputeIncoming = async () => {
    if (!activeConfirmation?._id) return;
    try {
      await disputeSettlement(activeConfirmation._id);
      setActiveConfirmation(null);
      await Promise.all([fetchBalances(groupId), loadPendingSettlements()]);
    } catch {
      Alert.alert('Could not dispute', 'Please try again in a moment.');
    }
  };

  const handlePayAllDues = () => {
    if (!hasPayableDues) {
      Alert.alert(
        'Nothing to pay',
        "You don't owe anyone in this group right now.",
        [{ text: 'OK' }],
      );
      return;
    }
    onPayAllDues?.();
  };

  const handleDueCardPress = (balance) => {
    if (balance.amount === 0) return;
    // Only "you owe them" cards open the payment flow.
    if (balance.amount > 0) return;
    // Block re-submit when a settlement is already pending confirmation from them.
    if (pendingByPayeeId[balance.userId]?.length) {
      Alert.alert(
        'Already submitted',
        'You already sent a payment proof. Waiting for the other person to confirm.',
        [{ text: 'OK' }],
      );
      return;
    }
    onOpenDueDetail?.(balance.userId);
  };

  const getActionForBalance = (balance) => {
    if (balance.amount === 0) return { type: 'settled' };
    if (balance.amount < 0) {
      // You submitted proof already → show "Submitted" pill, not "Pay"
      if (pendingByPayeeId[balance.userId]?.length) {
        return { type: 'submitted', label: 'Submitted' };
      }
      return { type: 'pay', label: 'Pay' };
    }
    // They owe you — check if they've already submitted payment(s) awaiting your confirmation
    const incoming = pendingByPayerId[balance.userId];
    if (incoming?.length) {
      return {
        type: 'confirm',
        label: incoming.length > 1 ? `Confirm (${incoming.length})` : 'Confirm',
      };
    }
    return { type: 'awaiting', label: 'Awaiting' };
  };

  const renderBalanceCard = (balance, index) => {
    const isSettled = balance.amount === 0;
    const youOwe = balance.amount < 0;
    const action = getActionForBalance(balance);

    let subText = '';
    let subColor = colors.TEXT_SECONDARY;

    if (isSettled) {
      subText = 'Settled up';
      subColor = colors.TEXT_SECONDARY;
    } else if (youOwe) {
      subText = `You will give ₹${formatCurrency(balance.amount)}`;
      subColor = colors.DUES_OWE;
    } else {
      subText = `${balance.name.split(' ')[0]} will give you ₹${formatCurrency(balance.amount)}`;
      subColor = colors.PRIMARY_CONTAINER;
    }

    return (
      <TouchableOpacity
        key={balance.userId}
        style={[
          styles.dueCard,
          isSettled && styles.dueCardSettled,
        ]}
        onPress={() => handleDueCardPress(balance)}
        activeOpacity={isSettled ? 1 : 0.7}
      >
        <View style={styles.dueCardLeft}>
          <View style={styles.dueAvatar}>
            {balance.profilePhoto ? (
              <Image
                source={{ uri: balance.profilePhoto }}
                style={styles.dueAvatarImage}
              />
            ) : (
              <View style={styles.dueAvatarPlaceholder}>
                <MaterialIcons
                  name="person"
                  size={22}
                  color={isSettled ? colors.OUTLINE_VARIANT : colors.TEXT_SECONDARY}
                />
              </View>
            )}
          </View>
          <View style={styles.dueTextWrap}>
            <Text style={styles.dueName} numberOfLines={1}>
              {balance.name}
            </Text>
            <Text
              style={[styles.dueSub, { color: subColor }]}
              numberOfLines={2}
            >
              {subText}
            </Text>
          </View>
        </View>

        <View style={styles.dueCardRight}>
          {action.type === 'settled' ? (
            <MaterialIcons
              name="check-circle"
              size={24}
              color={colors.PRIMARY_CONTAINER}
            />
          ) : action.type === 'pay' ? (
            <TouchableOpacity
              style={styles.actionPayButton}
              onPress={() => handleDueCardPress(balance)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.actionPayLabel}>{action.label}</Text>
            </TouchableOpacity>
          ) : action.type === 'submitted' ? (
            // Outgoing pending — already sent proof, waiting on receiver's confirm
            <View style={styles.awaitingPill}>
              <MaterialIcons name="hourglass-top" size={14} color={colors.TEXT_SECONDARY} />
              <Text style={styles.awaitingLabel}>{action.label}</Text>
            </View>
          ) : action.type === 'confirm' ? (
            // They paid you and uploaded proof — you need to confirm or dispute
            <TouchableOpacity
              style={styles.actionConfirmButton}
              onPress={async () => {
                // Refresh pending list so we always open the LATEST pending
                // settlement — never a stale one from a previous fetch.
                const { incoming } = await loadPendingSettlements();
                const list = incoming[balance.userId] || [];
                if (!list.length) {
                  Alert.alert(
                    'Nothing to confirm',
                    'No pending payment from this person right now.',
                  );
                  return;
                }
                // list is sorted newest-first → [0] is the latest settlement
                setActiveConfirmation(list[0]);
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons name="verified" size={14} color="#FFFFFF" />
              <Text style={styles.actionConfirmLabel}>{action.label}</Text>
            </TouchableOpacity>
          ) : (
            // Awaiting — passive status pill, NOT a clickable settle button.
            // They owe you; settlement is initiated from their side.
            <View style={styles.awaitingPill}>
              <MaterialIcons name="schedule" size={14} color={colors.TEXT_SECONDARY} />
              <Text style={styles.awaitingLabel}>{action.label}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.PRIMARY_CONTAINER} />
      </View>
    );
  }

  // All Settled empty state
  if (allSettled && balances.length > 0) {
    return (
      <ScrollView
        contentContainerStyle={styles.emptyContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.PRIMARY_CONTAINER}
          />
        }
      >
        <View style={styles.emptyIconWrap}>
          <MaterialIcons
            name="check-circle"
            size={64}
            color="#10B981"
          />
        </View>
        <Text style={styles.emptyTitle}>All settled!</Text>
        <Text style={styles.emptySubtext}>
          No pending dues in this group. Everyone is square.
        </Text>
      </ScrollView>
    );
  }

  // No members / no balances
  if (balances.length === 0) {
    return (
      <ScrollView
        contentContainerStyle={styles.emptyContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.PRIMARY_CONTAINER}
          />
        }
      >
        <View style={styles.emptyIconWrap}>
          <MaterialIcons
            name="account-balance-wallet"
            size={48}
            color={colors.OUTLINE}
          />
        </View>
        <Text style={styles.emptyTitle}>No dues yet</Text>
        <Text style={styles.emptySubtext}>
          Submit an expense to start tracking balances.
        </Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.PRIMARY_CONTAINER}
        />
      }
    >
      {/* Summary Cards Row */}
      <View style={styles.summaryRow}>
        {/* Total Balance Card */}
        <View style={styles.totalCard}>
          {/* Decorative circle */}
          <View style={styles.totalDecorCircle} />
          <Text style={styles.totalLabel}>Total Balance</Text>
          <View style={styles.totalAmountRow}>
            <Text
              style={[
                styles.totalRupee,
                { color: youOweOverall ? colors.DUES_OWE : colors.DUES_OWED },
              ]}
            >
              ₹
            </Text>
            <Text
              style={[
                styles.totalAmount,
                { color: youOweOverall ? colors.DUES_OWE : colors.DUES_OWED },
              ]}
            >
              {formatCurrency(totalBalance)}
            </Text>
          </View>
          <Text
            style={[
              styles.totalSub,
              { color: youOweOverall ? 'rgba(220, 38, 38, 0.8)' : 'rgba(22, 163, 74, 0.8)' },
            ]}
          >
            {youOweOverall ? 'You will give overall' : 'You will get overall'}
          </Text>
        </View>

        {/* Settle Up Card */}
        <View style={styles.settleCard}>
          <View style={styles.settleIconRow}>
            <View style={styles.settleIconWrap}>
              <MaterialIcons
                name="account-balance-wallet"
                size={22}
                color={colors.PRIMARY_CONTAINER}
              />
            </View>
            <View>
              <Text style={styles.settleTitle}>Settle Up</Text>
              <Text style={styles.settleSub}>Clear all pending dues</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[
              styles.payAllButton,
              !hasPayableDues && styles.payAllButtonDisabled,
            ]}
            onPress={handlePayAllDues}
            activeOpacity={hasPayableDues ? 0.85 : 1}
          >
            <Text
              style={[
                styles.payAllButtonText,
                !hasPayableDues && styles.payAllButtonTextDisabled,
              ]}
            >
              {hasPayableDues ? 'Pay All Dues' : 'Nothing to pay'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Individual Breakup */}
      <Text style={styles.sectionLabel}>INDIVIDUAL BREAKUP</Text>
      <View style={styles.duesList}>
        {balances.map((balance, index) => renderBalanceCard(balance, index))}
      </View>

      {/* Progress Ring */}
      <View style={styles.progressCard}>
        <View style={styles.progressRing}>
          <Svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox="0 0 100 100"
            style={{ transform: [{ rotate: '-90deg' }] }}
          >
            <Circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="transparent"
              stroke={colors.SURFACE_CONTAINER_LOW}
              strokeWidth={1.5}
            />
            <Circle
              cx="50"
              cy="50"
              r={RING_RADIUS}
              fill="transparent"
              stroke={colors.PRIMARY_CONTAINER}
              strokeWidth={1.5}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_OFFSET}
              strokeLinecap="round"
            />
          </Svg>
        </View>
        <Text style={styles.progressText}>
          Group {Math.round(progressPercent)}% settled
        </Text>
      </View>

      {/* Payment Confirmation Sheet — key forces full remount per settlement
          so we never render stale settlement data from a previous selection */}
      <PaymentConfirmationSheet
        key={activeConfirmation?._id || 'none'}
        isVisible={!!activeConfirmation}
        onClose={() => setActiveConfirmation(null)}
        onConfirm={handleConfirmIncoming}
        onDispute={handleDisputeIncoming}
        settlement={activeConfirmation || {}}
      />
    </ScrollView>
  );
};

const makeStyles = (C) => StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 32,
  },

  summaryRow: {
    gap: 16,
    marginBottom: 40,
  },
  totalCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 16,
    padding: 24,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: 'rgba(27, 31, 59, 0.04)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 32,
    elevation: 4,
  },
  totalDecorCircle: {
    position: 'absolute',
    top: -32,
    right: -32,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(220, 38, 38, 0.05)',
  },
  totalLabel: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginBottom: 4,
  },
  totalAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  totalRupee: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 18,
  },
  totalAmount: {
    ...TYPOGRAPHY.HEADLINE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '700',
  },
  totalSub: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    marginTop: 8,
  },

  // Settle Card
  settleCard: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 16,
    padding: 24,
  },
  settleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  settleIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(79, 70, 229, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settleTitle: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
  },
  settleSub: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
  },
  payAllButton: {
    backgroundColor: C.PRIMARY_CONTAINER,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payAllButtonDisabled: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
  },
  payAllButtonText: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_ON_PRIMARY,
  },
  payAllButtonTextDisabled: {
    color: C.TEXT_SECONDARY,
  },

  // Section Label
  sectionLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    letterSpacing: 1.5,
    color: C.TEXT_SECONDARY,
    textTransform: 'uppercase',
    marginBottom: 16,
  },

  // Dues List
  duesList: {
    gap: 16,
  },
  dueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.SURFACE,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  dueCardSettled: {
    opacity: 0.6,
  },
  dueCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  dueTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  dueAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
  },
  dueAvatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  dueAvatarPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dueName: {
    ...TYPOGRAPHY.BODY_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  dueSub: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    marginTop: 2,
  },
  dueCardRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },

  // Action Buttons
  actionPayButton: {
    backgroundColor: C.PRIMARY_CONTAINER,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  actionPayLabel: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_ON_PRIMARY,
  },
  awaitingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
  },
  awaitingLabel: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 12,
    color: C.TEXT_SECONDARY,
    letterSpacing: -0.2,
  },
  // Action required — they paid, you need to verify
  actionConfirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F59E0B', // amber — signals attention needed
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  actionConfirmLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },

  // Progress Ring
  progressCard: {
    marginTop: 48,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: C.OUTLINE_VARIANT_40,
  },
  progressRing: {
    marginBottom: 16,
  },
  progressText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },

  // Empty States
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    paddingHorizontal: 32,
  },
  emptyIconWrap: {
    marginBottom: 16,
  },
  emptyTitle: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 8,
  },
  emptySubtext: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
  },
});

export default DuesTab;
