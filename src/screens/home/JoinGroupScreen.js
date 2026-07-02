import React, { useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useGroupStore from '../../store/groupStore';
import useTheme from '../../hooks/useTheme';
import NotificationBell from '../../components/NotificationBell';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

const CODE_LENGTH = 6;
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HORIZONTAL_PADDING = 24;
const BOX_GAP = 10;
const AVAILABLE_WIDTH = SCREEN_WIDTH - HORIZONTAL_PADDING * 2;
const BOX_WIDTH = Math.floor(
  (AVAILABLE_WIDTH - BOX_GAP * (CODE_LENGTH - 1)) / CODE_LENGTH,
);
const BOX_HEIGHT = 58;

const MAX_VISIBLE_AVATARS = 3;

const JoinGroupScreen = ({ navigation }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [joinedGroup, setJoinedGroup] = useState(null);
  const hiddenInputRef = useRef(null);

  const storeJoinGroup = useGroupStore((s) => s.joinGroup);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const handleCodeChange = (text) => {
    const cleaned = text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, CODE_LENGTH);
    setCode(cleaned);
    if (error) setError('');
    if (joinedGroup) setJoinedGroup(null);
  };

  const focusInput = () => {
    hiddenInputRef.current?.focus();
  };

  const isCodeComplete = code.length === CODE_LENGTH;

  const handleJoin = async () => {
    if (!isCodeComplete || isJoining) return;

    setIsJoining(true);
    setError('');
    try {
      const group = await storeJoinGroup({ code });
      setJoinedGroup(group);

      // Navigate to group after a brief delay so user sees the preview
      setTimeout(() => {
        navigation.replace('GroupDetail', { groupId: group._id });
      }, 1500);
    } catch (err) {
      const errorCode = err?.response?.data?.error?.code;
      if (errorCode === 'ALREADY_IN_GROUP') {
        setError("You're already a member of this group.");
      } else {
        setError('No group found with this code. Double check and try again.');
      }
    } finally {
      setIsJoining(false);
    }
  };

  const renderAvatar = (member, index) => {
    const id = member?._id || (typeof member === 'string' ? member : `member-${index}`);
    return (
      <View
        key={id}
        style={[styles.avatarCircle, index > 0 && { marginLeft: -12 }]}
      >
        {member?.profilePhoto ? (
          <Image source={{ uri: member.profilePhoto }} style={styles.avatarImage} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <MaterialIcons name="person" size={18} color={colors.TEXT_SECONDARY} />
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.headerBar}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
          >
            <MaterialIcons name="arrow-back" size={24} color={colors.TEXT_SECONDARY} />
          </TouchableOpacity>
          <Text style={styles.brandName}>Join Group</Text>
        </View>
        <NotificationBell variant="ghost" iconColor={colors.OUTLINE} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero */}
          <View style={styles.heroSection}>
            <Text style={styles.heading}>Join a Group</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit group code shared by your friend
            </Text>
          </View>

          {/* Code Input Boxes */}
          <View style={styles.codeSection}>
            <TouchableOpacity
              activeOpacity={1}
              onPress={focusInput}
              style={styles.codeRow}
            >
              {Array.from({ length: CODE_LENGTH }).map((_, index) => {
                const char = code[index] || '';
                const isFilled = char !== '';
                const isCurrent = index === code.length && code.length < CODE_LENGTH;
                const hasError = error !== '' && isCodeComplete;

                return (
                  <View
                    key={index}
                    style={[
                      styles.codeBox,
                      isCurrent && styles.codeBoxFocused,
                      hasError && styles.codeBoxError,
                    ]}
                  >
                    {isFilled ? (
                      <Text style={styles.codeChar}>{char}</Text>
                    ) : (
                      <View style={styles.codePlaceholderDot} />
                    )}
                  </View>
                );
              })}
            </TouchableOpacity>

            {/* Hidden input */}
            <TextInput
              ref={hiddenInputRef}
              style={styles.hiddenInput}
              value={code}
              onChangeText={handleCodeChange}
              autoCapitalize="characters"
              maxLength={CODE_LENGTH}
              autoFocus
              caretHidden
            />

            {/* Error message */}
            {error !== '' && (
              <View style={styles.errorRow}>
                <MaterialIcons name="error" size={18} color="#BA1A1A" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>

          {/* Join Button */}
          <View style={styles.ctaSection}>
            <TouchableOpacity
              style={[
                styles.joinButton,
                (!isCodeComplete || isJoining) && styles.joinButtonDisabled,
              ]}
              onPress={handleJoin}
              disabled={!isCodeComplete || isJoining}
              activeOpacity={0.85}
            >
              {isJoining ? (
                <ActivityIndicator color={colors.TEXT_ON_PRIMARY} size="small" />
              ) : (
                <Text style={styles.joinButtonText}>Join Group</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Success Preview Card */}
          {joinedGroup && (
            <AnimatedCardFrame style={styles.previewCard} glowVariant="success">
              <View style={styles.previewHeader}>
                <View>
                  <Text style={styles.previewLabel}>YOU&apos;RE JOINING:</Text>
                  <Text style={styles.previewGroupName}>{joinedGroup.name}</Text>
                </View>
                <View style={styles.memberCountPill}>
                  <MaterialIcons name="group" size={16} color={colors.TEXT_SECONDARY} />
                  <Text style={styles.memberCountText}>
                    {joinedGroup.members.length} members
                  </Text>
                </View>
              </View>

              <View style={styles.previewAvatarRow}>
                {joinedGroup.members
                  .slice(0, MAX_VISIBLE_AVATARS)
                  .map((m, i) => renderAvatar(m, i))}
                {joinedGroup.members.length > MAX_VISIBLE_AVATARS && (
                  <View key="overflow" style={[styles.avatarCircle, { marginLeft: -12 }]}>
                    <View style={styles.avatarExtra}>
                      <Text style={styles.avatarExtraText}>
                        +{joinedGroup.members.length - MAX_VISIBLE_AVATARS}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </AnimatedCardFrame>
          )}

          {/* Security Info Card */}
          <AnimatedCardFrame style={styles.infoCard} glowVariant="cool">
            <View style={styles.infoIconWrap}>
              <MaterialIcons name="lock" size={24} color={colors.PRIMARY_CONTAINER} />
            </View>
            <View style={styles.infoTextBlock}>
              <Text style={styles.infoTitle}>Secure Splitting</Text>
              <Text style={styles.infoBody}>
                Only members with the code can see transactions.
              </Text>
            </View>
          </AnimatedCardFrame>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const makeStyles = (C) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.BACKGROUND,
  },
  flex: {
    flex: 1,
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
    shadowOpacity: 0.12,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    padding: 4,
  },
  headerAvatarWrap: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 16,
  },
  headerAvatarPlaceholder: {
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -1,
    color: C.TEXT_PRIMARY,
  },
  notifButton: {
    padding: 8,
  },

  // Scroll
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 32,
    paddingBottom: 48,
  },

  // Hero
  heroSection: {
    marginBottom: 40,
    alignItems: 'center',
  },
  heading: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 32,
    letterSpacing: -0.5,
    color: C.TEXT_PRIMARY,
    marginBottom: 12,
  },
  subtitle: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 21,
  },

  // Code input
  codeSection: {
    marginBottom: 32,
  },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: BOX_GAP,
  },
  codeBox: {
    width: BOX_WIDTH,
    height: BOX_HEIGHT,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: C.OUTLINE_VARIANT_40,
    backgroundColor: C.SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBoxFocused: {
    borderColor: C.PRIMARY_CONTAINER,
  },
  codeBoxError: {
    borderColor: '#BA1A1A',
  },
  codeChar: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 22,
    color: C.TEXT_PRIMARY,
  },
  codePlaceholderDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.OUTLINE_VARIANT,
    opacity: 0.5,
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  errorText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: '#BA1A1A',
  },

  // CTA
  ctaSection: {
    marginBottom: 32,
  },
  joinButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(53, 37, 205, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 6,
  },
  joinButtonDisabled: {
    opacity: 0.5,
  },
  joinButtonText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 16,
    color: C.TEXT_ON_PRIMARY,
    letterSpacing: 0.5,
  },

  // Preview Card
  previewCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    marginBottom: 32,
    gap: 16,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  previewLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  previewGroupName: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  memberCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  memberCountText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 12,
    color: C.TEXT_SECONDARY,
  },
  previewAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.SURFACE,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarPlaceholder: {
    flex: 1,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarExtra: {
    flex: 1,
    backgroundColor: C.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarExtraText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    color: C.TEXT_ON_PRIMARY,
  },

  // Info Card
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 20,
    padding: 20,
  },
  infoIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: C.SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  infoTitle: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 2,
  },
  infoTextBlock: {
    flex: 1,
  },
  infoBody: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
  },
});

export default JoinGroupScreen;
