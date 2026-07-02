import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useTheme from '../hooks/useTheme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const PREVIEW_WIDTH = Math.min(SCREEN_WIDTH - 28, 430);
const PREVIEW_HEIGHT = Math.min(SCREEN_HEIGHT * 0.58, 440);

const ImagePreviewModal = ({
  visible,
  imageUri,
  onClose,
  title = 'Image preview',
  emptyLabel = 'No image available',
}) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.94)).current;
  const cardTranslateY = useRef(new Animated.Value(20)).current;
  const [isMounted, setIsMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setIsMounted(true);
      return;
    }

    if (!isMounted) {
      return;
    }

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 170,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(cardOpacity, {
        toValue: 0,
        duration: 170,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 0.94,
        duration: 170,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(cardTranslateY, {
        toValue: 20,
        duration: 170,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsMounted(false);
    });
  }, [
    backdropOpacity,
    cardOpacity,
    cardScale,
    cardTranslateY,
    isMounted,
    visible,
  ]);

  useEffect(() => {
    if (!isMounted || !visible) {
      return;
    }

    backdropOpacity.setValue(0);
    cardOpacity.setValue(0);
    cardScale.setValue(0.94);
    cardTranslateY.setValue(20);

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        damping: 16,
        stiffness: 180,
        mass: 0.8,
        useNativeDriver: true,
      }),
      Animated.spring(cardTranslateY, {
        toValue: 0,
        damping: 18,
        stiffness: 190,
        mass: 0.85,
        useNativeDriver: true,
      }),
    ]).start();
  }, [
    backdropOpacity,
    cardOpacity,
    cardScale,
    cardTranslateY,
    isMounted,
    visible,
  ]);

  if (!isMounted) {
    return null;
  }

  return (
    <Modal
      transparent
      statusBarTranslucent
      visible={isMounted}
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <View
          style={[
            styles.centerWrap,
            {
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + 16,
            },
          ]}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.card,
              {
                opacity: cardOpacity,
                transform: [{ scale: cardScale }, { translateY: cardTranslateY }],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.8}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MaterialIcons name="close" size={22} color={colors.TEXT_PRIMARY} />
            </TouchableOpacity>

            <View style={styles.imageFrame}>
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.image}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.placeholder}>
                  <MaterialIcons
                    name="image-not-supported"
                    size={56}
                    color={colors.OUTLINE}
                  />
                  <Text style={styles.placeholderText}>{emptyLabel}</Text>
                </View>
              )}
            </View>

            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            <Text style={styles.subtitle}>Use the close button or tap outside to exit.</Text>
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
};

const makeStyles = (C) => StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 12, 24, 0.72)',
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  card: {
    width: '100%',
    maxWidth: PREVIEW_WIDTH,
    borderRadius: 28,
    backgroundColor: C.SURFACE,
    padding: 16,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
    shadowColor: '#060E20',
    shadowOpacity: 0.26,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 14,
  },
  closeButton: {
    alignSelf: 'flex-end',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    marginBottom: 10,
  },
  imageFrame: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderWidth: 1,
    borderColor: C.OUTLINE_VARIANT_20,
  },
  image: {
    width: '100%',
    height: PREVIEW_HEIGHT,
  },
  placeholder: {
    height: PREVIEW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  placeholderText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
  },
  title: {
    ...TYPOGRAPHY.TITLE_MD,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginTop: 16,
  },
  subtitle: {
    ...TYPOGRAPHY.BODY_SM,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
    marginTop: 6,
  },
});

export default ImagePreviewModal;
