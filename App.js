import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Animated, Easing, StyleSheet, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const messaging = Platform.OS === 'web' ? null : require('@react-native-firebase/messaging').default;
import { useFonts } from 'expo-font';

import RootNavigator from './src/navigation/RootNavigator';
import AppBackground from './src/components/AppBackground';
import ErrorBoundary from './src/components/ErrorBoundary';
import useThemeStore from './src/store/themeStore';
import useNotificationStore from './src/store/notificationStore';
import { LIGHT_COLORS, DARK_COLORS } from './src/constants/colors';
import {
  extractRemoteNotificationData,
  subscribeToForegroundMessages,
} from './src/utils/notificationSetup';

export default function App() {
  const navigationRef = useRef(null);
  const notificationResponseRef = useRef(null);
  const isDark = useThemeStore((s) => s.isDark);
  const bgColor = isDark ? DARK_COLORS.BACKGROUND : LIGHT_COLORS.BACKGROUND;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const previousBgColorRef = useRef(bgColor);
  const didMountThemeRef = useRef(false);
  const lastHandledNotificationKeyRef = useRef(null);
  const [transitionOverlayColor, setTransitionOverlayColor] = useState(bgColor);

  const [fontsLoaded] = useFonts({
    'Inter-Regular':   require('./assets/fonts/Inter_18pt-Regular.ttf'),
    'Inter-Medium':    require('./assets/fonts/Inter_18pt-Medium.ttf'),
    'Inter-SemiBold':  require('./assets/fonts/Inter_18pt-SemiBold.ttf'),
    'Inter-Bold':      require('./assets/fonts/Inter_18pt-Bold.ttf'),
    'Inter-ExtraBold': require('./assets/fonts/Inter_18pt-ExtraBold.ttf'),
    'Inter-Black':     require('./assets/fonts/Inter_18pt-Black.ttf'),
  });

  const handleNotificationData = useCallback((rawData) => {
    const data = rawData && typeof rawData === 'object' ? rawData : {};
    const notificationId = typeof data.notificationId === 'string'
      ? data.notificationId
      : null;

    const notificationKey = [
      notificationId || 'no-id',
      data.type || '',
      data.groupId || '',
      data.expenseId || '',
      data.settlementId || '',
    ].join(':');

    if (lastHandledNotificationKeyRef.current === notificationKey) {
      return;
    }

    lastHandledNotificationKeyRef.current = notificationKey;
    setTimeout(() => {
      if (lastHandledNotificationKeyRef.current === notificationKey) {
        lastHandledNotificationKeyRef.current = null;
      }
    }, 1200);

    if (notificationId) {
      useNotificationStore.getState().markOneRead(notificationId).catch(() => {});
    }

    if (navigationRef.current) {
      navigationRef.current(data);
    } else {
      notificationResponseRef.current = data;
    }
  }, []);

  useEffect(() => {
    const notificationResponseSubscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        handleNotificationData(response.notification.request.content.data);
      }
    );

    const unsubscribeForegroundMessages = subscribeToForegroundMessages(async () => {
      useNotificationStore.getState().fetchNotifications().catch(() => {});
    });

    const unsubscribeNotificationOpen = Platform.OS === 'web'
      ? () => {}
      : messaging().onNotificationOpenedApp((remoteMessage) => {
          handleNotificationData(extractRemoteNotificationData(remoteMessage));
        });

    if (Platform.OS !== 'web') {
      messaging()
        .getInitialNotification()
        .then((remoteMessage) => {
          if (remoteMessage) {
            handleNotificationData(extractRemoteNotificationData(remoteMessage));
          }
        })
        .catch(() => {});
    }

    return () => {
      notificationResponseSubscription.remove();
      unsubscribeForegroundMessages();
      unsubscribeNotificationOpen();
    };
  }, [handleNotificationData]);

  useEffect(() => {
    if (!didMountThemeRef.current) {
      didMountThemeRef.current = true;
      previousBgColorRef.current = bgColor;
      return;
    }

    if (previousBgColorRef.current === bgColor) {
      return;
    }

    setTransitionOverlayColor(previousBgColorRef.current);
    overlayOpacity.stopAnimation();
    overlayOpacity.setValue(0.32);

    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    previousBgColorRef.current = bgColor;
  }, [bgColor, overlayOpacity]);

  if (!fontsLoaded) return null;

  const handleNavigationReady = (navigateFromNotification) => {
    navigationRef.current = navigateFromNotification;

    if (notificationResponseRef.current) {
      navigateFromNotification(notificationResponseRef.current);
      notificationResponseRef.current = null;
    }
  };

  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: bgColor }]}>
      <AppBackground />
      <ErrorBoundary>
        <RootNavigator onNavigationReady={handleNavigationReady} />
      </ErrorBoundary>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: transitionOverlayColor,
            opacity: overlayOpacity,
          },
        ]}
      />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
