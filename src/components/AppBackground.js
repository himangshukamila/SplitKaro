import React from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import useTheme from '../hooks/useTheme';

const { width: W, height: H } = Dimensions.get('window');

/**
 * Full-screen ambient background gradient.
 *
 * Dark  mode: radial-gradient(125% 125% at 50% -50%, #8083ff 21% opacity → transparent)
 * Light mode: radial-gradient(125% 125% at 50% -50%, #6366f1 12% opacity → transparent)
 *
 * Rendered absolutely behind all screens via App.js root.
 * pointerEvents="none" so touches pass through unchanged.
 */
const AppBackground = () => {
  const { isDark } = useTheme();

  const gradientColor = isDark ? '#8083ff' : '#6366f1';
  const gradientOpacity = isDark ? 0.21 : 0.12;

  // SVG radial gradient with userSpaceOnUse + gradientTransform to replicate
  // CSS: radial-gradient(125% 125% at 50% -50%, color 40%, transparent 100%)
  // Center is at (50% width, -50% height) — above the top of the screen.
  const transform = `translate(${W * 0.5} ${-H * 0.5}) scale(${W * 1.25} ${H * 1.25})`;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient
            id="bgGrad"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform={transform}
          >
            <Stop offset="0" stopColor={gradientColor} stopOpacity={gradientOpacity} />
            <Stop offset="0.4" stopColor={gradientColor} stopOpacity={gradientOpacity} />
            <Stop offset="1" stopColor={gradientColor} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#bgGrad)" />
      </Svg>
    </View>
  );
};

export default AppBackground;
