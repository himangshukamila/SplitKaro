import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';

import HomeDashboard from '../screens/home/HomeDashboard';
import CreateGroupScreen from '../screens/home/CreateGroupScreen';
import JoinGroupScreen from '../screens/home/JoinGroupScreen';
import GroupDetailScreen from '../screens/group/GroupDetailScreen';
import ExpenseDetailScreen from '../screens/group/ExpenseDetailScreen';
import GroupSettingsScreen from '../screens/group/GroupSettingsScreen';
import OtherUserProfileScreen from '../screens/profile/OtherUserProfileScreen';

const Stack = createStackNavigator();

const HomeStackNavigator = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        // Every screen in this stack renders its own in-screen header,
        // so disable the navigator's built-in header to prevent duplicate titles.
        headerShown: false,
        cardStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Stack.Screen name="HomeDashboard" component={HomeDashboard} />
      <Stack.Screen name="CreateGroup" component={CreateGroupScreen} />
      <Stack.Screen name="JoinGroup" component={JoinGroupScreen} />
      <Stack.Screen name="GroupDetail" component={GroupDetailScreen} />
      <Stack.Screen name="ExpenseDetail" component={ExpenseDetailScreen} />
      <Stack.Screen name="GroupSettings" component={GroupSettingsScreen} />
      <Stack.Screen name="OtherUserProfile" component={OtherUserProfileScreen} />
    </Stack.Navigator>
  );
};

export default HomeStackNavigator;
