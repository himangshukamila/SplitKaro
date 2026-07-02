import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import { getActivity } from '../../services/userService';
import useTheme from '../../hooks/useTheme';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

const formatTimeAgo = (dateStr) => {
  if (!dateStr) return '';
  const now = new Date();
  const d = new Date(dateStr);
  const diffMs = now - d;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const STATUS_CONFIG = {
  pending_confirmation: {
    label: 'Pending',
    color: '#D97706',
    bg: 'rgba(217, 119, 6, 0.08)',
    icon: 'schedule',
  },
  confirmed: {
    label: 'Confirmed',
    color: '#16A34A',
    bg: 'rgba(22, 163, 74, 0.08)',
    icon: 'check-circle',
  },
  disputed: {
    label: 'Disputed',
    color: '#DC2626',
    bg: 'rgba(220, 38, 38, 0.08)',
    icon: 'error',
  },
};

const ActivityScreen = ({ navigation }) => {
  const [activities, setActivities] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const result = await getActivity();
      setActivities(result.data.activities);
    } catch (err) {
      console.log('Activity fetch error:', err.response?.status, err.message);
      setError('Could not load activity.');
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await fetchData();
      setLoading(false);
    };
    load();
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const handleItemPress = useCallback((activity) => {
    if (activity.group?._id) {
      const isIncomingPending =
        activity.type === 'received' &&
        activity.status === 'pending_confirmation';

      navigation.navigate('Home', {
        screen: 'GroupDetail',
        params: {
          groupId: activity.group._id,
          ...(isIncomingPending
            ? {
                openDues: true,
                pendingSettlementId: activity._id,
              }
            : {}),
        },
      });
    }
  }, [navigation]);

  const renderItem = useCallback(({ item }) => {
    const isSent = item.type === 'sent';
    const otherUser = isSent ? item.paidTo : item.paidBy;
    const statusConfig = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending_confirmation;

    return (
      <AnimatedCardFrame
        style={styles.activityCard}
        onPress={() => handleItemPress(item)}
        activeOpacity={0.7}
        glowVariant={isSent ? 'danger' : 'success'}
      >
        <View style={styles.cardRow}>
          {/* Avatar */}
          <View style={styles.avatarWrap}>
            {otherUser?.profilePhoto ? (
              <Image source={{ uri: otherUser.profilePhoto }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitials}>{getInitials(otherUser?.name)}</Text>
              </View>
            )}
            {/* Direction indicator */}
            <View style={[styles.directionBadge, { backgroundColor: isSent ? colors.DUES_OWE : colors.DUES_OWED }]}>
              <MaterialIcons
                name={isSent ? 'arrow-upward' : 'arrow-downward'}
                size={10}
                color="#FFFFFF"
              />
            </View>
          </View>

          {/* Content */}
          <View style={styles.cardContent}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {isSent ? 'Paid to ' : 'Received from '}
              <Text style={styles.cardTitleBold}>{otherUser?.name || 'Unknown'}</Text>
            </Text>
            {item.group?.name && (
              <Text style={styles.groupName} numberOfLines={1}>{item.group.name}</Text>
            )}
            <View style={styles.metaRow}>
              <View style={[styles.statusPill, { backgroundColor: statusConfig.bg }]}>
                <MaterialIcons name={statusConfig.icon} size={12} color={statusConfig.color} />
                <Text style={[styles.statusText, { color: statusConfig.color }]}>
                  {statusConfig.label}
                </Text>
              </View>
              <Text style={styles.timeText}>{formatTimeAgo(item.createdAt)}</Text>
            </View>
          </View>

          {/* Amount */}
          <View style={styles.amountWrap}>
            <Text style={[styles.amountText, { color: isSent ? colors.DUES_OWE : colors.DUES_OWED }]}>
              {isSent ? '-' : '+'}₹{item.amount.toLocaleString('en-IN')}
            </Text>
          </View>
        </View>

        {item.note ? (
          <View style={styles.noteRow}>
            <MaterialIcons name="notes" size={14} color={colors.TEXT_SECONDARY} />
            <Text style={styles.noteText} numberOfLines={1}>{item.note}</Text>
          </View>
        ) : null}
      </AnimatedCardFrame>
    );
  }, [colors, handleItemPress, styles]);

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconWrap}>
        <MaterialIcons
          name={error ? 'cloud-off' : 'swap-horiz'}
          size={48}
          color={colors.OUTLINE_VARIANT}
        />
      </View>
      <Text style={styles.emptyTitle}>
        {error ? 'Something went wrong' : 'No activity yet'}
      </Text>
      <Text style={styles.emptySubtext}>
        {error
          ? error
          : 'When you send or receive payments,\nthey will show up here.'}
      </Text>
      {error && (
        <TouchableOpacity onPress={onRefresh} style={styles.retryButton} activeOpacity={0.7}>
          <MaterialIcons name="refresh" size={18} color={colors.PRIMARY_CONTAINER} />
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.heading}>Activity</Text>
      </View>

      {loading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={colors.PRIMARY_CONTAINER} />
        </View>
      ) : (
        <FlatList
          data={activities}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={
            activities.length === 0 ? styles.emptyListContent : styles.listContent
          }
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.PRIMARY_CONTAINER}
            />
          }
          ListEmptyComponent={renderEmpty}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        />
      )}
    </SafeAreaView>
  );
};

const makeStyles = (C) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 20,
  },
  heading: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 28,
    fontWeight: '800',
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.5,
  },

  // List
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  emptyListContent: {
    flexGrow: 1,
  },

  // Activity Card
  activityCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#1B1F3B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  // Avatar
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
  },
  avatarFallback: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 15,
    color: C.TEXT_SECONDARY,
  },
  directionBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.SURFACE,
  },

  // Content
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginBottom: 2,
  },
  cardTitleBold: {
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  groupName: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 12,
    color: C.OUTLINE,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 11,
  },
  timeText: {
    fontFamily: FONT_FAMILY.REGULAR,
    fontSize: 11,
    color: C.TEXT_SECONDARY,
  },

  // Amount
  amountWrap: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 17,
    letterSpacing: -0.3,
  },

  // Note
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.OUTLINE_VARIANT_20,
  },
  noteText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    flex: 1,
  },

  // Empty State
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 28,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 18,
    color: C.TEXT_PRIMARY,
    marginBottom: 8,
  },
  emptySubtext: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(79, 70, 229, 0.08)',
  },
  retryText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: C.PRIMARY_CONTAINER,
  },

  // Loading
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ActivityScreen;
