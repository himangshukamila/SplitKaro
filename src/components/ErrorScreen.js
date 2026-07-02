import { useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  interpolate,
  cancelAnimation,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';

import { FONT_FAMILY } from '../constants/typography';
import useTheme from '../hooks/useTheme';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

/**
 * ErrorScreen — shown when something goes wrong (network failure, crash, 404).
 *
 * Usage:
 *   <ErrorScreen
 *     title="Boo! Something's off"
 *     subtitle="We couldn't reach the server. Check your connection and try again."
 *     onHomePress={() => navigation.navigate('HomeDashboard')}
 *   />
 */
const ErrorScreen = ({
  title = "Boo! Something's off",
  subtitle = "We couldn't connect. Check your network and try again.",
  onHomePress,
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // Master entrance — drives the fade/slide of all three elements
  const entrance = useSharedValue(0);
  // Continuous floating loop for the ghost
  const float = useSharedValue(0);

  useEffect(() => {
    entrance.value = withTiming(1, {
      duration: 700,
      easing: Easing.bezier(0.43, 0.13, 0.23, 0.96),
    });

    float.value = withDelay(
      400,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );

    return () => {
      cancelAnimation(entrance);
      cancelAnimation(float);
    };
  }, []);

  // Left "4" — slides in from left
  const leftDigitStyle = useAnimatedStyle(() => ({
    opacity: interpolate(entrance.value, [0, 1], [0, 0.7]),
    transform: [{ translateX: interpolate(entrance.value, [0, 1], [-40, 0]) }],
  }));

  // Right "4" — slides in from right
  const rightDigitStyle = useAnimatedStyle(() => ({
    opacity: interpolate(entrance.value, [0, 1], [0, 0.7]),
    transform: [{ translateX: interpolate(entrance.value, [0, 1], [40, 0]) }],
  }));

  // Ghost — scales + fades in, then floats up/down forever
  const ghostStyle = useAnimatedStyle(() => {
    const floatY = interpolate(float.value, [0, 1], [-6, 6]);
    const entranceScale = interpolate(entrance.value, [0, 1], [0.8, 1]);
    const entranceY = interpolate(entrance.value, [0, 1], [15, 0]);
    return {
      opacity: entrance.value,
      transform: [
        { scale: entranceScale },
        { translateY: entranceY + floatY },
      ],
    };
  });

  // Text + button — fade/slide up together, slightly after digits
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(entrance.value, [0, 0.5, 1], [0, 0, 1]),
    transform: [
      { translateY: interpolate(entrance.value, [0, 1], [20, 0]) },
    ],
  }));

  return (
    <View style={styles.container}>
      <View style={styles.centerBlock}>
        {/* 4 👻 4 row */}
        <View style={styles.digitRow}>
          <Animated.Text style={[styles.digit, leftDigitStyle]}>4</Animated.Text>
          <Animated.Text style={[styles.ghost, ghostStyle]}>👻</Animated.Text>
          <Animated.Text style={[styles.digit, rightDigitStyle]}>4</Animated.Text>
        </View>

        {/* Title + subtitle */}
        <Animated.View style={contentStyle}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </Animated.View>
      </View>

      {/* Home button — pinned near the bottom middle */}
      <Animated.View style={[styles.homeButtonWrap, contentStyle]}>
        <TouchableOpacity
          onPress={onHomePress}
          activeOpacity={0.85}
          style={styles.homeButton}
        >
          <MaterialIcons name="home" size={20} color={colors.TEXT_ON_PRIMARY} />
          <Text style={styles.homeButtonText}>Home</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const makeStyles = (C) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.BACKGROUND,
    paddingHorizontal: 24,
  },
  centerBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  digitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 32,
  },
  digit: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 110,
    lineHeight: 120,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
    letterSpacing: -4,
    includeFontPadding: false,
  },
  ghost: {
    fontSize: 90,
    lineHeight: 120,
    includeFontPadding: false,
  },

  title: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 26,
    fontWeight: '800',
    color: C.TEXT_PRIMARY,
    textAlign: 'center',
    letterSpacing: -0.6,
    marginBottom: 10,
    opacity: 0.85,
  },
  subtitle: {
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 15,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 16,
    opacity: 0.75,
  },

  homeButtonWrap: {
    alignItems: 'center',
    paddingBottom: SCREEN_HEIGHT * 0.08,
  },
  homeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.PRIMARY_CONTAINER,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 100,
    shadowColor: C.PRIMARY_CONTAINER,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  homeButtonText: {
    fontFamily: FONT_FAMILY.SEMI_BOLD,
    fontSize: 16,
    color: C.TEXT_ON_PRIMARY,
    letterSpacing: -0.2,
  },
});

export default ErrorScreen;
