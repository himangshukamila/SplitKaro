import React, { useRef, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
} from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { MaterialIcons } from '@expo/vector-icons';

import HomeStackNavigator from './HomeStackNavigator';
import ActivityScreen from '../screens/activity/ActivityScreen';
import MyProfileScreen from '../screens/profile/MyProfileScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import AllGroupsScreen from '../screens/profile/AllGroupsScreen';

import useTheme from '../hooks/useTheme';
import { FONT_FAMILY } from '../constants/typography';

const Tab = createMaterialTopTabNavigator();
const ProfileStack = createStackNavigator();

const ProfileStackNavigator = () => {
  return (
    <ProfileStack.Navigator
      screenOptions={{
        // Screens own their headers — disable the stack header to avoid duplicates.
        headerShown: false,
        cardStyle: { backgroundColor: 'transparent' },
      }}
    >
      <ProfileStack.Screen name="MyProfile" component={MyProfileScreen} />
      <ProfileStack.Screen name="EditProfile" component={EditProfileScreen} />
      <ProfileStack.Screen name="AllGroups" component={AllGroupsScreen} />
    </ProfileStack.Navigator>
  );
};

// Expanding pill: collapses to icon-only when inactive, expands to icon + label when active.
const TabIcon = ({ iconName, label, focused, color, colors }) => {
  const widthAnim = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const labelOpacity = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(widthAnim, {
      toValue: focused ? 1 : 0,
      useNativeDriver: false,
      damping: 20,
      stiffness: 280,
      mass: 0.7,
    }).start();

    Animated.timing(labelOpacity, {
      toValue: focused ? 1 : 0,
      duration: focused ? 180 : 80,
      useNativeDriver: true,
    }).start();
  }, [focused]);

  const pillWidth = widthAnim.interpolate({ inputRange: [0, 1.3], outputRange: [46, 112] });

  return (
    <Animated.View
      style={[
        styles.pill,
        {
          width: pillWidth,
          backgroundColor: focused ? colors.PRIMARY_CONTAINER + '16' : 'transparent',
          borderColor: focused ? colors.PRIMARY_CONTAINER + '35' : 'transparent',
        },
      ]}
    >
      <MaterialIcons name={iconName} size={22} color={color} />
      <Animated.Text
        style={[styles.pillLabel, { color, opacity: labelOpacity }]}
        numberOfLines={1}
      >
        {label}
      </Animated.Text>
    </Animated.View>
  );
};

// Custom bottom tab bar — receives state/navigation from the Tab.Navigator
const CustomTabBar = ({ state, navigation }) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.tabBar, { backgroundColor: colors.SURFACE }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const color = focused ? colors.PRIMARY_CONTAINER : '#9CA3AF';
        const iconName =
          route.name === "Profile"
            ? focused
              ? "person"
              : "person-outline"
            : route.name === "Activity"
              ? "analytics"
              : "home";

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            onPress={onPress}
            style={styles.tabButton}
            activeOpacity={0.7}
          >
            <TabIcon
              iconName={iconName}
              label={route.name}
              focused={focused}
              color={color}
              colors={colors}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const BottomTabNavigator = () => {
  return (
    <Tab.Navigator
      tabBarPosition="bottom"
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        // Swipe-to-switch-tab conflicts with in-screen horizontal gestures
        // (e.g. the group card stack). Users tap tabs; they don't swipe the
        // whole screen to change tabs.
        swipeEnabled: false,
        lazy: false,
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tab.Screen name="Home" component={HomeStackNavigator} />
      <Tab.Screen name="Activity" component={ActivityScreen} />
      <Tab.Screen name="Profile" component={ProfileStackNavigator} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    height: Platform.OS === 'ios' ? 78 : 64,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingHorizontal: 12,
    elevation: 20,
    shadowColor: '#1B1F3B',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 6,
  },
  pillLabel: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 12,
    letterSpacing: 0.1,
  },
});

export default BottomTabNavigator;
