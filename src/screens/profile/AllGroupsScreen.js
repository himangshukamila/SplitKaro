import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../../constants/typography';
import useGroupStore from '../../store/groupStore';
import useTheme from '../../hooks/useTheme';
import MorphingGroupStack from '../../components/MorphingGroupStack';

const GROUP_ICON_THEMES = [
  { bg: 'rgba(234, 88, 12, 0.12)', icon: 'home-work', color: '#EA580C' },
  { bg: 'rgba(37, 99, 235, 0.12)', icon: 'flight', color: '#2563EB' },
  { bg: 'rgba(5, 150, 105, 0.12)', icon: 'restaurant', color: '#059669' },
  { bg: 'rgba(220, 38, 38, 0.12)', icon: 'celebration', color: '#DC2626' },
  { bg: 'rgba(124, 58, 237, 0.12)', icon: 'groups', color: '#7C3AED' },
];

const AllGroupsScreen = ({ navigation }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const storeGroups = useGroupStore((s) => s.groups);

  const groups = storeGroups.map((g, index) => ({
    _id: g._id,
    name: g.name,
    memberCount: g.members?.length || 0,
    theme: GROUP_ICON_THEMES[index % GROUP_ICON_THEMES.length],
  }));

  const handleGroupPress = (groupId) => {
    // AllGroups sits in the Profile stack; jump up to the tab navigator and into Home.
    const parent = navigation.getParent?.()?.getParent?.() || navigation.getParent?.();
    if (parent) {
      parent.navigate('Home', { screen: 'GroupDetail', params: { groupId } });
    } else {
      navigation.navigate('GroupDetail', { groupId });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          activeOpacity={0.7}
        >
          <MaterialIcons name="arrow-back" size={24} color={colors.TEXT_SECONDARY} />
        </TouchableOpacity>
        <Text style={styles.title}>All Groups</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>
          {groups.length} {groups.length === 1 ? 'group' : 'groups'}
        </Text>

        {groups.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialIcons name="groups" size={44} color={colors.OUTLINE_VARIANT} />
            <Text style={styles.emptyTitle}>No groups yet</Text>
            <Text style={styles.emptySubtitle}>
              Create or join a group from the home tab to get started.
            </Text>
          </View>
        ) : (
          <MorphingGroupStack
            groups={groups}
            onGroupPress={handleGroupPress}
            defaultLayout="list"
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (C) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: C.BACKGROUND,
    },
    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      height: 56,
    },
    backButton: {
      padding: 4,
    },
    title: {
      fontFamily: FONT_FAMILY.BOLD,
      fontSize: 20,
      fontWeight: '800',
      color: C.TEXT_PRIMARY,
    },
    scrollContent: {
      paddingHorizontal: 24,
      paddingTop: 12,
      paddingBottom: 48,
    },
    subtitle: {
      ...TYPOGRAPHY.BODY_SM,
      color: C.TEXT_SECONDARY,
      marginBottom: 20,
      textAlign: 'center',
    },
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 80,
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
      paddingHorizontal: 40,
    },
  });

export default AllGroupsScreen;
