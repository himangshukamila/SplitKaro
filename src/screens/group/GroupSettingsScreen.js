import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  Alert,
  Share,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useAuthStore from '../../store/authStore';
import useGroupStore from '../../store/groupStore';
import useTheme from '../../hooks/useTheme';
import AnimatedCardFrame from '../../components/AnimatedCardFrame';

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

const formatJoinDate = (dateStr) => {
  if (!dateStr) return '';
  const now = new Date();
  const d = new Date(dateStr);
  const diffMs = now - d;
  const days = Math.floor(diffMs / 86400000);
  if (days === 0) return 'Joined today';
  if (days === 1) return 'Joined yesterday';
  if (days < 7) return `Joined ${days} days ago`;
  return `Joined ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
};

const GroupSettingsScreen = ({ navigation, route }) => {
  const groupId = route?.params?.groupId;
  const [refreshing, setRefreshing] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);

  const currentUserId = useAuthStore((s) => s.user?._id);
  const group = useGroupStore((s) => s.activeGroup);
  const fetchGroupDetail = useGroupStore((s) => s.fetchGroupDetail);
  const storeRenameGroup = useGroupStore((s) => s.renameGroup);
  const storeRemoveMember = useGroupStore((s) => s.removeMember);
  const storeDeleteGroup = useGroupStore((s) => s.deleteGroup);

  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const isAdmin = group?.admin?._id === currentUserId || group?.admin === currentUserId;

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchGroupDetail(groupId);
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyCode = async () => {
    await Clipboard.setStringAsync(group.code);
    setCopiedFeedback(true);
    setTimeout(() => setCopiedFeedback(false), 1500);
  };

  const handleShareCode = async () => {
    try {
      await Share.share({
        message: `Join my group "${group.name}" on SplitKaro! Use code: ${group.code}`,
      });
    } catch {
      // User cancelled
    }
  };

  const handleEditName = () => {
    setRenameValue(group?.name || '');
    setRenameModalVisible(true);
  };

  const handleCloseRenameModal = () => {
    if (isRenaming) return;
    setRenameModalVisible(false);
    setRenameValue(group?.name || '');
  };

  const handleRenameGroup = async () => {
    const trimmedName = renameValue.trim();

    if (trimmedName.length < 2 || trimmedName.length > 40) {
      Alert.alert('Invalid name', 'Group name must be 2-40 characters.');
      return;
    }

    if (trimmedName === group?.name) {
      setRenameModalVisible(false);
      return;
    }

    setIsRenaming(true);
    try {
      await storeRenameGroup(groupId, { name: trimmedName });
      setRenameModalVisible(false);
    } catch (err) {
      const message = err?.response?.data?.error?.message || 'Could not rename group. Please try again.';
      Alert.alert('Rename failed', message);
    } finally {
      setIsRenaming(false);
    }
  };

  // CLAUDE.md 7H: Remove member logic
  const handleRemoveMember = (member) => {
    const adminId = group?.admin?._id || group?.admin;
    if (member._id === adminId) return;

    // Confirmation dialog — backend checks for pending dues
    Alert.alert(
      'Remove Member',
      `Are you sure you want to remove ${member.name} from this group? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await storeRemoveMember(groupId, member._id);
            } catch (err) {
              const code = err?.response?.data?.error?.code;
              if (code === 'MEMBER_HAS_DUES') {
                Alert.alert(
                  'Cannot Remove',
                  'Cannot remove. This member has pending dues.',
                  [{ text: 'OK' }],
                );
              }
            }
          },
        },
      ],
    );
  };

  const handleDeleteGroup = () => {
    Alert.alert(
      'Delete Group Permanently',
      'This will permanently delete the group and all its data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await storeDeleteGroup(groupId);
              navigation?.popToTop?.();
            } catch {
              // TODO: show error toast
            }
          },
        },
      ],
    );
  };

  const handleAddNew = () => {
    // TODO: Share invite code or navigate to invite flow
    handleShareCode();
  };

  const spaceCode = (code) => {
    if (!code) return '';
    return code.split('').join(' ');
  };

  if (!group) return null;

  const adminId = group.admin?._id || group.admin;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation?.goBack()}
            activeOpacity={0.7}
          >
            <MaterialIcons name="arrow-back" size={24} color={colors.TEXT_SECONDARY} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Group Settings</Text>
        </View>
        
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Group Name */}
        <View style={styles.nameSection}>
          <Text style={styles.nameLabel}>GROUP NAME</Text>
          <View style={styles.nameRow}>
            <Text style={styles.groupName}>{group.name}</Text>
            {isAdmin && (
              <TouchableOpacity
                style={styles.editButton}
                onPress={handleEditName}
                activeOpacity={0.6}
              >
                <MaterialIcons name="edit" size={20} color={colors.PRIMARY_CONTAINER} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Invite Code Card */}
        <AnimatedCardFrame style={styles.codeCard} glowVariant="primary">
          <Text style={styles.codeLabel}>INVITE CODE</Text>
          <Text style={styles.codeValue} numberOfLines={1} adjustsFontSizeToFit>
            {spaceCode(group.code)}
          </Text>

          <View style={styles.codeActionsRow}>
            <TouchableOpacity
              style={styles.codeButtonLight}
              onPress={handleCopyCode}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name={copiedFeedback ? 'check' : 'content-copy'}
                size={20}
                color={copiedFeedback ? '#10B981' : colors.PRIMARY_CONTAINER}
              />
              <Text style={styles.codeButtonLightText}>
                {copiedFeedback ? 'Copied' : 'Copy'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.codeButtonDark}
              onPress={handleShareCode}
              activeOpacity={0.85}
            >
              <MaterialIcons name="share" size={20} color="#FFFFFF" />
              <Text style={styles.codeButtonDarkText}>Share</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.codeHint}>
            Share this unique 6-digit code with your friends to let them join
            this group instantly.
          </Text>
        </AnimatedCardFrame>

        {/* Members Section */}
        <View style={styles.membersSection}>
          <View style={styles.membersHeader}>
            <Text style={styles.membersTitle}>
              MEMBERS ({group.members.length})
            </Text>
            {isAdmin && (
              <TouchableOpacity
                style={styles.addNewButton}
                onPress={handleAddNew}
                activeOpacity={0.6}
              >
                <MaterialIcons
                  name="person-add"
                  size={16}
                  color={colors.PRIMARY_CONTAINER}
                />
                <Text style={styles.addNewText}>Add New</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.membersList}>
            {(group.members || []).map((member) => {
              const isSelf = member._id === currentUserId;
              const isMemberAdmin = member._id === adminId;
              const showRemove = isAdmin && !isMemberAdmin && !isSelf;
              const showVisitProfile = !isSelf;

              return (
                <AnimatedCardFrame
                  key={member._id}
                  style={styles.memberCard}
                  glowVariant={isMemberAdmin ? 'warm' : 'primary'}
                >
                  {/* Left: square avatar + name/sub */}
                  <View style={styles.memberLeft}>
                    <View style={styles.memberAvatarWrap}>
                      {member.profilePhoto ? (
                        <Image
                          source={{ uri: member.profilePhoto }}
                          style={styles.memberAvatar}
                        />
                      ) : (
                        <View style={[styles.memberAvatar, styles.memberAvatarFallback]}>
                          <Text style={styles.memberAvatarInitials}>
                            {getInitials(isSelf ? 'You' : member.name)}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName} numberOfLines={1}>
                        {isSelf ? 'You' : member.name}
                      </Text>
                      {isMemberAdmin ? (
                        <View style={styles.adminBadge}>
                          <Text style={styles.adminBadgeText}>ADMIN</Text>
                        </View>
                      ) : (
                        <Text style={styles.memberJoined} numberOfLines={1}>
                          {formatJoinDate(member.joinedAt)}
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Right: visit profile + optional remove */}
                  <View style={styles.memberActions}>
                    {showVisitProfile && (
                      <TouchableOpacity
                        style={styles.visitProfileButton}
                        onPress={() =>
                          navigation?.navigate('OtherUserProfile', { userId: member._id })
                        }
                        activeOpacity={0.7}
                      >
                        <Text style={styles.visitProfileText}>Visit Profile</Text>
                        <MaterialIcons
                          name="arrow-forward"
                          size={14}
                          color={colors.PRIMARY_CONTAINER}
                        />
                      </TouchableOpacity>
                    )}
                    {showRemove && (
                      <TouchableOpacity
                        style={styles.removeButton}
                        onPress={() => handleRemoveMember(member)}
                        activeOpacity={0.6}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <MaterialIcons
                          name="close"
                          size={20}
                          color="rgba(220, 38, 38, 0.55)"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                </AnimatedCardFrame>
              );
            })}
          </View>
        </View>

        {/* Danger Zone */}
        {isAdmin && (
          <View style={styles.dangerZone}>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDeleteGroup}
              activeOpacity={0.7}
            >
              <MaterialIcons name="delete-forever" size={20} color={colors.DUES_OWE} />
              <Text style={styles.deleteButtonText}>Delete Group Permanently</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <Modal
        visible={renameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCloseRenameModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rename Group</Text>
            <Text style={styles.modalSubtitle}>
              Give this group a new name. It will update everywhere immediately.
            </Text>

            <TextInput
              value={renameValue}
              onChangeText={setRenameValue}
              placeholder="Enter group name"
              placeholderTextColor={colors.TEXT_SECONDARY}
              style={styles.modalInput}
              maxLength={40}
              editable={!isRenaming}
              autoFocus
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalButtonSecondary}
                onPress={handleCloseRenameModal}
                activeOpacity={0.7}
                disabled={isRenaming}
              >
                <Text style={styles.modalButtonSecondaryText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalButtonPrimary,
                  (isRenaming || renameValue.trim().length < 2) && styles.modalButtonPrimaryDisabled,
                ]}
                onPress={handleRenameGroup}
                activeOpacity={0.85}
                disabled={isRenaming || renameValue.trim().length < 2}
              >
                {isRenaming ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialIcons name="save" size={16} color="#FFFFFF" />
                    <Text style={styles.modalButtonPrimaryText}>Save</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const makeStyles = (C) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.BACKGROUND,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: C.OUTLINE_VARIANT_20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    fontWeight:"1000"
  },

  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 120,
  },

  // Group Name
  nameSection: {
    marginBottom: 32,
  },
  nameLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    color: 'rgba(107, 114, 128, 0.60)',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  groupName: {
    ...TYPOGRAPHY.HEADLINE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '1000',
    color: C.TEXT_PRIMARY,
  },
  editButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 24,
    backgroundColor: C.SURFACE,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 10,
  },
  modalTitle: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 6,
  },
  modalSubtitle: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    marginBottom: 18,
    lineHeight: 20,
  },
  modalInput: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    paddingHorizontal: 16,
    color: C.TEXT_PRIMARY,
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 16,
    marginBottom: 18,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButtonSecondary: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  modalButtonSecondaryText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 15,
    color: C.TEXT_PRIMARY,
  },
  modalButtonPrimary: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.PRIMARY_CONTAINER,
    flexDirection: 'row',
    gap: 8,
  },
  modalButtonPrimaryDisabled: {
    opacity: 0.55,
  },
  modalButtonPrimaryText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 15,
    color: '#FFFFFF',
  },

  // Code Card
  codeCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 24,
    padding: 24,
    marginBottom: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  codeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  codeLabel: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 11,
    color: 'rgba(107, 114, 128, 0.70)',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  codeValue: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 28,
    fontWeight: '1000',

    color: C.PRIMARY_CONTAINER,
    letterSpacing: 12,
    marginBottom: 16,
  },
  codeActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  codeButtonLight: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  codeButtonLightText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: -0.2,
  },
  codeButtonDark: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: C.PRIMARY_CONTAINER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  codeButtonDarkText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  codeHint: {
    ...TYPOGRAPHY.BODY_SM,
    fontSize: 13,
    color: C.TEXT_SECONDARY,
    lineHeight: 20,
    opacity: 0.8,
  },

  // Members
  membersSection: {
    marginBottom: 48,
  },
  membersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 24,
  },
  membersTitle: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    letterSpacing: -0.3,
    textTransform: 'uppercase',
  },
  addNewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addNewText: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },

  membersList: {
    gap: 12,
  },
  memberCard: {
    backgroundColor: C.SURFACE,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  memberAvatarWrap: {
    width: 56,
    height: 56,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
  },
  memberAvatar: {
    width: '100%',
    height: '100%',
  },
  memberAvatarFallback: {
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 18,
    color: C.TEXT_SECONDARY,
  },
  memberInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  memberName: {
    ...TYPOGRAPHY.LABEL_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  memberJoined: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 12,
    color: C.TEXT_SECONDARY,
  },
  adminBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(79, 70, 229, 0.10)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  adminBadgeText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    fontWeight: '800',
    color: C.PRIMARY_CONTAINER,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  visitProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT,
    backgroundColor: 'transparent',
  },
  visitProfileText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 12,
    color: C.PRIMARY_CONTAINER,
    letterSpacing: -0.2,
  },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Danger Zone
  dangerZone: {
    paddingTop: 32,
    borderTopWidth: 1,
    borderTopColor: C.OUTLINE_VARIANT_20,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(220, 38, 38, 0.20)',
  },
  deleteButtonText: {
    ...TYPOGRAPHY.LABEL_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.DUES_OWE,
  },
});

export default GroupSettingsScreen;
