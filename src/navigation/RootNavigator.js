import React, { useEffect, useRef, useCallback } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

import SplashScreen from '../screens/auth/SplashScreen';
import PhoneLoginScreen from '../screens/auth/PhoneLoginScreen';
import OtpVerificationScreen from '../screens/auth/OtpVerificationScreen';
import ProfileSetupScreen from '../screens/auth/ProfileSetupScreen';
import BottomTabNavigator from './BottomTabNavigator';

import useAuthStore from '../store/authStore';
import useThemeStore from '../store/themeStore';
import useTheme from '../hooks/useTheme';
import {
  registerForPushNotifications,
  savePushTokenToBackend,
  subscribeToPushTokenRefresh,
  getNavigationTarget,
} from '../utils/notificationSetup';

const Stack = createStackNavigator();

const RootNavigator = ({ onNavigationReady }) => {
  const { isLoading, isAuthenticated, user, initialize } = useAuthStore();
  const initializeTheme = useThemeStore((s) => s.initialize);
  const { colors } = useTheme();
  const navigationRef = useRef(null);

  useEffect(() => {
    initialize();
    initializeTheme();
  }, []);

  // Register for push notifications once authenticated
  useEffect(() => {
    if (isAuthenticated && user?.name) {
      let unsubscribeTokenRefresh = () => {};
      let isMounted = true;

      const setupPush = async () => {
        const token = await registerForPushNotifications();
        if (isMounted && token) {
          await savePushTokenToBackend(token);
        }
        if (isMounted) {
          unsubscribeTokenRefresh = subscribeToPushTokenRefresh();
        }
      };

      setupPush();

      return () => {
        isMounted = false;
        unsubscribeTokenRefresh();
      };
    }
  }, [isAuthenticated, user?.name]);

  // Provide the navigation callback to App.js for handling notification taps
  const handleNavigationReady = useCallback(() => {
    if (onNavigationReady) {
      onNavigationReady((notificationData) => {
        const target = getNavigationTarget(notificationData);
        if (target && navigationRef.current) {
          navigationRef.current.navigate(target.screen, target.params);
        }
      });
    }
  }, [onNavigationReady]);

  // Show splash while checking stored token
  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer ref={navigationRef} onReady={handleNavigationReady}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: 'transparent' },
        }}
      >
        {!isAuthenticated ? (
          <>
            <Stack.Screen name="PhoneLogin" component={PhoneLoginScreen} />
            <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />
            <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
          </>
        ) : !user?.name ? (
          <>
            <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
            <Stack.Screen name="MainApp" component={BottomTabNavigator} />
          </>
        ) : (
          <Stack.Screen name="MainApp" component={BottomTabNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default RootNavigator;
