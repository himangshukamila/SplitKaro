import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  FlatList,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import useTheme from '../hooks/useTheme';
import useNotificationStore from '../store/notificationStore';
import { FONT_FAMILY, TYPOGRAPHY } from '../constants/typography';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const NOTIFICATION_ICONS = {
  expense_added: { icon: 'receipt-long', bg: 'rgba(79, 70, 229, 0.12)', color: '#818CF8' },
  payment_submitted: { icon: 'payments', bg: 'rgba(245, 158, 11, 0.12)', color: '#F59E0B' },
  payment_confirmed: { icon: 'check-circle', bg: 'rgba(22, 163, 74, 0.12)', color: '#16A34A' },
  payment_disputed: { icon: 'report', bg: 'rgba(220, 38, 38, 0.12)', color: '#DC2626' },
  member_joined: { icon: 'person-add', bg: 'rgba(79, 70, 229, 0.12)', color: '#818CF8' },
  member_removed: { icon: 'person-remove', bg: 'rgba(107, 114, 128, 0.12)', color: '#6B7280' },
};

const formatTimeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

/**
 * Bell icon + unread-count badge.
 * Tap → opens a themed modal listing the latest notifications from the store.
 *
 * Props:
 *   onNotificationPress(notification) — optional. Called when a notification row is tapped,
 *                                       before the modal closes. Use to deep-link into groups/expenses.
 *   iconColor — override for the bell glyph color.
 *   variant — "outline" (default, bordered square) | "ghost" (borderless).
 */
const NotificationBell = ({ onNotificationPress, iconColor, variant = 'outline' }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const error = useNotificationStore((s) => s.error);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const markOneRead = useNotificationStore((s) => s.markOneRead);

  // Initial load on mount so the count is accurate even before the modal opens.
  useEffect(() => {
    fetchNotifications().catch(() => {});
  }, [fetchNotifications]);

  const handleOpen = async () => {
    setOpen(true);
    // Always refetch when opening so the list is fresh
    fetchNotifications().catch(() => {});
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications().catch(() => {});
    setRefreshing(false);
  };

  const handleNotificationTap = (n) => {
    if (!n.read) {
      markOneRead(n._id).catch(() => {});
    }
    onNotificationPress?.(n);
    setOpen(false);
  };

  const displayCount = unreadCount > 99 ? '99+' : String(unreadCount);
  const hasUnread = unreadCount > 0;

  const renderItem = ({ item }) => {
    const config = NOTIFICATION_ICONS[item.type] || NOTIFICATION_ICONS.expense_added;
    return (
      <TouchableOpacity
        style={[styles.notifRow, !item.read && styles.notifRowUnread]}
        onPress={() => handleNotificationTap(item)}
        activeOpacity={0.7}
      >
        <View style={[styles.notifIcon, { backgroundColor: config.bg }]}>
          <MaterialIcons name={config.icon} size={20} color={config.color} />
        </View>
        <View style={styles.notifBody}>
          <Text style={styles.notifTitle} numberOfLines={2}>{item.title}</Text>
          {item.body ? (
            <Text style={styles.notifSubtitle} numberOfLines={2}>{item.body}</Text>
          ) : null}
          <Text style={styles.notifTime}>{formatTimeAgo(item.createdAt)}</Text>
        </View>
        {!item.read && <View style={styles.unreadDot} />}
      </TouchableOpacity>
    );
  };

  return (
    <>
      <TouchableOpacity
        onPress={handleOpen}
        activeOpacity={0.7}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={
          hasUnread ? `Notifications, ${unreadCount} unread` : 'Notifications'
        }
        style={[styles.button, variant === 'outline' && styles.buttonOutline]}
      >
        <MaterialIcons
          name="notifications-none"
          size={22}
          color={iconColor || colors.TEXT_PRIMARY}
        />
        {hasUnread && (
          <View style={styles.badge}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {displayCount}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <TouchableOpacity
            style={styles.sheet}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation?.()}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Notifications</Text>
              <View style={styles.sheetHeaderActions}>
                {hasUnread && (
                  <TouchableOpacity
                    onPress={markAllRead}
                    activeOpacity={0.7}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.markReadText}>Mark all read</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => setOpen(false)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  style={styles.closeButton}
                >
                  <MaterialIcons name="close" size={20} color={colors.TEXT_SECONDARY} />
                </TouchableOpacity>
              </View>
            </View>

            {error ? (
              <View style={styles.emptyState}>
                <MaterialIcons name="cloud-off" size={44} color={colors.OUTLINE_VARIANT} />
                <Text style={styles.emptyTitle}>Couldn&apos;t load</Text>
                <Text style={styles.emptySubtitle}>{error}</Text>
              </View>
            ) : notifications.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialIcons
                  name="notifications-off"
                  size={44}
                  color={colors.OUTLINE_VARIANT}
                />
                <Text style={styles.emptyTitle}>You&apos;re all caught up</Text>
                <Text style={styles.emptySubtitle}>
                  New activity in your groups will show up here.
                </Text>
              </View>
            ) : (
              <FlatList
                data={notifications}
                keyExtractor={(item) => item._id}
                renderItem={renderItem}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={handleRefresh}
                    tintColor={colors.PRIMARY_CONTAINER}
                  />
                }
                ItemSeparatorComponent={() => <View style={styles.separator} />}
              />
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const makeStyles = (C) => StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  buttonOutline: {
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT,
    backgroundColor: 'transparent',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: C.PRIMARY_CONTAINER,
    borderWidth: 2,
    borderColor: C.BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    lineHeight: 12,
    color: C.TEXT_ON_PRIMARY,
    letterSpacing: -0.2,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: C.BACKGROUND,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    height: SCREEN_HEIGHT * 0.8,
    paddingBottom: 24,
    overflow: 'hidden',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.OUTLINE_VARIANT,
    marginTop: 10,
    marginBottom: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 22,
    fontWeight: '800',
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.4,
  },
  sheetHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markReadText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 13,
    color: C.PRIMARY_CONTAINER,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // List
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  separator: {
    height: 8,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: C.SURFACE,
  },
  notifRowUnread: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  notifIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  notifTitle: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    color: C.TEXT_PRIMARY,
  },
  notifSubtitle: {
    fontFamily: FONT_FAMILY.REGULAR,
    fontSize: 13,
    color: C.TEXT_SECONDARY,
    lineHeight: 18,
  },
  notifTime: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 11,
    color: C.OUTLINE,
    marginTop: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.PRIMARY_CONTAINER,
    marginTop: 6,
  },

  // Empty / error
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingVertical: 60,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 17,
    color: C.TEXT_PRIMARY,
    marginTop: 12,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default NotificationBell;
