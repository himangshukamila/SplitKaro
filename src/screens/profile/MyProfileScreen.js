import React, { useState, useMemo } from 'react';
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
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useAuthStore from '../../store/authStore';
import useGroupStore from '../../store/groupStore';
import useTheme from '../../hooks/useTheme';
import MorphingGroupStack from '../../components/MorphingGroupStack';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GROUP_CARD_WIDTH = 176;

const GROUP_ICON_THEMES = [
  { bg: 'rgba(234, 88, 12, 0.12)', icon: 'home-work', color: '#EA580C' },
  { bg: 'rgba(37, 99, 235, 0.12)', icon: 'flight', color: '#2563EB' },
  { bg: 'rgba(5, 150, 105, 0.12)', icon: 'restaurant', color: '#059669' },
  { bg: 'rgba(220, 38, 38, 0.12)', icon: 'celebration', color: '#DC2626' },
  { bg: 'rgba(124, 58, 237, 0.12)', icon: 'groups', color: '#7C3AED' },
];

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

const formatMemberSince = (dateStr) => {
  if (!dateStr) return 'Member';
  const d = new Date(dateStr);
  return `Member since ${d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`;
};

const getDangerSurface = (isDark) =>
  isDark ? 'rgba(255, 180, 171, 0.10)' : 'rgba(220, 38, 38, 0.08)';

const getDangerBorder = (isDark) =>
  isDark ? 'rgba(255, 180, 171, 0.24)' : 'rgba(220, 38, 38, 0.20)';

const getDangerIconSurface = (isDark) =>
  isDark ? 'rgba(255, 180, 171, 0.16)' : 'rgba(220, 38, 38, 0.12)';

const MyProfileScreen = ({ navigation }) => {
  const [refreshing, setRefreshing] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  const user = useAuthStore((s) => s.user) || {};
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const logout = useAuthStore((s) => s.logout);
  const storeGroups = useGroupStore((s) => s.groups);

  const groups = storeGroups.map((g, index) => ({
    _id: g._id,
    name: g.name,
    memberCount: g.members?.length || 0,
    theme: GROUP_ICON_THEMES[index % GROUP_ICON_THEMES.length],
  }));

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchProfile();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyUpi = async () => {
    if (user.upiId) {
      await Clipboard.setStringAsync(user.upiId);
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 1500);
    }
  };

  const handleEditProfile = () => {
    navigation?.navigate('EditProfile');
  };

  const handleGroupPress = (groupId) => {
    // Profile stack → jump to Home tab's stack and push GroupDetail.
    const parent = navigation?.getParent?.();
    if (parent) {
      parent.navigate('Home', { screen: 'GroupDetail', params: { groupId } });
    } else {
      navigation?.navigate('GroupDetail', { groupId });
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Log out',
      'Are you sure you want to log out? You can log back in anytime with your phone number.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: async () => {
            await logout();
            // RootNavigator switches to the auth stack automatically when
            // isAuthenticated becomes false — no manual navigation needed.
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          {user.profilePhoto ? (
            <Image source={{ uri: user.profilePhoto }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitials}>
                {getInitials(user.name)}
              </Text>
            </View>
          )}
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userPhone}>{formatPhone(user.phone)}</Text>
        </View>

        {/* Info Cards */}
        <View style={styles.infoCards}>
          {/* UPI ID Card */}
          <AnimatedCardFrame style={styles.infoCard} glowVariant="primary">
            <View style={styles.infoCardContent}>
              <Text style={styles.infoLabel}>UPI ID</Text>
              <Text style={styles.upiValue}>{user.upiId || 'Not set'}</Text>
            </View>
            <TouchableOpacity
              style={styles.copyButton}
              onPress={handleCopyUpi}
              activeOpacity={0.6}
            >
              <MaterialIcons
                name={copiedFeedback ? 'check' : 'content-copy'}
                size={22}
                color={copiedFeedback ? '#10B981' : colors.OUTLINE}
              />
            </TouchableOpacity>
          </AnimatedCardFrame>

          {/* Payment QR Card */}
          <AnimatedCardFrame
            style={styles.infoCard}
            onPress={() => setQrModalVisible(true)}
            activeOpacity={0.7}
            glowVariant="cool"
          >
            <View style={styles.infoCardContent}>
              <Text style={styles.infoLabel}>PAYMENT QR</Text>
              <Text style={styles.qrSubtext}>Tap to share or scan</Text>
            </View>
            <View style={styles.qrThumb}>
              {user.paymentQR ? (
                <Image
                  source={{ uri: user.paymentQR }}
                  style={styles.qrThumbImage}
                  resizeMode="contain"
                />
              ) : (
                <MaterialIcons
                  name="qr-code-2"
                  size={28}
                  color={colors.TEXT_SECONDARY}
                  style={{ opacity: 0.8 }}
                />
              )}
            </View>
          </AnimatedCardFrame>

          {/* Membership Card */}
          <AnimatedCardFrame style={styles.infoCard} glowVariant="warm">
            <View style={styles.membershipIcon}>
              <MaterialIcons
                name="verified-user"
                size={24}
                color={colors.PRIMARY_CONTAINER}
              />
            </View>
            <View style={styles.membershipText}>
              <Text style={styles.membershipTitle}>
                {formatMemberSince(user.createdAt)}
              </Text>
              <Text style={styles.membershipSub}>Active Splitter</Text>
            </View>
          </AnimatedCardFrame>
        </View>

        {/* Edit Profile Button */}
        <TouchableOpacity
          style={styles.editButton}
          onPress={handleEditProfile}
          activeOpacity={0.7}
        >
          <MaterialIcons name="edit" size={20} color={colors.PRIMARY_CONTAINER} />
          <Text style={styles.editButtonText}>Edit Profile</Text>
        </TouchableOpacity>

        {/* My Groups Section */}
        <View style={styles.groupsSection}>
          <View style={styles.groupsHeader}>
            <Text style={styles.groupsTitle}>My Groups</Text>
            {groups.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.6}
                onPress={() => navigation?.navigate('AllGroups')}
              >
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            )}
          </View>

          {groups.length === 0 ? (
            <View style={styles.groupsEmpty}>
              <MaterialIcons name="groups" size={36} color={colors.OUTLINE_VARIANT} />
              <Text style={styles.groupsEmptyText}>
                You haven&apos;t joined any groups yet.
              </Text>
            </View>
          ) : (
            <MorphingGroupStack
              groups={groups}
              onGroupPress={handleGroupPress}
              defaultLayout="stack"
            />
          )}
        </View>

        {/* Log Out Button */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <View style={styles.logoutIconWrap}>
            <MaterialIcons name="logout" size={18} color={colors.DUES_OWE} />
          </View>
          <Text style={styles.logoutButtonText}>Log out</Text>
        </TouchableOpacity>

        <View style={styles.footerTagline}>
          <Text style={styles.footerTaglineText}>Made with</Text>
          <MaterialIcons name="favorite" size={14} color={colors.DUES_OWE} />
          <Text style={styles.footerTaglineText}>by Anshh</Text>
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
                  No QR code uploaded yet
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.qrModalLabel}>Your Payment QR</Text>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const makeStyles = (C, isDark) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "transparent",
    },
    scrollContent: {
      paddingHorizontal: 24,
      paddingTop: 24,
      paddingBottom: 120,
    },

    // Profile Header
    profileHeader: {
      alignItems: "center",
      marginBottom: 32,
    },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      marginBottom: 16,
      borderWidth: 4,
      borderColor: "#FFFFFF",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 16,
      elevation: 6,
    },
    avatarFallback: {
      backgroundColor: C.PRIMARY_CONTAINER,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarInitials: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 28,
      color: "#FFFFFF",
    },
    userName: {
      ...TYPOGRAPHY.HEADLINE_LG,
      fontFamily: FONT_FAMILY.BOLD,
      fontWeight: "900",
      color: C.TEXT_PRIMARY,
      marginBottom: 4,
    },
    userPhone: {
      ...TYPOGRAPHY.BODY_MD,
      fontFamily: FONT_FAMILY.MEDIUM,
      color: C.TEXT_SECONDARY,
    },

    // Info Cards
    infoCards: {
      gap: 16,
      marginBottom: 32,
    },
    infoCard: {
      backgroundColor: C.SURFACE,
      padding: 20,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      shadowColor: "#1B1F3B",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    infoCardContent: {
      flex: 1,
    },
    infoLabel: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 11,
      color: C.TEXT_SECONDARY,
      letterSpacing: 2,
      textTransform: "uppercase",
      marginBottom: 4,
    },
    upiValue: {
      ...TYPOGRAPHY.TITLE_MD,
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      color: C.PRIMARY_CONTAINER,
    },
    copyButton: {
      padding: 8,
      borderRadius: 8,
    },
    qrSubtext: {
      ...TYPOGRAPHY.BODY_MD,
      color: C.TEXT_SECONDARY,
    },
    qrThumb: {
      width: 48,
      height: 48,
      borderRadius: 12,
      backgroundColor: C.SURFACE_CONTAINER_HIGH,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: C.OUTLINE_VARIANT_20,
      overflow: "hidden",
    },
    qrThumbImage: {
      width: 32,
      height: 32,
      opacity: 0.8,
    },

    // Membership
    membershipIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: "rgba(79, 70, 229, 0.08)",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 16,
    },
    membershipText: {
      flex: 1,
    },
    membershipTitle: {
      ...TYPOGRAPHY.BODY_MD,
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      color: C.TEXT_PRIMARY,
    },
    membershipSub: {
      ...TYPOGRAPHY.BODY_SM,
      color: C.TEXT_SECONDARY,
      marginTop: 2,
    },

    // Edit Button
    editButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 48,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: "rgba(79, 70, 229, 0.40)",
      marginBottom: 12,
    },
    editButtonText: {
      ...TYPOGRAPHY.LABEL_LG,
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      color: C.PRIMARY_CONTAINER,
    },

    // Appearance
    appearanceCard: {
      backgroundColor: C.SURFACE,
      borderRadius: 16,
      marginHorizontal: 0,
      marginBottom: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      shadowColor: "#1B1F3B",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 1,
    },
    appearanceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    appearanceIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: "rgba(79, 70, 229, 0.10)",
      alignItems: "center",
      justifyContent: "center",
    },
    appearanceTextWrap: {
      flex: 1,
    },
    appearanceTitle: {
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      fontSize: 15,
      color: C.TEXT_PRIMARY,
    },
    appearanceSubtitle: {
      fontFamily: FONT_FAMILY.REGULAR,
      fontSize: 12,
      color: C.TEXT_SECONDARY,
      marginTop: 1,
    },

    // Groups Section
    groupsSection: {
      marginBottom: 24,
      marginTop: 36,
    },
    groupsHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 20,
    },
    groupsTitle: {
      ...TYPOGRAPHY.TITLE_LG,
      fontFamily: FONT_FAMILY.BOLD,
      color: C.TEXT_PRIMARY,
      letterSpacing: -0.3,
    },
    viewAllText: {
      ...TYPOGRAPHY.LABEL_MD,
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      color: C.PRIMARY_CONTAINER,
    },
    groupsList: {
      gap: 16,
      paddingRight: 8,
    },
    groupCard: {
      width: GROUP_CARD_WIDTH,
      backgroundColor: C.SURFACE,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: "#FFFFFF",
      shadowColor: "#1B1F3B",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
      elevation: 3,
    },
    groupIconWrap: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    groupName: {
      ...TYPOGRAPHY.LABEL_LG,
      fontFamily: FONT_FAMILY.BOLD,
      color: C.TEXT_PRIMARY,
      marginBottom: 4,
    },
    groupMembers: {
      ...TYPOGRAPHY.BODY_SM,
      color: C.TEXT_SECONDARY,
    },
    groupsEmpty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 32,
      gap: 10,
    },
    groupsEmptyText: {
      ...TYPOGRAPHY.BODY_SM,
      color: C.TEXT_SECONDARY,
      textAlign: 'center',
    },

    // Log Out Button
    logoutButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      alignSelf: "center",
      minWidth: 156,
      height: 52,
      paddingHorizontal: 18,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: getDangerBorder(isDark),
      marginTop: "30%",
      backgroundColor: getDangerSurface(isDark),
      shadowColor: isDark ? "#000000" : "rgba(220, 38, 38, 0.35)",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isDark ? 0.24 : 0.10,
      shadowRadius: 18,
      elevation: isDark ? 0 : 2,
    },
    logoutIconWrap: {
      width: 30,
      height: 30,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: getDangerIconSurface(isDark),
    },
    logoutButtonText: {
      ...TYPOGRAPHY.LABEL_LG,
      fontFamily: FONT_FAMILY.SEMI_BOLD,
      fontSize: 15,
      color: C.DUES_OWE,
      letterSpacing: 0.2,
    },
    footerTagline: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginTop: 18,
    },
    footerTaglineText: {
      ...TYPOGRAPHY.BODY_SM,
      fontFamily: FONT_FAMILY.MEDIUM,
      color: C.TEXT_SECONDARY,
    },

    // QR Modal
    qrModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.85)",
      justifyContent: "center",
      alignItems: "center",
    },
    qrModalClose: {
      position: "absolute",
      top: 60,
      right: 24,
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "rgba(255, 255, 255, 0.15)",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    },
    qrModalContent: {
      width: SCREEN_WIDTH - 80,
      height: SCREEN_WIDTH - 80,
      backgroundColor: "#FFFFFF",
      borderRadius: 24,
      padding: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    qrModalImage: {
      width: "100%",
      height: "100%",
    },
    qrModalPlaceholder: {
      alignItems: "center",
      justifyContent: "center",
      gap: 16,
    },
    qrModalPlaceholderText: {
      ...TYPOGRAPHY.BODY_MD,
      color: C.TEXT_SECONDARY,
    },
    qrModalLabel: {
      ...TYPOGRAPHY.LABEL_MD,
      color: "#FFFFFF",
      marginTop: 24,
      opacity: 0.7,
    },
  });

export default MyProfileScreen;
