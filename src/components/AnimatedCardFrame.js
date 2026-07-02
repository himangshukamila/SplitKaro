import React, { memo, useMemo } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import useTheme from '../hooks/useTheme';

const withAlpha = (color, alpha) => {
  if (!color) return `rgba(79, 70, 229, ${alpha})`;

  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map((char) => char + char).join('');
    }
    if (hex.length === 6) {
      const red = parseInt(hex.slice(0, 2), 16);
      const green = parseInt(hex.slice(2, 4), 16);
      const blue = parseInt(hex.slice(4, 6), 16);
      return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
    }
  }

  if (color.startsWith('rgb(')) {
    const body = color.slice(4, -1);
    return `rgba(${body}, ${alpha})`;
  }

  if (color.startsWith('rgba(')) {
    const channels = color.slice(5, -1).split(',').slice(0, 3).join(',');
    return `rgba(${channels}, ${alpha})`;
  }

  return color;
};

const getBorderColor = (colors, glowVariant) => {
  switch (glowVariant) {
    case 'success':
      return withAlpha(colors.DUES_OWED, 0.28);
    case 'danger':
      return withAlpha(colors.DUES_OWE, 0.24);
    case 'warm':
      return 'rgba(245, 158, 11, 0.24)';
    case 'cool':
      return 'rgba(56, 189, 248, 0.24)';
    default:
      return withAlpha(colors.PRIMARY_CONTAINER, 0.18);
  }
};

const AnimatedCardFrame = ({
  children,
  style,
  onPress,
  activeOpacity = 0.85,
  disabled = false,
  glowVariant = 'primary',
}) => {
  const { colors } = useTheme();

  const borderStyle = useMemo(
    () => ({
      borderWidth: 1,
      borderColor: getBorderColor(colors, glowVariant),
    }),
    [colors, glowVariant],
  );

  const cardStyles = [
    styles.cardBase,
    borderStyle,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={activeOpacity}
        disabled={disabled}
        style={cardStyles}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={cardStyles}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  cardBase: {
    position: 'relative',
  },
});

export default memo(AnimatedCardFrame);
