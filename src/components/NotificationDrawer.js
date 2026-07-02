import React, { useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  FlatList,
  Image,
  ActivityIndicator,
  Platform,
  Modal,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import useTheme from '../hooks/useTheme';
import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useNotificationStore from '../store/notificationStore';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.85, 380);

// Dynamic badge config — resolved per render so dark/light colors apply
const getBadgeConfig = (C) => ({
  expense_added: { icon: 'restaurant', bg: C.PRIMARY_CONTAINER },
  payment_submitted: { icon: 'receipt-long', bg: '#313BA4' },
  payment_confirmed: { icon: 'check-circle', bg: '#16A34A' },
  payment_disputed: { icon: 'report', bg: C.DUES_OWE },
  member_joined: { icon: 'group-add', bg: C.PRIMARY_CONTAINER, isSystem: true },
  member_removed: { icon: 'person-remove', bg: C.DUES_OWE, isSystem: true },
});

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

const DrawerContent = ({ onClose, onNotificationPress }) => {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(SCREEN_WIDTH)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const BADGE_CONFIG = useMemo(() => getBadgeConfig(colors), [colors]);

  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const storeError = useNotificationStore((s) => s.error);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const storeMarkAllRead = useNotificationStore((s) => s.markAllRead);
  const markOneRead = useNotificationStore((s) => s.markOneRead);

  const [loading, setLoading] = React.useState(false);

  useEffect(() => {
    // Slide in on mount
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: SCREEN_WIDTH - DRAWER_WIDTH,
        useNativeDriver: true,
        damping: 20,
        stiffness: 200,
        mass: 0.8,
      }),
      Animated.timing(backdropAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();

    // Fetch notifications
    const load = async () => {
      setLoading(true);
      try {
        await fetchNotifications();
      } catch {
        // Error handled in store
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [backdropAnim, fetchNotifications, slideAnim]);

  const handleClose = useCallback(() => {
    // Slide out then close modal
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: SCREEN_WIDTH,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  }, [backdropAnim, onClose, slideAnim]);

  const handleItemPress = useCallback((notification) => {
    if (!notification.read) {
      markOneRead(notification._id).catch(() => {});
    }
    if (onNotificationPress) {
      onNotificationPress(notification);
    }
    handleClose();
  }, [handleClose, markOneRead, onNotificationPress]);

  const renderNotificationText = useCallback((notification) => {
    const { type, actor, title } = notification;
    const config = BADGE_CONFIG[type] || BADGE_CONFIG.expense_added;

    if (config.isSystem || !actor?.name) {
      return (
        <Text style={styles.notifText} numberOfLines={2}>
          {title}
        </Text>
      );
    }

    const actorName = actor?.name || 'Someone';
    const safeTitle = title || '';
    const rest = safeTitle.startsWith(actorName)
      ? safeTitle.slice(actorName.length)
      : ` ${safeTitle}`;

    return (
      <Text style={styles.notifText} numberOfLines={2}>
        <Text style={styles.notifTextBold}>{actorName}</Text>
        {rest}
      </Text>
    );
  }, [BADGE_CONFIG, styles.notifText, styles.notifTextBold]);

  const renderItem = useCallback(({ item: notification }) => {
    const config = BADGE_CONFIG[notification.type] || BADGE_CONFIG.expense_added;
    const isUnread = !notification.read;
    const isSystem = config.isSystem;

    return (
      <TouchableOpacity
        style={[styles.notifItem, isUnread && styles.notifItemUnread]}
        onPress={() => handleItemPress(notification)}
        activeOpacity={0.6}
      >
        {isUnread && <View style={styles.unreadDot} />}

        <View style={styles.avatarWrap}>
          {isSystem ? (
            <View style={styles.systemAvatar}>
              <MaterialIcons name={config.icon} size={20} color={colors.PRIMARY_CONTAINER} />
            </View>
          ) : notification.actor?.profilePhoto ? (
            <Image source={{ uri: notification.actor.profilePhoto }} style={styles.avatar} />
          ) : notification.actor?.name ? (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitials}>{getInitials(notification.actor?.name)}</Text>
            </View>
          ) : (
            <View style={styles.systemAvatar}>
              <MaterialIcons name={config.icon} size={20} color={colors.PRIMARY_CONTAINER} />
            </View>
          )}
          {!isSystem && (
            <View style={[styles.typeBadge, { backgroundColor: config.bg }]}>
              <MaterialIcons name={config.icon} size={10} color="#FFFFFF" />
            </View>
          )}
        </View>

        <View style={styles.notifContent}>
          {renderNotificationText(notification)}
          <Text style={styles.notifTime}>{formatTimeAgo(notification.createdAt)}</Text>
        </View>
      </TouchableOpacity>
    );
  }, [BADGE_CONFIG, colors.PRIMARY_CONTAINER, handleItemPress, renderNotificationText, styles]);

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconWrap}>
        <MaterialIcons
          name={storeError ? 'cloud-off' : 'notifications-none'}
          size={48}
          color={colors.OUTLINE_VARIANT}
        />
      </View>
      <Text style={styles.emptyTitle}>
        {storeError ? 'Oops!' : 'No updates yet'}
      </Text>
      <Text style={styles.emptySubtext}>
        {storeError
          ? 'Could not load notifications.\nPull down to retry.'
          : 'When your group has activity,\nnotifications will appear here.'}
      </Text>
    </View>
  );

  return (
    <View style={styles.modalContainer}>
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: backdropAnim }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={handleClose}
        />
      </Animated.View>

      {/* Drawer */}
      <Animated.View
        style={[
          styles.drawer,
          { transform: [{ translateX: slideAnim }] },
        ]}
      >
        {/* Header */}
        <View style={[styles.drawerHeader, { paddingTop: insets.top + 16 }]}>
          <View style={styles.drawerHeaderLeft}>
            <MaterialIcons name="notifications" size={22} color={colors.PRIMARY_CONTAINER} />
            <Text style={styles.drawerTitle}>Notifications</Text>
            {unreadCount > 0 && (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            )}
          </View>
          <TouchableOpacity
            onPress={handleClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.closeButton}
          >
            <MaterialIcons name="close" size={22} color={colors.TEXT_SECONDARY} />
          </TouchableOpacity>
        </View>

        {/* Mark all read */}
        {unreadCount > 0 && (
          <TouchableOpacity
            onPress={storeMarkAllRead}
            style={styles.markAllReadRow}
            activeOpacity={0.6}
          >
            <MaterialIcons name="done-all" size={16} color={colors.PRIMARY_CONTAINER} />
            <Text style={styles.markAllReadText}>Mark all as read</Text>
          </TouchableOpacity>
        )}

        <View style={styles.divider} />

        {/* Content */}
        {loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color={colors.PRIMARY_CONTAINER} />
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : (
          <FlatList
            data={notifications}
            keyExtractor={(item) => item._id}
            renderItem={renderItem}
            contentContainerStyle={[
              notifications.length === 0 ? styles.emptyListContent : styles.listContent,
              { paddingBottom: insets.bottom + 16 },
            ]}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={renderEmpty}
            ItemSeparatorComponent={() => <View style={styles.itemSeparator} />}
          />
        )}
      </Animated.View>
    </View>
  );
};

const NotificationDrawer = ({ visible, onClose, onNotificationPress }) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar backgroundColor="rgba(27, 31, 59, 0.4)" barStyle="light-content" />
      {visible && <DrawerContent onClose={onClose} onNotificationPress={onNotificationPress} />}
    </Modal>
  );
};

const makeStyles = (C) => StyleSheet.create({
  modalContainer: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(27, 31, 59, 0.4)',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: C.BACKGROUND,
    borderTopLeftRadius: 24,
    borderBottomLeftRadius: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#1B1F3B',
        shadowOffset: { width: -8, height: 0 },
        shadowOpacity: 0.15,
        shadowRadius: 24,
      },
      android: { elevation: 16 },
      default: {
        shadowColor: '#1B1F3B',
        shadowOffset: { width: -8, height: 0 },
        shadowOpacity: 0.15,
        shadowRadius: 24,
      },
    }),
  },

  // Header
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  drawerHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerTitle: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 20,
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.3,
  },
  countBadge: {
    backgroundColor: C.PRIMARY_CONTAINER,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 11,
    color: '#FFFFFF',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Mark all read
  markAllReadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  markAllReadText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 13,
    color: C.PRIMARY_CONTAINER,
  },

  divider: {
    height: 1,
    backgroundColor: C.OUTLINE_VARIANT_20,
    marginHorizontal: 20,
  },

  // List
  listContent: {
    paddingVertical: 8,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  itemSeparator: {
    height: 1,
    backgroundColor: C.OUTLINE_VARIANT_20,
    marginHorizontal: 20,
  },

  // Notification Item
  notifItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  notifItemUnread: {
    backgroundColor: 'rgba(79, 70, 229, 0.04)',
  },
  unreadDot: {
    position: 'absolute',
    left: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.PRIMARY_CONTAINER,
  },

  // Avatar
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
  },
  avatarFallback: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 14,
    color: C.TEXT_SECONDARY,
  },
  systemAvatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(79, 70, 229, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.BACKGROUND,
  },

  // Content
  notifContent: {
    flex: 1,
  },
  notifText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_PRIMARY,
    lineHeight: 18,
    marginBottom: 3,
  },
  notifTextBold: {
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  notifTime: {
    fontFamily: FONT_FAMILY.REGULAR,
    fontSize: 11,
    color: C.TEXT_SECONDARY,
  },

  // Empty
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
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
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Loading
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
  },
});

export default NotificationDrawer;
