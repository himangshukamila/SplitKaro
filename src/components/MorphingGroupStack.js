import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
  PanResponder,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import useTheme from '../hooks/useTheme';
import { FONT_FAMILY, TYPOGRAPHY } from '../constants/typography';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STACK_CARD_WIDTH = Math.min(280, SCREEN_WIDTH - 80);
const STACK_CARD_HEIGHT = 180;
const SWIPE_THRESHOLD = 60;

const LAYOUTS = [
  { key: 'stack', icon: 'layers' },
  { key: 'list', icon: 'view-list' },
];

/**
 * Three-layout group card viewer: stack (swipeable), grid (2-col), list.
 *
 * Props:
 *   groups        — [{ _id, name, memberCount, theme? }]
 *   onGroupPress  — (groupId) => void
 *   defaultLayout — "stack" | "grid" | "list"  (default "stack")
 */
const MorphingGroupStack = ({ groups = [], onGroupPress, defaultLayout = 'stack' }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [layout, setLayout] = useState(defaultLayout);
  const [activeIndex, setActiveIndex] = useState(0);

  const pan = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 3 && Math.abs(g.dx) > Math.abs(g.dy),
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) > 3 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: Animated.event([null, { dx: pan }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        if (g.dx < -SWIPE_THRESHOLD) {
          Animated.timing(pan, {
            toValue: -SCREEN_WIDTH,
            duration: 220,
            useNativeDriver: false,
          }).start(() => {
            setActiveIndex((i) => (i + 1) % Math.max(groups.length, 1));
            pan.setValue(0);
          });
        } else if (g.dx > SWIPE_THRESHOLD) {
          Animated.timing(pan, {
            toValue: SCREEN_WIDTH,
            duration: 220,
            useNativeDriver: false,
          }).start(() => {
            setActiveIndex((i) => (i - 1 + groups.length) % Math.max(groups.length, 1));
            pan.setValue(0);
          });
        } else {
          Animated.spring(pan, { toValue: 0, useNativeDriver: false, bounciness: 8 }).start();
        }
      },
    }),
  ).current;

  if (!groups || groups.length === 0) return null;

  const renderCardContent = (group, variant) => {
    const theme = group.theme || { bg: 'rgba(129, 140, 248, 0.12)', icon: 'groups', color: '#818CF8' };
    return (
      <View style={[styles.cardInner, variant === 'list' && styles.cardInnerList]}>
        <View style={[styles.iconWrap, { backgroundColor: theme.bg }]}>
          <MaterialIcons name={theme.icon} size={variant === 'list' ? 22 : 26} color={theme.color} />
        </View>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {group.name}
          </Text>
          <Text style={styles.cardSub} numberOfLines={1}>
            {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
          </Text>
        </View>
        {variant !== 'stack' && (
          <MaterialIcons name="chevron-right" size={22} color={colors.OUTLINE} />
        )}
      </View>
    );
  };

  // STACK MODE — show top 3 cards stacked with offset
  const renderStack = () => {
    const visible = [];
    const count = Math.min(groups.length, 3);
    for (let i = count - 1; i >= 0; i--) {
      const idx = (activeIndex + i) % groups.length;
      visible.push({ group: groups[idx], pos: i });
    }

    return (
      <View style={styles.stackContainer}>
        {visible.map(({ group, pos }) => {
          const isTop = pos === 0;
          const offset = pos * 10;
          const scale = 1 - pos * 0.05;

          if (isTop) {
            const rotate = pan.interpolate({
              inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
              outputRange: ['-10deg', '0deg', '10deg'],
            });
            const opacity = pan.interpolate({
              inputRange: [-SCREEN_WIDTH / 2, 0, SCREEN_WIDTH / 2],
              outputRange: [0.4, 1, 0.4],
            });
            return (
              <Animated.View
                key={group._id}
                {...panResponder.panHandlers}
                style={[
                  styles.stackCard,
                  {
                    transform: [{ translateX: pan }, { rotate }],
                    opacity,
                    zIndex: 10,
                  },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={styles.stackCardTouchable}
                  onPress={() => onGroupPress?.(group._id)}
                >
                  {renderCardContent(group, 'stack')}
                  <Text style={styles.swipeHint}>Swipe to navigate</Text>
                </TouchableOpacity>
              </Animated.View>
            );
          }

          return (
            <View
              key={group._id}
              style={[
                styles.stackCard,
                {
                  transform: [{ translateY: offset }, { scale }],
                  zIndex: 10 - pos,
                  opacity: 1 - pos * 0.15,
                },
              ]}
            >
              <View style={styles.stackCardTouchable}>{renderCardContent(group, 'stack')}</View>
            </View>
          );
        })}

        {groups.length > 1 && (
          <View style={styles.dotsRow}>
            {groups.map((_, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => setActiveIndex(i)}
                style={[styles.dot, i === activeIndex && styles.dotActive]}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              />
            ))}
          </View>
        )}
      </View>
    );
  };

  // GRID MODE — 2 column
  const renderGrid = () => (
    <View style={styles.gridContainer}>
      {groups.map((group) => (
        <TouchableOpacity
          key={group._id}
          style={styles.gridCard}
          activeOpacity={0.7}
          onPress={() => onGroupPress?.(group._id)}
        >
          {renderCardContent(group, 'grid')}
        </TouchableOpacity>
      ))}
    </View>
  );

  // LIST MODE
  const renderList = () => (
    <View style={styles.listContainer}>
      {groups.map((group) => (
        <TouchableOpacity
          key={group._id}
          style={styles.listCard}
          activeOpacity={0.7}
          onPress={() => onGroupPress?.(group._id)}
        >
          {renderCardContent(group, 'list')}
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <View>
      {/* Layout Toggle */}
      <View style={styles.toggleBar}>
        {LAYOUTS.map(({ key, icon }) => {
          const active = layout === key;
          return (
            <TouchableOpacity
              key={key}
              onPress={() => setLayout(key)}
              activeOpacity={0.7}
              style={[styles.toggleButton, active && styles.toggleButtonActive]}
            >
              <MaterialIcons
                name={icon}
                size={18}
                color={active ? colors.TEXT_ON_PRIMARY : colors.TEXT_SECONDARY}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      {layout === 'stack' && renderStack()}
      {layout === 'grid' && renderGrid()}
      {layout === 'list' && renderList()}
    </View>
  );
};

const makeStyles = (C) =>
  StyleSheet.create({
    toggleBar: {
      flexDirection: 'row',
      alignSelf: 'center',
      backgroundColor: C.SURFACE_CONTAINER_LOW,
      borderRadius: 12,
      padding: 4,
      gap: 4,
      marginBottom: 16,
    },
    toggleButton: {
      width: 36,
      height: 32,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toggleButtonActive: {
      backgroundColor: C.PRIMARY_CONTAINER,
    },

    // Card content
    cardInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    cardInnerList: {
      gap: 14,
    },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardText: {
      flex: 1,
      minWidth: 0,
    },
    cardTitle: {
      ...TYPOGRAPHY.LABEL_LG,
      fontFamily: FONT_FAMILY.BOLD,
      color: C.TEXT_PRIMARY,
    },
    cardSub: {
      ...TYPOGRAPHY.BODY_SM,
      color: C.TEXT_SECONDARY,
      marginTop: 2,
    },

    // Stack
    stackContainer: {
      height: STACK_CARD_HEIGHT + 60,
      alignItems: 'center',
      justifyContent: 'flex-start',
    },
    stackCard: {
      position: 'absolute',
      top: 0,
      width: STACK_CARD_WIDTH,
      height: STACK_CARD_HEIGHT,
      borderRadius: 20,
      backgroundColor: C.SURFACE,
      borderWidth: 1,
      borderColor: C.OUTLINE_VARIANT_20,
      shadowColor: '#1B1F3B',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 6,
    },
    stackCardTouchable: {
      flex: 1,
      padding: 20,
      justifyContent: 'space-between',
    },
    swipeHint: {
      fontFamily: FONT_FAMILY.MEDIUM,
      fontSize: 11,
      color: C.OUTLINE,
      textAlign: 'center',
      letterSpacing: 0.5,
    },
    dotsRow: {
      position: 'absolute',
      bottom: 0,
      flexDirection: 'row',
      gap: 6,
      alignItems: 'center',
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: C.OUTLINE_VARIANT,
    },
    dotActive: {
      width: 18,
      backgroundColor: C.PRIMARY_CONTAINER,
    },

    // Grid
    gridContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    gridCard: {
      width: '48%',
      minHeight: 110,
      backgroundColor: C.SURFACE,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: C.OUTLINE_VARIANT_20,
    },

    // List
    listContainer: {
      gap: 10,
    },
    listCard: {
      backgroundColor: C.SURFACE,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: C.OUTLINE_VARIANT_20,
    },
  });

export default MorphingGroupStack;
