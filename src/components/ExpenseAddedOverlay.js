import React, { useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableWithoutFeedback,
  StyleSheet,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useTheme from '../hooks/useTheme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MAX_VISIBLE_AVATARS = 3;
const AUTO_DISMISS_MS = 2000;

const SUCCESS_GREEN = '#10B981';

const formatCurrency = (num) => {
  if (!num || isNaN(num)) return '0';
  return Number(num).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const ExpenseAddedOverlay = ({
  isVisible,
  onDismiss,
  description = '',
  amount = 0,
  groupName = '',
  splitMembers = [],
  perPersonShare = 0,
  notifiedCount = 0,
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const AVATAR_COLORS = [
    colors.PRIMARY_CONTAINER,
    '#4A55BE',
    '#D8DAFF',
    colors.SURFACE_CONTAINER_HIGH,
  ];

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const checkScale = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(24)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslateY = useRef(new Animated.Value(20)).current;
  const dismissTimer = useRef(null);

  useEffect(() => {
    if (isVisible) {
      animateIn();
      dismissTimer.current = setTimeout(() => {
        handleDismiss();
      }, AUTO_DISMISS_MS);
    } else {
      resetAnimations();
    }

    return () => {
      if (dismissTimer.current) clearTimeout(dismissTimer.current);
    };
  }, [isVisible]);

  const animateIn = () => {
    // Staggered entrance
    Animated.sequence([
      // 1. Backdrop fade
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: Platform.OS !== 'web',
      }),
      // 2. Checkmark bounce
      Animated.spring(checkScale, {
        toValue: 1,
        friction: 5,
        tension: 100,
        useNativeDriver: Platform.OS !== 'web',
      }),
      // 3. Text content fade + slide
      Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(contentTranslateY, {
          toValue: 0,
          duration: 250,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
      // 4. Summary card
      Animated.parallel([
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(cardTranslateY, {
          toValue: 0,
          duration: 250,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    ]).start();
  };

  const resetAnimations = () => {
    backdropOpacity.setValue(0);
    checkScale.setValue(0);
    contentOpacity.setValue(0);
    contentTranslateY.setValue(24);
    cardOpacity.setValue(0);
    cardTranslateY.setValue(20);
  };

  const handleDismiss = () => {
    if (dismissTimer.current) clearTimeout(dismissTimer.current);

    Animated.timing(backdropOpacity, {
      toValue: 0,
      duration: 200,
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      resetAnimations();
      onDismiss?.();
    });
  };

  if (!isVisible) return null;

  const visibleMembers = splitMembers.slice(0, MAX_VISIBLE_AVATARS);
  const extraCount = splitMembers.length - MAX_VISIBLE_AVATARS;

  return (
    <TouchableWithoutFeedback onPress={handleDismiss}>
      <Animated.View style={[styles.overlay, { opacity: backdropOpacity }]}>
        <View style={styles.content}>
          {/* Checkmark Icon */}
          <Animated.View
            style={[styles.checkWrap, { transform: [{ scale: checkScale }] }]}
          >
            {/* Ambient glow */}
            <View style={styles.checkGlow} />
            {/* Circle */}
            <View style={styles.checkCircle}>
              <MaterialIcons name="check" size={48} color="#FFFFFF" />
            </View>
          </Animated.View>

          {/* Text Content */}
          <Animated.View
            style={[
              styles.textBlock,
              {
                opacity: contentOpacity,
                transform: [{ translateY: contentTranslateY }],
              },
            ]}
          >
            <Text style={styles.heading}>Expense Added!</Text>
            <Text style={styles.subtext}>
              Notification sent to{' '}
              <Text style={styles.subtextHighlight}>
                {notifiedCount} member{notifiedCount !== 1 ? 's' : ''}
              </Text>{' '}
              in{'\n'}
              {groupName}
            </Text>
          </Animated.View>

          {/* Summary Card */}
          <Animated.View
            style={[
              styles.summaryCard,
              {
                opacity: cardOpacity,
                transform: [{ translateY: cardTranslateY }],
              },
            ]}
          >
            {/* Description + Total row */}
            <View style={styles.summaryTopRow}>
              <View style={styles.summaryLeft}>
                <Text style={styles.summaryLabel}>DESCRIPTION</Text>
                <Text style={styles.summaryDescription} numberOfLines={2}>
                  {description}
                </Text>
              </View>
              <View style={styles.summaryRight}>
                <Text style={styles.summaryLabel}>TOTAL</Text>
                <Text style={styles.summaryTotal}>
                  <Text style={styles.summaryRupee}>₹</Text>
                  {formatCurrency(amount)}
                </Text>
              </View>
            </View>

            {/* Settlement Split */}
            <View style={styles.splitSection}>
              <Text style={styles.summaryLabel}>SETTLEMENT SPLIT</Text>
              <View style={styles.splitRow}>
                {/* Stacked Avatars */}
                <View style={styles.avatarStack}>
                  {visibleMembers.map((member, index) => (
                    <View
                      key={member._id || index}
                      style={[
                        styles.avatarCircle,
                        index > 0 && { marginLeft: -8 },
                        {
                          backgroundColor:
                            AVATAR_COLORS[index % AVATAR_COLORS.length],
                          zIndex: MAX_VISIBLE_AVATARS - index,
                        },
                      ]}
                    >
                      <Text style={styles.avatarInitials}>
                        {getInitials(member.name)}
                      </Text>
                    </View>
                  ))}
                  {extraCount > 0 && (
                    <View
                      style={[
                        styles.avatarCircle,
                        styles.avatarExtra,
                        { marginLeft: -8 },
                      ]}
                    >
                      <Text style={styles.avatarExtraText}>
                        +{extraCount}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Your share */}
                <View style={styles.shareBlock}>
                  <Text style={styles.shareLabel}>Your share</Text>
                  <Text style={styles.shareAmount}>
                    ₹{formatCurrency(perPersonShare)}
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Dismiss hint */}
          <Animated.Text
            style={[styles.dismissHint, { opacity: cardOpacity }]}
          >
            TAP ANYWHERE TO DISMISS
          </Animated.Text>
        </View>
      </Animated.View>
    </TouchableWithoutFeedback>
  );
};

const makeStyles = (C) => StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    backgroundColor: C.GLASS.FLOATING.backgroundColor,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    width: SCREEN_WIDTH - 48,
    maxWidth: 320,
    alignItems: 'center',
  },

  // Checkmark
  checkWrap: {
    marginBottom: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkGlow: {
    position: 'absolute',
    width: 144,
    height: 144,
    borderRadius: 72,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  checkCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: SUCCESS_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: SUCCESS_GREEN,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 32,
    elevation: 12,
  },

  // Text
  textBlock: {
    alignItems: 'center',
    marginBottom: 40,
  },
  heading: {
    ...TYPOGRAPHY.HEADLINE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
    marginBottom: 8,
  },
  subtext: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  subtextHighlight: {
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },

  // Summary Card
  summaryCard: {
    width: '100%',
    backgroundColor: C.SURFACE,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 24,
    elevation: 4,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  summaryLeft: {
    flex: 1,
    marginRight: 16,
  },
  summaryRight: {
    alignItems: 'flex-end',
  },
  summaryLabel: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.TEXT_SECONDARY,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  summaryDescription: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  summaryTotal: {
    ...TYPOGRAPHY.TITLE_LG,
    fontFamily: FONT_FAMILY.BOLD,
    fontWeight: '900',
    color: C.TEXT_PRIMARY,
  },
  summaryRupee: {
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    fontSize: 16,
  },

  // Split section
  splitSection: {
    gap: 12,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.SURFACE,
  },
  avatarInitials: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    color: C.TEXT_ON_PRIMARY,
  },
  avatarExtra: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
  },
  avatarExtraText: {
    fontFamily: FONT_FAMILY.BOLD,
    fontSize: 10,
    color: C.TEXT_SECONDARY,
  },
  shareBlock: {
    alignItems: 'flex-end',
  },
  shareLabel: {
    ...TYPOGRAPHY.BODY_SM,
    color: C.TEXT_SECONDARY,
    marginBottom: 2,
  },
  shareAmount: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.PRIMARY_CONTAINER,
  },

  // Dismiss
  dismissHint: {
    marginTop: 48,
    fontFamily: FONT_FAMILY.MEDIUM,
    fontSize: 11,
    letterSpacing: 1.5,
    color: C.TEXT_SECONDARY,
    textTransform: 'uppercase',
    opacity: 0.4,
  },
});

export default ExpenseAddedOverlay;
