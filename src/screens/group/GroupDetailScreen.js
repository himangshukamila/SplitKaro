import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  RefreshControl,
  ActivityIndicator,
  Share,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useAuthStore from '../../store/authStore';
import useGroupStore from '../../store/groupStore';
import useTheme from '../../hooks/useTheme';
import SubmitExpenseSheet from '../../components/SubmitExpenseSheet';
import DuesTab from '../../components/DuesTab';
import DueDetailSheet from '../../components/DueDetailSheet';
import PaymentProofSheet from '../../components/PaymentProofSheet';
import PayAllDuesSheet from '../../components/PayAllDuesSheet';
import ErrorScreen from '../../components/ErrorScreen';
import NotificationBell from '../../components/NotificationBell';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';
import * as settlementService from '../../services/settlementService';

const formatCurrency = (amount) =>
  `₹${Math.abs(amount).toLocaleString('en-IN')}`;

const getCategoryIcon = (desc) => {
  if (!desc) return 'receipt';
  const d = desc.toLowerCase();
  if (d.includes('grocery') || d.includes('rice') || d.includes('vegetable')) return 'shopping-cart';
  if (d.includes('electric') || d.includes('bill') || d.includes('wifi')) return 'flash-on';
  if (d.includes('pizza') || d.includes('dinner') || d.includes('lunch') || d.includes('food')) return 'restaurant';
  if (d.includes('clean') || d.includes('house') || d.includes('rent')) return 'home';
  if (d.includes('cab') || d.includes('uber') || d.includes('auto')) return 'directions-car';
  return 'receipt';
};

const formatExpenseDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const days = Math.floor(diffMs / 86400000);
  if (days === 0) return 'TODAY';
  if (days === 1) return 'YESTERDAY';
  if (days < 7) return `${days} DAYS AGO`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).toUpperCase();
};

const EXPENSE_PAYER_FILTERS = [
  { key: 'all', label: 'All expenses' },
  { key: 'you', label: 'Paid by you' },
  { key: 'others', label: 'Paid by others' },
];

const EXPENSE_SORT_OPTIONS = [
  { key: 'latest', label: 'Latest first' },
  { key: 'oldest', label: 'Oldest first' },
  { key: 'highest', label: 'Highest amount' },
];

const GroupDetailScreen = ({ navigation, route }) => {
  const groupId = route?.params?.groupId;
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [showDuesTab, setShowDuesTab] = useState(false);
  const [showPayAllDuesSheet, setShowPayAllDuesSheet] = useState(false);
  const [dueDetailUser, setDueDetailUser] = useState(null);
  const [paymentFlowUser, setPaymentFlowUser] = useState(null);
  const [showPaymentProof, setShowPaymentProof] = useState(false);
  const [initialSettlementId, setInitialSettlementId] = useState(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [expensePayerFilter, setExpensePayerFilter] = useState('all');
  const [expenseSortOrder, setExpenseSortOrder] = useState('latest');

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const currentUserId = useAuthStore((s) => s.user?._id);
  const group = useGroupStore((s) => s.activeGroup);
  const expenses = useGroupStore((s) => s.expenses);
  const balances = useGroupStore((s) => s.balances);
  const fetchGroupDetail = useGroupStore((s) => s.fetchGroupDetail);
  const fetchExpenses = useGroupStore((s) => s.fetchExpenses);
  const fetchBalances = useGroupStore((s) => s.fetchBalances);

  const canSubmitExpense = (group?.members?.length || 0) >= 2;
  const hasActiveExpenseFilter =
    expensePayerFilter !== 'all' || expenseSortOrder !== 'latest';

  // Compute balance summary from balances array
  const balance = {
    groupTotal: expenses.reduce((sum, e) => sum + e.amount, 0),
    youOwe: balances.filter((b) => b.direction === 'you_owe').reduce((s, b) => s + b.amount, 0),
    youAreOwed: balances.filter((b) => b.direction === 'they_owe').reduce((s, b) => s + b.amount, 0),
  };

  const filteredExpenses = useMemo(() => {
    const payerFilteredExpenses = expenses.filter((expense) => {
      const payerId = expense?.paidBy?._id;

      if (expensePayerFilter === 'you') {
        return payerId === currentUserId;
      }

      if (expensePayerFilter === 'others') {
        return payerId && payerId !== currentUserId;
      }

      return true;
    });

    return [...payerFilteredExpenses].sort((a, b) => {
      if (expenseSortOrder === 'oldest') {
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      }

      if (expenseSortOrder === 'highest') {
        return Number(b.amount || 0) - Number(a.amount || 0);
      }

      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [currentUserId, expensePayerFilter, expenseSortOrder, expenses]);

  // Fetch on mount (section 16: on entering a group)
  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setLoadError(false);
      try {
        await Promise.all([
          fetchGroupDetail(groupId),
          fetchExpenses(groupId),
          fetchBalances(groupId),
        ]);
      } catch {
        setLoadError(true);
      } finally {
        setIsLoading(false);
      }
    };
    if (groupId) load();
  }, [fetchBalances, fetchExpenses, fetchGroupDetail, groupId]);

  useEffect(() => {
    const pendingSettlementId =
      route?.params?.pendingSettlementId || route?.params?.settlementId || null;
    const shouldOpenDues = route?.params?.openDues || !!pendingSettlementId;

    if (!shouldOpenDues) return;

    setShowDuesTab(true);

    if (pendingSettlementId) {
      setInitialSettlementId(pendingSettlementId);
    }

    navigation.setParams({
      openDues: undefined,
      pendingSettlementId: undefined,
      settlementId: undefined,
    });
  }, [
    navigation,
    route?.params?.openDues,
    route?.params?.pendingSettlementId,
    route?.params?.settlementId,
  ]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchGroupDetail(groupId),
        fetchExpenses(groupId),
        fetchBalances(groupId),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [fetchBalances, fetchExpenses, fetchGroupDetail, groupId]);

  const handleNotificationPress = useCallback((notification) => {
    const { data, type } = notification || {};
    const targetGroupId = data?.groupId || null;
    const targetSettlementId = data?.settlementId || null;

    if (type === 'expense_added' && data?.expenseId && targetGroupId) {
      navigation.push('ExpenseDetail', {
        expenseId: data.expenseId,
        groupId: targetGroupId,
      });
      return;
    }

    if (type === 'payment_submitted' && targetGroupId) {
      if (targetGroupId === groupId) {
        setShowDuesTab(true);
        if (targetSettlementId) {
          setInitialSettlementId(targetSettlementId);
        }
        return;
      }

      navigation.push('GroupDetail', {
        groupId: targetGroupId,
        openDues: true,
        pendingSettlementId: targetSettlementId,
      });
      return;
    }

    if (!targetGroupId) {
      return;
    }

    if (targetGroupId === groupId) {
      onRefresh().catch(() => {});
      return;
    }

    navigation.push('GroupDetail', { groupId: targetGroupId });
  }, [groupId, navigation, onRefresh]);

  const handleSettings = () => {
    navigation.navigate('GroupSettings', { groupId: group._id });
  };

  const handleMemberPress = (memberId) => {
    if (memberId === currentUserId) return;
    navigation.navigate('OtherUserProfile', { userId: memberId });
  };

  const handleSubmitExpense = () => {
    if (!canSubmitExpense) return;
    setShowExpenseSheet(true);
  };

  const handleCloseExpenseSheet = () => {
    setShowExpenseSheet(false);
  };

  const handleDues = () => {
    setShowDuesTab(true);
  };

  const handleOpenFilter = () => {
    setShowFilterModal(true);
  };

  const handleResetFilter = () => {
    setExpensePayerFilter('all');
    setExpenseSortOrder('latest');
  };

  const handleOpenDueDetail = (userId) => {
    const member = group.members.find((m) => m._id === userId);
    const balance = balances.find((b) => b.userId === userId);
    if (member && balance) {
      setDueDetailUser({ ...member, amount: balance.amount, direction: balance.direction });
    }
  };

  const handleCloseDueDetail = () => {
    setDueDetailUser(null);
  };

  const handlePayPressed = () => {
    if (dueDetailUser) {
      setPaymentFlowUser({
        _id: dueDetailUser._id,
        name: dueDetailUser.name,
        // Always positive — server rejects non-positive amounts.
        amount: Math.abs(Number(dueDetailUser.amount) || 0),
      });
      setDueDetailUser(null);
    }
    setShowPaymentProof(true);
  };

  const handleSelectPayeeFromAllDues = (userId, amount) => {
    const member = group.members.find((m) => m._id === userId);
    if (member) {
      setPaymentFlowUser({
        _id: member._id,
        name: member.name,
        amount,
      });
      setShowPayAllDuesSheet(false);
      setTimeout(() => {
        setShowPaymentProof(true);
      }, 300);
    }
  };

  const handlePaymentProofSubmit = async ({ proofImage, note, amount }) => {
    if (!paymentFlowUser) return;
    try {
      await settlementService.submitSettlement(groupId, {
        paidTo: paymentFlowUser._id,
        amount: amount || paymentFlowUser.amount,
        proofImage,
        note,
      });
      // Pull fresh balances so the UI reflects the pending settlement immediately
      // (sockets will also fire, but we can't rely on timing).
      fetchBalances(groupId).catch(() => {});
    } catch (err) {
      // Surface the real server message (e.g. SETTLEMENT_PENDING, AMOUNT_MISMATCH)
      // so the user understands why the submit failed.
      const serverMsg = err?.response?.data?.error?.message;
      throw new Error(serverMsg || 'Could not submit payment. Please try again.');
    }
  };

  const handleExpensePress = (expenseId) => {
    navigation.navigate('ExpenseDetail', { expenseId, groupId: group._id });
  };

  const handleInvite = async () => {
    const code = group?.code;
    if (!code) {
      Alert.alert('Error', 'Group code not available.');
      return;
    }
    try {
      await Share.share({
        message: `Join my group "${group.name}" on SplitKaro! Use code: ${code}`,
      });
    } catch (err) {
      console.log('Share error:', err.message);
    }
  };

  const renderMember = (member) => (
    <TouchableOpacity
      key={member._id}
      style={styles.memberItem}
      activeOpacity={0.7}
      onPress={() => handleMemberPress(member._id)}
    >
      <View style={styles.memberAvatarWrap}>
        {member.profilePhoto ? (
          <Image source={{ uri: member.profilePhoto }} style={styles.memberAvatar} />
        ) : (
          <View style={[styles.memberAvatar, styles.memberAvatarPlaceholder]}>
            <MaterialIcons name="person" size={20} color={colors.TEXT_SECONDARY} />
          </View>
        )}
      </View>
      <Text style={styles.memberName} numberOfLines={1}>
        {member._id === currentUserId ? 'You' : member.name}
      </Text>
    </TouchableOpacity>
  );

  const renderExpenseCard = (expense, index) => {
    const isEven = index % 2 === 0;
    return (
      <AnimatedCardFrame
        key={expense._id}
        style={[
          styles.expenseCard,
          { backgroundColor: isEven ? colors.SURFACE : colors.SURFACE_CONTAINER_LOW },
        ]}
        activeOpacity={0.7}
        glowVariant="primary"
        onPress={() => handleExpensePress(expense._id)}
      >
        <View style={styles.expenseLeft}>
          <View
            style={[
              styles.expenseIcon,
              {
                backgroundColor: isEven
                  ? 'rgba(79, 70, 229, 0.08)'
                  : colors.SURFACE,
              },
            ]}
          >
            <MaterialIcons
              name={getCategoryIcon(expense.description)}
              size={24}
              color={colors.PRIMARY_CONTAINER}
            />
          </View>
          <View style={styles.expenseInfo}>
            <Text style={styles.expensePaidBy}>
              <Text style={styles.expensePaidByBold}>{expense.paidBy.name}</Text>
              {' paid '}
              <Text style={styles.expensePaidByBold}>
                {formatCurrency(expense.amount)}
              </Text>
            </Text>
            <Text style={styles.expenseDesc} numberOfLines={2}>
              {expense.description}
            </Text>
            <Text style={styles.expenseDate}>{formatExpenseDate(expense.createdAt)}</Text>
          </View>
        </View>

        <View style={styles.expenseRight}>
          <View style={styles.proofThumb}>
            {expense.proofImage ? (
              <Image
                source={{ uri: expense.proofImage }}
                style={styles.proofThumbImage}
              />
            ) : (
              <MaterialIcons
                name="image"
                size={16}
                color={colors.OUTLINE_VARIANT}
              />
            )}
          </View>
          <Text style={styles.expenseShare}>
            {formatCurrency(expense.perPersonShare)} share
          </Text>
        </View>
      </AnimatedCardFrame>
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.PRIMARY_CONTAINER} />
        </View>
      </SafeAreaView>
    );
  }

  if (loadError || !group) {
    return (
      <ErrorScreen
        title="Boo! Couldn't load this group"
        subtitle="Check your connection and try again."
        onHomePress={() => navigation.popToTop?.()}
      />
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
            activeOpacity={0.7}
          >
            <MaterialIcons name="arrow-back" size={25} color={colors.TEXT_PRIMARY} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {group.name}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={handleSettings}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <MaterialIcons name="settings" size={24} color={colors.OUTLINE} />
          </TouchableOpacity>
          <NotificationBell
            variant="ghost"
            iconColor={colors.OUTLINE}
            onNotificationPress={handleNotificationPress}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.PRIMARY_CONTAINER}
          />
        }
      >
        {/* Members Row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.membersRow}
          style={styles.membersSection}
        >
          {group.members.map(renderMember)}
          <TouchableOpacity
            style={styles.memberItem}
            activeOpacity={0.7}
            onPress={handleInvite}
          >
            <View style={styles.inviteButton}>
              <MaterialIcons name="add" size={22} color={colors.TEXT_SECONDARY} />
            </View>
            <Text style={styles.memberName}>Invite</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.submitExpenseBtn,
              !canSubmitExpense && styles.buttonDisabled,
            ]}
            activeOpacity={0.85}
            onPress={handleSubmitExpense}
            disabled={!canSubmitExpense}
          >
            <MaterialIcons name="add-circle" size={20} color={colors.TEXT_ON_PRIMARY} />
            <Text style={styles.submitExpenseBtnText}>Submit Expense</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.duesBtn}
            activeOpacity={0.85}
            onPress={handleDues}
          >
            <MaterialIcons
              name="account-balance-wallet"
              size={20}
              color={colors.PRIMARY_CTA}
            />
            <Text style={styles.duesBtnText}>Dues</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Activity Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <TouchableOpacity
            style={[
              styles.filterButton,
              hasActiveExpenseFilter && styles.filterButtonActive,
            ]}
            activeOpacity={0.8}
            onPress={handleOpenFilter}
          >
            <MaterialIcons
              name="tune"
              size={16}
              color={hasActiveExpenseFilter ? colors.TEXT_ON_PRIMARY : colors.PRIMARY_CONTAINER}
            />
            <Text
              style={[
                styles.filterText,
                hasActiveExpenseFilter && styles.filterTextActive,
              ]}
            >
              {hasActiveExpenseFilter ? 'Filtered' : 'Filter'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Expense Feed */}
        {filteredExpenses.length > 0 ? (
          <View style={styles.expenseList}>
            {filteredExpenses.map((expense, index) => renderExpenseCard(expense, index))}
          </View>
        ) : expenses.length > 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons
                name="filter-alt-off"
                size={32}
                color={colors.PRIMARY_CONTAINER}
              />
            </View>
            <Text style={styles.emptyTitle}>No matching expenses</Text>
            <Text style={styles.emptySubtitle}>
              Try a different filter or reset to see all group expenses.
            </Text>
            <TouchableOpacity
              style={styles.resetFilterButton}
              activeOpacity={0.85}
              onPress={handleResetFilter}
            >
              <Text style={styles.resetFilterButtonText}>Reset Filter</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <MaterialIcons
                name="receipt-long"
                size={32}
                color={colors.PRIMARY_CONTAINER}
              />
            </View>
            <Text style={styles.emptyTitle}>No expenses yet</Text>
            <Text style={styles.emptySubtitle}>
              {canSubmitExpense
                ? 'Add one to start tracking!'
                : 'Add at least one more member to start adding expenses.'}
            </Text>
          </View>
        )}

        {/* Group Balance Card */}
        {expenses.length > 0 && (
          <AnimatedCardFrame
            style={styles.balanceCard}
            glowVariant={balance.youAreOwed > balance.youOwe ? 'success' : balance.youOwe > 0 ? 'danger' : 'primary'}
          >
            <View style={styles.balanceCardContent}>
              <Text style={styles.balanceLabel}>GROUP BALANCE</Text>
              <View style={styles.balanceTotalRow}>
                <Text style={styles.balanceCurrencySign}>₹</Text>
                <Text style={styles.balanceTotalAmount}>
                  {Math.abs(balance.groupTotal).toLocaleString('en-IN')}
                </Text>
              </View>
              <View style={styles.balanceBreakdown}>
                <View>
                  <Text style={styles.balanceBreakdownLabel}>YOU WILL GIVE</Text>
                  <Text style={styles.balanceBreakdownOwe}>
                    {formatCurrency(balance.youOwe)}
                  </Text>
                </View>
                <View style={styles.balanceDivider} />
                <View>
                  <Text style={styles.balanceBreakdownLabel}>YOU WILL GET</Text>
                  <Text style={styles.balanceBreakdownOwed}>
                    {formatCurrency(balance.youAreOwed)}
                  </Text>
                </View>
              </View>
            </View>
            {/* Decorative circle */}
            <View style={styles.balanceDecor} />
          </AnimatedCardFrame>
        )}
      </ScrollView>

      {/* Submit Expense Bottom Sheet */}
      <SubmitExpenseSheet
        isVisible={showExpenseSheet}
        onClose={handleCloseExpenseSheet}
        members={group.members || []}
        currentUserId={currentUserId}
        groupId={groupId}
      />

      {/* Dues Bottom Sheet */}
      {showDuesTab && (
        <TouchableOpacity
          style={styles.duesOverlay}
          activeOpacity={1}
          onPress={() => setShowDuesTab(false)}
        >
          <TouchableOpacity
            style={styles.duesContainer}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation?.()}
          >
            {/* Drag handle */}
            <View style={styles.duesHandle} />

            <View style={styles.duesHeader}>
              <Text style={styles.duesHeaderTitle}>Dues</Text>
              <TouchableOpacity
                onPress={() => setShowDuesTab(false)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={styles.duesCloseButton}
              >
                <MaterialIcons name="close" size={22} color={colors.TEXT_SECONDARY} />
              </TouchableOpacity>
            </View>

            <View style={styles.duesBody}>
              <DuesTab
                groupId={groupId}
                members={group.members || []}
                currentUserId={currentUserId}
                onOpenDueDetail={handleOpenDueDetail}
                onPayAllDues={() => setShowPayAllDuesSheet(true)}
                initialSettlementId={initialSettlementId}
                onInitialSettlementHandled={() => setInitialSettlementId(null)}
              />
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      {/* Due Detail Bottom Sheet */}
      <DueDetailSheet
        isVisible={!!dueDetailUser}
        onClose={handleCloseDueDetail}
        otherUser={dueDetailUser || {}}
        netAmount={dueDetailUser?.amount || 0}
        onPayPressed={handlePayPressed}
      />

      {/* Payment Proof Upload Sheet */}
      <PaymentProofSheet
        isVisible={showPaymentProof}
        onClose={() => {
          setShowPaymentProof(false);
          setPaymentFlowUser(null);
        }}
        onSubmit={handlePaymentProofSubmit}
        amount={paymentFlowUser?.amount || 0}
        payeeName={paymentFlowUser?.name || ''}
      />

      <PayAllDuesSheet
        isVisible={showPayAllDuesSheet}
        onClose={() => setShowPayAllDuesSheet(false)}
        balances={balances}
        onSelectPayee={handleSelectPayeeFromAllDues}
      />

      <Modal
        visible={showFilterModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={styles.filterModalRoot}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowFilterModal(false)}
          />

          <View style={styles.filterModalCard}>
            <View style={styles.filterModalHeader}>
              <View style={styles.filterModalHeaderCopy}>
                <Text style={styles.filterModalTitle}>Filter expenses</Text>
                <Text style={styles.filterModalSubtitle}>
                  Adjust the recent activity feed without changing the group data.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.filterModalClose}
                onPress={() => setShowFilterModal(false)}
                activeOpacity={0.8}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <MaterialIcons name="close" size={20} color={colors.TEXT_SECONDARY} />
              </TouchableOpacity>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionLabel}>Paid by</Text>
              <View style={styles.filterOptionWrap}>
                {EXPENSE_PAYER_FILTERS.map((option) => {
                  const isActive = expensePayerFilter === option.key;
                  return (
                    <TouchableOpacity
                      key={option.key}
                      style={[
                        styles.filterOptionChip,
                        isActive && styles.filterOptionChipActive,
                      ]}
                      activeOpacity={0.85}
                      onPress={() => setExpensePayerFilter(option.key)}
                    >
                      <Text
                        style={[
                          styles.filterOptionText,
                          isActive && styles.filterOptionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionLabel}>Sort by</Text>
              <View style={styles.filterOptionWrap}>
                {EXPENSE_SORT_OPTIONS.map((option) => {
                  const isActive = expenseSortOrder === option.key;
                  return (
                    <TouchableOpacity
                      key={option.key}
                      style={[
                        styles.filterOptionChip,
                        isActive && styles.filterOptionChipActive,
                      ]}
                      activeOpacity={0.85}
                      onPress={() => setExpenseSortOrder(option.key)}
                    >
                      <Text
                        style={[
                          styles.filterOptionText,
                          isActive && styles.filterOptionTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.filterActionRow}>
              <TouchableOpacity
                style={styles.filterSecondaryButton}
                activeOpacity={0.85}
                onPress={handleResetFilter}
              >
                <Text style={styles.filterSecondaryButtonText}>Reset</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.filterPrimaryButton}
                activeOpacity={0.85}
                onPress={() => setShowFilterModal(false)}
              >
                <Text style={styles.filterPrimaryButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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

  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.BACKGROUND,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  backButton: {
    padding: 4,
  },
  headerAvatarWrap: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  headerAvatarPlaceholder: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 25,
    fontWeight: '1000',
    color: C.TEXT_PRIMARY,
  
    flexShrink: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerIconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Scroll
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 48,
  },

  // Members Row
  membersSection: {
    marginBottom: 24,
    marginHorizontal: -24,
  },
  membersRow: {
    paddingHorizontal: 24,
    gap: 24,
    paddingVertical: 8,
  },
  memberItem: {
    alignItems: 'center',
    width: 48,
  },
  memberAvatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: C.SURFACE,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  memberAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  memberAvatarPlaceholder: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberName: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 11,
    color: C.TEXT_SECONDARY,
    marginTop: 6,
    textAlign: 'center',
  },
  inviteButton: {
    width: 40,
    height: 40,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.OUTLINE_VARIANT,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Action Buttons
  actionRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 32,
  },
  submitExpenseBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    backgroundColor: C.PRIMARY_CONTAINER,
    borderRadius: 12,
    shadowColor: 'rgba(79, 70, 229, 0.20)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 6,
  },
  submitExpenseBtnText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: C.TEXT_ON_PRIMARY,
    letterSpacing: -0.2,
  },
  duesBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    backgroundColor: C.SURFACE,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.PRIMARY_CTA,
  },
  duesBtnText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: C.PRIMARY_CTA,
    letterSpacing: -0.2,
  },
  buttonDisabled: {
    opacity: 0.5,
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  sectionTitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT,
    backgroundColor: C.SURFACE,
  },
  filterButtonActive: {
    backgroundColor: C.PRIMARY_CONTAINER,
    borderColor: C.PRIMARY_CONTAINER,
  },
  filterText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: C.PRIMARY_CONTAINER,
  },
  filterTextActive: {
    color: C.TEXT_ON_PRIMARY,
  },

  // Expense List
  expenseList: {
    gap: 8,
  },

  // Expense Card
  expenseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
  },
  expenseLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  expenseIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expenseInfo: {
    flex: 1,
  },
  expensePaidBy: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    lineHeight: 18,
  },
  expensePaidByBold: {
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  expenseDesc: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 15,
    color: C.TEXT_PRIMARY,
    marginTop: 2,
  },
  expenseDate: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 11,
    color: C.OUTLINE,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  expenseRight: {
    alignItems: 'flex-end',
    gap: 8,
    marginLeft: 12,
  },
  proofThumb: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.SURFACE_CONTAINER_HIGH,
    backgroundColor: C.SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  proofThumbImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  expenseShare: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 13,
    color: C.PRIMARY_CONTAINER,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(79, 70, 229, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    ...TYPOGRAPHY.TITLE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 4,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
  },
  resetFilterButton: {
    marginTop: 18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: C.PRIMARY_CONTAINER,
  },
  resetFilterButtonText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_ON_PRIMARY,
  },

  // Balance Card
  balanceCard: {
    marginTop: 32,
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    borderRadius: 24,
    padding: 24,
    overflow: 'hidden',
  },
  balanceCardContent: {
    zIndex: 1,
  },
  balanceLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.40)',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  balanceTotalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  balanceCurrencySign: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 20,
    color: 'rgba(255, 255, 255, 0.40)',
  },
  balanceTotalAmount: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 40,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
  },
  balanceBreakdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 16,
  },
  balanceBreakdownLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.40)',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  balanceBreakdownOwe: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 16,
    color: '#F87171', // red-400
  },
  balanceBreakdownOwed: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 16,
    color: '#A5B4FC', // indigo-400
  },
  balanceDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  balanceDecor: {
    position: 'absolute',
    right: -16,
    bottom: -16,
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 1.5,
    borderColor: 'rgba(165, 180, 252, 0.20)',
    opacity: 0.6,
  },

  // Filter Modal
  filterModalRoot: {
    flex: 1,
    backgroundColor: 'rgba(5, 12, 24, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  filterModalCard: {
    borderRadius: 24,
    padding: 20,
    backgroundColor: C.SURFACE,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    shadowColor: '#060E20',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  filterModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  filterModalHeaderCopy: {
    flex: 1,
  },
  filterModalTitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  filterModalSubtitle: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginTop: 4,
    lineHeight: 20,
  },
  filterModalClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  filterSection: {
    marginTop: 22,
  },
  filterSectionLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    color: C.PRIMARY_CONTAINER,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 12,
  },
  filterOptionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  filterOptionChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT,
  },
  filterOptionChipActive: {
    backgroundColor: C.PRIMARY_CONTAINER,
    borderColor: C.PRIMARY_CONTAINER,
  },
  filterOptionText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
  },
  filterOptionTextActive: {
    color: C.TEXT_ON_PRIMARY,
  },
  filterActionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  filterSecondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT,
  },
  filterSecondaryButtonText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
  },
  filterPrimaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.PRIMARY_CONTAINER,
  },
  filterPrimaryButtonText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_ON_PRIMARY,
  },

  // Dues Overlay
  duesOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  duesContainer: {
    backgroundColor: C.BACKGROUND,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    height: '85%',
    paddingBottom: 24,
    overflow: 'hidden',
  },
  duesHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.OUTLINE_VARIANT,
    marginTop: 10,
    marginBottom: 4,
  },
  duesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  duesHeaderTitle: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 22,
    fontWeight: '800',
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.4,
  },
  duesCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duesBody: {
    flex: 1,
    paddingHorizontal: 24,
  },
});

export default GroupDetailScreen;
