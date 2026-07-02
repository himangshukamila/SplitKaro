import { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions, Image } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  interpolate,
  cancelAnimation,
} from 'react-native-reanimated';

import { FONT_FAMILY } from '../../constants/typography';
import useTheme from '../../hooks/useTheme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const ICON_SIZE = 88;
const ICON_RADIUS = 22;
const SQUARE_SIZE = 36;

const SplashScreen = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // 0 → 1 looping, drives both borderRadius and rotation
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,   // infinite
      false // don't reverse — loop restarts from 0 (360deg = 0deg, visually seamless)
    );
    return () => {
      cancelAnimation(progress);
    };
  }, []);

  const morphStyle = useAnimatedStyle(() => {
    // borderRadius: square (6%) → circle (50%) → square (6%)
    const radius = interpolate(
      progress.value,
      [0, 0.5, 1],
      [SQUARE_SIZE * 0.06, SQUARE_SIZE * 0.5, SQUARE_SIZE * 0.06]
    );
    // rotation: 0deg → 360deg
    const deg = interpolate(progress.value, [0, 1], [0, 360]);
    return {
      borderRadius: radius,
      transform: [{ rotate: `${deg}deg` }],
    };
  });

  return (
    <View style={styles.container}>
      {/* Ambient bloom accents */}
      <View style={styles.bloomTopRight} />
      <View style={styles.bloomBottomLeft} />

      {/* Brand mark — always fully visible */}
      <View style={styles.brandGroup}>
        <Image
          source={require('../../../assets/images/appicon.png')}
          style={styles.appIcon}
          resizeMode="cover"
        />
        <Text style={styles.appName}>SplitKaro</Text>
      </View>

      {/* Morphing square loader */}
      <Animated.View style={[styles.morphSquare, morphStyle]} />

      {/* Tagline */}
      <Text style={styles.tagline}>Split Expenses, Not{'\n'}Friendships</Text>
    </View>
  );
};

const makeStyles = (C) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
  },

  // Background texture
  bloomTopRight: {
    position: 'absolute',
    top: -SCREEN_HEIGHT * 0.1,
    right: -SCREEN_WIDTH * 0.1,
    width: SCREEN_WIDTH * 0.45,
    height: SCREEN_HEIGHT * 0.35,
    borderRadius: SCREEN_WIDTH * 0.22,
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    opacity: 0.4,
  },
  bloomBottomLeft: {
    position: 'absolute',
    bottom: -SCREEN_HEIGHT * 0.1,
    left: -SCREEN_WIDTH * 0.1,
    width: SCREEN_WIDTH * 0.45,
    height: SCREEN_HEIGHT * 0.35,
    borderRadius: SCREEN_WIDTH * 0.22,
    backgroundColor: C.PRIMARY_CONTAINER,
    opacity: 0.1,
  },

  // Icon + name grouped together with tighter spacing
  brandGroup: {
    alignItems: 'center',
    gap: 16,
  },
  appIcon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_RADIUS,
  },
  appName: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 38,
    lineHeight: 46,
    color: C.PRIMARY,
    letterSpacing: -1.2,
    includeFontPadding: false,
  },

  // Morphing square — uses PRIMARY_CONTAINER brand color
  morphSquare: {
    width: SQUARE_SIZE,
    height: SQUARE_SIZE,
    backgroundColor: C.PRIMARY_CONTAINER,
  },

  tagline: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 14,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 21,
    opacity: 0.72,
  },
});

export default SplashScreen;
