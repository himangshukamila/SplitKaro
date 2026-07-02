import { useState, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import useTheme from '../../hooks/useTheme';
import { FONT_FAMILY } from '../../constants/typography';
import useAuthStore from '../../store/authStore';
import useGroupStore from '../../store/groupStore';
import useNotificationStore from '../../store/notificationStore';
import NotificationDrawer from '../../components/NotificationDrawer';
import AppHeader from '../../components/AppHeader';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

const MAX_VISIBLE_AVATARS = 3;

// Always positive; direction conveyed by label / colour
const formatCurrency = (amount) => {
  const abs = Math.abs(amount);
  return `₹${abs.toLocaleString('en-IN')}`;
};

// Coloured fallback backgrounds for avatars without photos
const AVATAR_BG = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#3B82F6'];

const HomeDashboard = ({ navigation }) => {
  const [refreshing, setRefreshing]   = useState(false);
  const [isLoading, setIsLoading]     = useState(true);
  const [drawerVisible, setDrawerVisible] = useState(false);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const groups       = useGroupStore((s) => s.groups);
  const fetchGroups  = useGroupStore((s) => s.fetchGroups);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const unreadCount  = useNotificationStore((s) => s.unreadCount);
  const hasGroups    = groups.length > 0;

  // Total owe / owed across every group
  const summary = useMemo(
    () =>
      groups.reduce(
        (acc, g) => {
          acc.totalOwe  += g.userTotalOwe  || 0;
          acc.totalOwed += g.userTotalOwed || 0;
          return acc;
        },
        { totalOwe: 0, totalOwed: 0 },
      ),
    [groups],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const load = async () => {
        if (groups.length === 0 && active) setIsLoading(true);
        await Promise.all([
          fetchGroups().catch(() => {}),
          fetchNotifications().catch(() => {}),
        ]);
        if (active) setIsLoading(false);
      };
      load();
      return () => { active = false; };
    }, [fetchGroups, fetchNotifications, groups.length]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchProfile(),
        fetchGroups(),
        fetchNotifications().catch(() => {}),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [fetchProfile, fetchGroups, fetchNotifications]);

  // ── Helpers ──────────────────────────────────────────────

  const renderAvatar = (member, index) => (
    <View
      key={member._id || index}
      style={[styles.avatar, index > 0 && { marginLeft: -10 }]}
    >
      {member.profilePhoto ? (
        <Image source={{ uri: member.profilePhoto }} style={styles.avatarImg} />
      ) : (
        <View style={[styles.avatarFallback, { backgroundColor: AVATAR_BG[index % AVATAR_BG.length] }]}>
          <Text style={styles.avatarFallbackText}>
            {member.name ? member.name[0].toUpperCase() : '?'}
          </Text>
        </View>
      )}
    </View>
  );

  const renderGroupCard = (group) => {
    const members    = group.members || [];
    const visible    = members.slice(0, MAX_VISIBLE_AVATARS);
    const overflow   = members.length > MAX_VISIBLE_AVATARS
      ? members.length - MAX_VISIBLE_AVATARS : 0;

    const net        = group.userNetBalance || 0;
    const isOwed     = net > 0;
    const isOwe      = net < 0;
    const isSettled  = net === 0;

    const amountColor = isOwed
      ? colors.DUES_OWED
      : isOwe
        ? colors.DUES_OWE
        : colors.TEXT_SECONDARY;

    return (
      <AnimatedCardFrame
        key={group._id}
        style={styles.groupCard}
        activeOpacity={0.72}
        glowVariant={isOwed ? 'success' : isOwe ? 'danger' : 'primary'}
        onPress={() => navigation.navigate('GroupDetail', { groupId: group._id })}
      >
        {/* Left: name + avatars + chip */}
        <View style={styles.groupLeft}>
          <Text style={styles.groupName} numberOfLines={1}>{group.name}</Text>

          <View style={styles.avatarRow}>
            {visible.map(renderAvatar)}
            {overflow > 0 && (
              <View style={[styles.avatar, styles.avatarOverflow, { marginLeft: -10 }]}>
                <Text style={styles.avatarOverflowText}>+{overflow}</Text>
              </View>
            )}
          </View>

          <View style={styles.metaChip}>
            <MaterialIcons name="group" size={13} color={colors.TEXT_SECONDARY} />
            <Text style={styles.metaChipText}>{members.length} members</Text>
          </View>
        </View>

        {/* Right: balance + chevron */}
        <View style={styles.groupRight}>
          {isSettled ? (
            <View style={styles.settledChip}>
              <MaterialIcons name="check-circle" size={13} color={colors.DUES_OWED} />
              <Text style={styles.settledChipText}>Settled</Text>
            </View>
          ) : (
            <>
              <Text style={styles.groupBalanceLabel}>
                {isOwed ? 'OWED TO YOU' : 'YOU OWE'}
              </Text>
              <Text style={[styles.groupBalanceAmount, { color: amountColor }]}>
                {isOwe ? '-' : ''}{formatCurrency(net)}
              </Text>
            </>
          )}
          <MaterialIcons name="chevron-right" size={18} color={colors.OUTLINE_VARIANT} />
        </View>
      </AnimatedCardFrame>
    );
  };

  const renderNewGroupCard = () => (
    <AnimatedCardFrame
      style={styles.newGroupCard}
      activeOpacity={0.7}
      glowVariant="warm"
      onPress={() => navigation.navigate('CreateGroup')}
    >
      <View style={styles.newGroupIcon}>
        <MaterialIcons name="group-add" size={24} color={colors.PRIMARY_CONTAINER} />
      </View>
      <Text style={styles.newGroupTitle}>Start a new venture</Text>
      <Text style={styles.newGroupSub}>
        Split expenses easily with{'\n'}friends on your next trip.
      </Text>
    </AnimatedCardFrame>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconWrap}>
        <MaterialIcons name="group-add" size={40} color={colors.PRIMARY_CONTAINER} />
      </View>
      <Text style={styles.emptyTitle}>No groups yet</Text>
      <Text style={styles.emptySub}>
        Create or join a group to start tracking shared expenses.
      </Text>
    </View>
  );

  // ── Render ───────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.root} edges={['top']}>

      {/* ── Header ─────────────────────────────────────── */}
      <AppHeader
        navigation={navigation}
        showThemeToggle
        onBellPress={() => setDrawerVisible(true)}
        unreadCount={unreadCount}
      />

      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.PRIMARY_CONTAINER} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.PRIMARY_CONTAINER}
            />
          }
        >
          {/* ── Summary pills ──────────────────────────── */}
          {hasGroups && (
            <View style={styles.summaryRow}>
              {/* YOU OWE */}
              <AnimatedCardFrame
                style={[styles.summaryCard, styles.summaryCardOwe]}
                glowVariant="danger"
              >
                <MaterialIcons name="south-east" size={22} color={colors.DUES_OWE} />
                <Text style={[styles.summaryLabel, { color: colors.DUES_OWE }]}>YOU WILL GIVE</Text>
                <Text style={[styles.summaryAmount, { color: colors.DUES_OWE }]}>
                  {formatCurrency(summary.totalOwe)}
                </Text>
              </AnimatedCardFrame>

              {/* YOU ARE OWED */}
              <AnimatedCardFrame
                style={[styles.summaryCard, styles.summaryCardOwed]}
                glowVariant="success"
              >
                <MaterialIcons name="north-east" size={22} color={colors.PRIMARY_CONTAINER} />
                <Text style={[styles.summaryLabel, { color: colors.PRIMARY_CONTAINER }]}>
                  YOU WILL GET
                </Text>
                <Text style={[styles.summaryAmount, { color: colors.PRIMARY_CONTAINER }]}>
                  {formatCurrency(summary.totalOwed)}
                </Text>
              </AnimatedCardFrame>
            </View>
          )}

          {/* ── Groups ─────────────────────────────────── */}
          {hasGroups ? (
            <>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>Your Groups</Text>
              </View>

              <View style={styles.groupsList}>
                {groups.map(renderGroupCard)}
                {renderNewGroupCard()}
              </View>
            </>
          ) : (
            renderEmptyState()
          )}
        </ScrollView>
      )}

      {/* ── FABs ───────────────────────────────────────── */}
      <View style={styles.fabRow}>
        <TouchableOpacity
          style={styles.fabCreate}
          onPress={() => navigation.navigate('CreateGroup')}
          activeOpacity={0.85}
        >
          <MaterialIcons name="add" size={20} color={colors.BACKGROUND} />
          <Text style={styles.fabCreateText}>Create Group</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.fabJoin}
          onPress={() => navigation.navigate('JoinGroup')}
          activeOpacity={0.85}
        >
          <MaterialIcons name="health-and-safety" size={20} color={colors.TEXT_PRIMARY} />
          <Text style={styles.fabJoinText}>Join</Text>
        </TouchableOpacity>
      </View>

      {/* ── Notification drawer ─────────────────────────── */}
      <NotificationDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        onNotificationPress={(notification) => {
          setDrawerVisible(false);
          const { data, type } = notification;
          if (type === 'expense_added' && data?.expenseId && data?.groupId) {
            navigation.navigate('ExpenseDetail', {
              expenseId: data.expenseId,
              groupId: data.groupId,
            });
          } else if (type === 'payment_submitted' && data?.groupId) {
            navigation.navigate('GroupDetail', {
              groupId: data.groupId,
              openDues: true,
              pendingSettlementId: data?.settlementId || null,
            });
          } else if (data?.groupId) {
            navigation.navigate('GroupDetail', { groupId: data.groupId });
          }
        }}
      />
    </SafeAreaView>
  );
};

// ── Styles ──────────────────────────────────────────────────

const makeStyles = (C) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: "transparent",
    },
    loader: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },

    // ── Scroll ────────────────────────────────────────────────
    scroll: {
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 148,
    },

    // ── Summary pills ─────────────────────────────────────────
    summaryRow: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 32,
    },
    summaryCard: {
      flex: 1,
      borderRadius: 16,
      paddingVertical: 18,
      paddingHorizontal: 16,
      gap: 4,
      borderWidth: 1.5,
      shadowOffset: { width: 0, height: 0 },
      shadowRadius: 16,
      elevation: 6,
    },
    summaryCardOwe: {
      backgroundColor: "rgba(220, 38, 38, 0.08)",
      borderColor: "rgba(220, 38, 38, 0.55)",
      shadowColor: C.DUES_OWE,
      shadowOpacity: 0.24,
    },
    summaryCardOwed: {
      backgroundColor: "rgba(22, 163, 74, 0.08)",
      borderColor: "rgba(22, 163, 74, 0.55)",
      shadowColor: C.DUES_OWED,
      shadowOpacity: 0.24,
    },

    summaryLabel: {
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      fontSize: 10,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginTop: 4,
    },
    summaryAmount: {
      fontFamily: FONT_FAMILY.EXTRA_BOLD,
      fontSize: 24,
      letterSpacing: -0.8,
      lineHeight: 30,
    },

    // ── Section header ────────────────────────────────────────
    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 16,
    },
    sectionTitle: {
      fontFamily: FONT_FAMILY.EXTRA_BOLD,
      fontSize: 22,
      color: C.TEXT_PRIMARY,
      letterSpacing: -0.4,
    },
    // ── Group cards ───────────────────────────────────────────
    groupsList: {
      gap: 14,
    },
    groupCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      backgroundColor: C.SURFACE,
      borderRadius: 18,
      padding: 18,
      shadowColor: "#1B1F3B",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
      elevation: 2,
    },
    groupLeft: {
      flex: 1,
      gap: 10,
      paddingRight: 12,
    },
    groupName: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 17,
      color: C.TEXT_PRIMARY,
      letterSpacing: -0.3,
    },
    avatarRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: C.SURFACE,
      overflow: "hidden",
    },
    avatarImg: {
      width: "100%",
      height: "100%",
      resizeMode: "cover",
    },
    avatarFallback: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarFallbackText: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 11,
      color: "#FFFFFF",
    },
    avatarOverflow: {
      backgroundColor: C.SURFACE_CONTAINER_HIGH,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarOverflowText: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 9,
      color: C.TEXT_SECONDARY,
    },
    metaChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      alignSelf: "flex-start",
      backgroundColor: C.SURFACE_CONTAINER_LOW,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 99,
    },
    metaChipText: {
      fontFamily: FONT_FAMILY.MEDIUM,
      fontSize: 12,
      color: C.TEXT_SECONDARY,
    },
    groupRight: {
      alignItems: "flex-end",
      gap: 2,
    },
    groupBalanceLabel: {
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      fontSize: 10,
      color: C.TEXT_SECONDARY,
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    groupBalanceAmount: {
      fontFamily: FONT_FAMILY.BLACK,
      fontSize: 22,
      letterSpacing: -0.5,
      lineHeight: 28,
    },
    settledChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(22, 163, 74, 0.08)",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      marginBottom: 4,
    },
    settledChipText: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 12,
      color: C.DUES_OWED,
    },

    // ── "Start new" dashed card ───────────────────────────────
    newGroupCard: {
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: "rgba(79, 70, 229, 0.20)",
      borderRadius: 18,
      paddingVertical: 32,
      paddingHorizontal: 24,
      alignItems: "center",
      backgroundColor: C.SURFACE,
    },
    newGroupIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: "rgba(79, 70, 229, 0.10)",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    newGroupTitle: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 15,
      color: C.TEXT_PRIMARY,
      marginBottom: 4,
      letterSpacing: -0.2,
    },
    newGroupSub: {
      fontFamily: FONT_FAMILY.REGULAR,
      fontSize: 13,
      color: C.TEXT_SECONDARY,
      textAlign: "center",
      lineHeight: 19,
    },

    // ── Full empty state ──────────────────────────────────────
    emptyState: {
      alignItems: "center",
      paddingTop: 80,
      paddingHorizontal: 32,
    },
    emptyIconWrap: {
      width: 84,
      height: 84,
      borderRadius: 42,
      backgroundColor: "rgba(79, 70, 229, 0.08)",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 24,
    },
    emptyTitle: {
      fontFamily: FONT_FAMILY.EXTRA_BOLD,
      fontSize: 22,
      color: C.TEXT_PRIMARY,
      marginBottom: 8,
      letterSpacing: -0.3,
    },
    emptySub: {
      fontFamily: FONT_FAMILY.REGULAR,
      fontSize: 14,
      color: C.TEXT_SECONDARY,
      textAlign: "center",
      lineHeight: 22,
    },

    // ── FABs ──────────────────────────────────────────────────
    fabRow: {
      position: "absolute",
      bottom: 24,
      left: 20,
      right: 20,
      flexDirection: "row",
      gap: 10,
    },
    fabCreate: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 54,
      backgroundColor: C.TEXT_PRIMARY,
      borderRadius: 18,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18,
      shadowRadius: 20,
      elevation: 8,
    },
    fabCreateText: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 15,
      color: C.BACKGROUND,
    },
    fabJoin: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 54,
      paddingHorizontal: 22,
      backgroundColor: C.SURFACE,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: C.OUTLINE_VARIANT,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
      elevation: 2,
    },
    fabJoinText: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 15,
      color: C.TEXT_PRIMARY,
    },
  });

export default HomeDashboard;
