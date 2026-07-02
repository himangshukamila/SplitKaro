import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useAuthStore from '../../store/authStore';
import useGroupStore from '../../store/groupStore';
import useTheme from '../../hooks/useTheme';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

const GROUP_NAME_MIN = 2;
const GROUP_NAME_MAX = 40;

const CreateGroupScreen = ({ navigation }) => {
  const [groupName, setGroupName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isCreated, setIsCreated] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const [nameError, setNameError] = useState('');
  const [copied, setCopied] = useState(false);
  const [createdGroupId, setCreatedGroupId] = useState(null);

  const user = useAuthStore((s) => s.user) || { name: 'You', profilePhoto: null };
  const storeCreateGroup = useGroupStore((s) => s.createGroup);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const validateName = (value) => {
    if (value.length < GROUP_NAME_MIN) return 'Group name must be at least 2 characters.';
    if (value.length > GROUP_NAME_MAX) return 'Group name must be under 40 characters.';
    return '';
  };

  const handleCreate = async () => {
    const trimmed = groupName.trim();
    const err = validateName(trimmed);
    setNameError(err);
    if (err) return;

    setIsCreating(true);
    try {
      const group = await storeCreateGroup({ name: trimmed });
      setGroupCode(group.code);
      setCreatedGroupId(group._id);
      setIsCreated(true);
    } catch {
      // TODO: show toast with error
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await Clipboard.setStringAsync(groupCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // TODO: show toast with error
    }
  };

  const handleInvite = async () => {
    // TODO: use Share API to share group code
    // Share.share({ message: `Join my SplitKaro group! Use code: ${groupCode}` });
  };

  const handleDone = () => {
    if (createdGroupId) {
      navigation.replace('GroupDetail', { groupId: createdGroupId });
    } else {
      navigation.goBack();
    }
  };

  const isNameValid = groupName.trim().length >= GROUP_NAME_MIN;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.headerBar}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <MaterialIcons name="arrow-back" size={24} color={colors.TEXT_SECONDARY} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Create a Group</Text>
        </View>
        <TouchableOpacity style={styles.headerAvatar} activeOpacity={0.8}>
          {user.profilePhoto ? (
            <Image source={{ uri: user.profilePhoto }} style={styles.headerAvatarImg} />
          ) : (
            <View style={[styles.headerAvatarImg, styles.headerAvatarPlaceholder]}>
              <MaterialIcons name="person" size={20} color={colors.TEXT_SECONDARY} />
            </View>
          )}
        </TouchableOpacity>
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
          {/* Group Name Input */}
          <View style={styles.inputSection}>
            <View style={styles.inputGroup}>
              <View style={styles.floatingLabelContainer}>
                <Text
                  style={[
                    styles.floatingLabel,
                    { color: nameError ? '#BA1A1A' : colors.PRIMARY_CONTAINER },
                  ]}
                >
                  Group Name
                </Text>
              </View>
              <View
                style={[
                  styles.inputRow,
                  nameFocused && styles.inputRowFocused,
                  nameError !== '' && styles.inputRowError,
                ]}
              >
                <TextInput
                  style={styles.textInput}
                  value={groupName}
                  onChangeText={(t) => {
                    setGroupName(t);
                    if (nameError) setNameError('');
                  }}
                  placeholder="e.g. Weekend Trip to Goa"
                  placeholderTextColor={colors.OUTLINE_VARIANT}
                  maxLength={GROUP_NAME_MAX}
                  editable={!isCreated}
                  onFocus={() => setNameFocused(true)}
                  onBlur={() => {
                    setNameFocused(false);
                    if (groupName.trim().length > 0)
                      setNameError(validateName(groupName.trim()));
                  }}
                />
              </View>
              {nameError !== '' && <Text style={styles.errorText}>{nameError}</Text>}
            </View>
          </View>

          {/* Pre-creation: Create button */}
          {!isCreated && (
            <View style={styles.createSection}>
              <TouchableOpacity
                style={[
                  styles.createButton,
                  (!isNameValid || isCreating) && styles.createButtonDisabled,
                ]}
                onPress={handleCreate}
                disabled={!isNameValid || isCreating}
                activeOpacity={0.85}
              >
                {isCreating ? (
                  <ActivityIndicator color={colors.TEXT_ON_PRIMARY} size="small" />
                ) : (
                  <Text style={styles.createButtonText}>Create Group</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Post-creation: Code + Members */}
          {isCreated && (
            <>
              {/* Code Section */}
              <View style={styles.codeSection}>
                <Text style={styles.codeSectionLabel}>
                  Share this code with your friends
                </Text>
                <View style={styles.codeBox}>
                  <View style={styles.codeBoxAccent} />
                  <Text style={styles.codeText}>
                    {groupCode.split('').join(' ')}
                  </Text>
                  <TouchableOpacity
                    onPress={handleCopyCode}
                    style={styles.copyButton}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons
                      name={copied ? 'check' : 'content-copy'}
                      size={16}
                      color={colors.PRIMARY_CONTAINER}
                    />
                    <Text style={styles.copyButtonText}>
                      {copied ? 'COPIED!' : 'COPY CODE'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.inviteButton}
                  onPress={handleInvite}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="share" size={22} color={colors.TEXT_ON_PRIMARY} />
                  <Text style={styles.inviteButtonText}>Invite Members</Text>
                </TouchableOpacity>
              </View>

              {/* Members Section */}
              <View style={styles.membersSection}>
                <View style={styles.membersSectionHeader}>
                  <Text style={styles.membersSectionTitle}>Group Members</Text>
                  <View style={styles.memberCountBadge}>
                    <Text style={styles.memberCountText}>1 MEMBER</Text>
                  </View>
                </View>

                {/* Creator card */}
                <AnimatedCardFrame style={styles.memberCard} glowVariant="primary">
                  <View style={styles.memberAvatarWrap}>
                    {user.profilePhoto ? (
                      <Image
                        source={{ uri: user.profilePhoto }}
                        style={styles.memberAvatar}
                      />
                    ) : (
                      <View style={[styles.memberAvatar, styles.memberAvatarPlaceholder]}>
                        <MaterialIcons
                          name="person"
                          size={28}
                          color={colors.TEXT_SECONDARY}
                        />
                      </View>
                    )}
                  </View>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>You</Text>
                    <Text style={styles.memberRole}>Creator</Text>
                  </View>
                  <View style={styles.adminBadge}>
                    <Text style={styles.adminBadgeText}>ADMIN</Text>
                  </View>
                </AnimatedCardFrame>

                {/* Waiting placeholder */}
                <AnimatedCardFrame style={styles.waitingCard} glowVariant="warm">
                  <MaterialIcons
                    name="person-add"
                    size={18}
                    color={colors.OUTLINE}
                  />
                  <Text style={styles.waitingText}>
                    Waiting for friends to join...
                  </Text>
                </AnimatedCardFrame>
              </View>
            </>
          )}
        </ScrollView>

        {/* Bottom Done Button */}
        {isCreated && (
          <View style={styles.bottomBar}>
            <TouchableOpacity
              style={styles.doneButton}
              onPress={handleDone}
              activeOpacity={0.85}
            >
              <Text style={styles.doneButtonText}>Done</Text>
              <MaterialIcons
                name="check-circle"
                size={22}
                color={colors.TEXT_ON_PRIMARY}
              />
            </TouchableOpacity>
          </View>
        )}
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
  headerTitle: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 24,
    letterSpacing: -0.5,
    color: C.TEXT_PRIMARY,
  },
  headerAvatar: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  headerAvatarImg: {
    width: 40,
    height: 40,
    borderRadius: 16,
  },
  headerAvatarPlaceholder: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Scroll
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 120,
  },

  // Input section
  inputSection: {
    marginTop: 32,
  },
  inputGroup: {
    position: 'relative',
  },
  floatingLabelContainer: {
    position: 'absolute',
    top: -10,
    left: 16,
    zIndex: 1,
    backgroundColor: C.BACKGROUND,
    paddingHorizontal: 4,
  },
  floatingLabel: {
    ...TYPOGRAPHY.LABEL_SM,
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    letterSpacing: 0.5,
  },
  inputRow: {
    height: 56,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: C.OUTLINE_VARIANT_40,
    borderRadius: 16,
    backgroundColor: C.SURFACE,
    justifyContent: 'center',
  },
  inputRowFocused: {
    borderColor: C.PRIMARY_CONTAINER,
  },
  inputRowError: {
    borderColor: '#BA1A1A',
  },
  textInput: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_PRIMARY,
    height: '100%',
    padding: 0,
  },
  errorText: {
    ...TYPOGRAPHY.BODY_SM,
    color: '#BA1A1A',
    marginTop: 6,
    marginLeft: 16,
  },

  // Create button (pre-creation)
  createSection: {
    marginTop: 32,
  },
  createButton: {
    height: 56,
    backgroundColor: C.PRIMARY_CTA,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(53, 37, 205, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 32,
    elevation: 8,
  },
  createButtonDisabled: {
    opacity: 0.5,
  },
  createButtonText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 16,
    color: C.TEXT_ON_PRIMARY,
  },

  // Code section (post-creation)
  codeSection: {
    marginTop: 48,
  },
  codeSectionLabel: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginBottom: 16,
  },
  codeBox: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(199, 196, 216, 0.30)',
    overflow: 'hidden',
  },
  codeBoxAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: C.PRIMARY_CONTAINER,
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 40,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
    letterSpacing: 8,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  copyButtonText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 14,
    color: C.PRIMARY_CONTAINER,
  },
  inviteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: 56,
    backgroundColor: C.PRIMARY_CONTAINER,
    borderRadius: 16,
    marginTop: 16,
    shadowColor: 'rgba(79, 70, 229, 0.25)',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  inviteButtonText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 18,
    color: C.TEXT_ON_PRIMARY,
  },

  // Members section
  membersSection: {
    marginTop: 64,
  },
  membersSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  membersSectionTitle: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  memberCountBadge: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  memberCountText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    color: C.TEXT_SECONDARY,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  // Member card
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: C.SURFACE,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 20,
    elevation: 1,
    borderWidth: 1,
    borderColor: 'rgba(199, 196, 216, 0.10)',
  },
  memberAvatarWrap: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  memberAvatar: {
    width: 56,
    height: 56,
    borderRadius: 16,
  },
  memberAvatarPlaceholder: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 18,
    color: C.TEXT_PRIMARY,
  },
  memberRole: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
  adminBadge: {
    backgroundColor: 'rgba(79, 70, 229, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(79, 70, 229, 0.10)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
  },
  adminBadgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 12,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },

  // Waiting card
  waitingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.OUTLINE_VARIANT_40,
  },
  waitingText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.OUTLINE,
  },

  // Bottom bar
  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: C.GLASS.FLOATING.backgroundColor,
  },
  doneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 64,
    backgroundColor: C.PRIMARY_CTA,
    borderRadius: 16,
    shadowColor: 'rgba(53, 37, 205, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 32,
    elevation: 8,
  },
  doneButtonText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 18,
    color: C.TEXT_ON_PRIMARY,
  },
});

export default CreateGroupScreen;
