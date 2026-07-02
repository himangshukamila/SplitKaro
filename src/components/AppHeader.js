import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import useTheme from '../hooks/useTheme';
import useAuthStore from '../store/authStore';
import { FONT_FAMILY } from '../constants/typography';

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

/**
 * App-wide top header bar.
 *
 * Left  — app icon + "SplitKaro" wordmark
 * Right — optional theme toggle + notification bell + user avatar
 *
 * Props:
 *   navigation   — React Navigation navigation object (for profile tap)
 *   showThemeToggle — if true, renders a theme icon button
 *   onBellPress  — if provided, renders the notification bell with unreadCount badge
 *   unreadCount  — number of unread notifications (default 0)
 */
const AppHeader = ({
  navigation,
  showThemeToggle = false,
  onBellPress,
  unreadCount = 0,
}) => {
  const { colors, isDark, toggleTheme } = useTheme();
  const user = useAuthStore((s) => s.user) || {};
  const themeIconProgress = useRef(new Animated.Value(isDark ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(themeIconProgress, {
      toValue: isDark ? 1 : 0,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isDark, themeIconProgress]);

  const darkIconStyle = {
    opacity: themeIconProgress,
    transform: [
      {
        scale: themeIconProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.84, 1],
        }),
      },
      {
        rotate: themeIconProgress.interpolate({
          inputRange: [0, 1],
          outputRange: ['-28deg', '0deg'],
        }),
      },
    ],
  };

  const lightIconStyle = {
    opacity: themeIconProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0],
    }),
    transform: [
      {
        scale: themeIconProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0.84],
        }),
      },
      {
        rotate: themeIconProgress.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '28deg'],
        }),
      },
    ],
  };

  return (
    <View style={styles.container}>
      {/* ── Left: icon + wordmark ─────────────────────── */}
      <View style={styles.left}>
        <Image
          source={require('../../assets/images/appicon.png')}
          style={styles.logo}
          resizeMode="cover"
        />
        <Text style={[styles.appName, { color: colors.PRIMARY }]}>SplitKaro</Text>
      </View>

      {/* ── Right: bell + avatar ──────────────────────── */}
      <View style={styles.right}>
        {showThemeToggle && (
          <TouchableOpacity
            onPress={toggleTheme}
            style={[
              styles.themeButton,
              { backgroundColor: colors.SURFACE_CONTAINER_LOW },
            ]}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <View style={styles.themeIconWrap}>
              <Animated.View style={[styles.themeIconLayer, lightIconStyle]}>
                <MaterialIcons
                  name="light-mode"
                  size={22}
                  color={colors.PRIMARY_CONTAINER}
                />
              </Animated.View>
              <Animated.View style={[styles.themeIconLayer, darkIconStyle]}>
                <MaterialIcons
                  name="dark-mode"
                  size={22}
                  color={colors.PRIMARY_CONTAINER}
                />
              </Animated.View>
            </View>
          </TouchableOpacity>
        )}

        {onBellPress && (
          <TouchableOpacity
            onPress={onBellPress}
            style={styles.bellButton}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <MaterialIcons
              name={unreadCount > 0 ? 'notifications' : 'notifications-none'}
              size={24}
              color={colors.PRIMARY_CONTAINER}
            />
            {unreadCount > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.DUES_OWE }]}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => navigation?.navigate('Profile')}
          activeOpacity={0.75}
          style={[styles.avatarButton, { borderColor: colors.PRIMARY_CONTAINER + '33' }]}
        >
          {user.profilePhoto ? (
            <Image source={{ uri: user.profilePhoto }} style={styles.avatar} />
          ) : (
            <View
              style={[
                styles.avatar,
                styles.avatarFallback,
                { backgroundColor: colors.SURFACE_CONTAINER_HIGH },
              ]}
            >
              <Text style={[styles.avatarInitials, { color: colors.TEXT_SECONDARY }]}>
                {getInitials(user.name)}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 8,
  },
  appName: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  themeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeIconWrap: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeIconLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellButton: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 9,
    color: '#FFFFFF',
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 13,
  },
});

export default AppHeader;
