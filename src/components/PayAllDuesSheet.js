import React, { useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import { MaterialIcons } from '@expo/vector-icons';

import { TYPOGRAPHY, FONT_FAMILY } from '../constants/typography';
import useTheme from '../hooks/useTheme';

const formatCurrency = (num) => {
  if (!num || isNaN(num)) return '0';
  return Math.abs(Number(num)).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

const PayAllDuesSheet = ({ isVisible, onClose, balances = [], onSelectPayee }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const bottomSheetRef = useRef(null);
  const snapPoints = useMemo(() => ['70%'], []);

  const handleSheetChanges = useCallback(
    (index) => {
      if (index === -1) {
        onClose?.();
      }
    },
    [onClose],
  );

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.75}
        pressBehavior="close"
      />
    ),
    [],
  );

  if (!isVisible) return null;

  // Filter out the people the user owes
  const pendingDues = balances.filter((b) => b.amount < 0);
  const totalAmountOwed = pendingDues.reduce((sum, b) => sum + Math.abs(b.amount), 0);

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={0}
      snapPoints={snapPoints}
      onChange={handleSheetChanges}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.sheetBackground}
      handleIndicatorStyle={styles.handleIndicator}
    >
      <BottomSheetScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerIconWrap}>
            <MaterialIcons
              name="account-balance-wallet"
              size={32}
              color={colors.PRIMARY_CONTAINER}
            />
          </View>
          <Text style={styles.headerTitle}>Pay All Dues</Text>
          <Text style={styles.headerSubtitle}>
            You will give a total of <Text style={styles.headerHighlight}>₹{formatCurrency(totalAmountOwed)}</Text> to {pendingDues.length} {pendingDues.length === 1 ? 'person' : 'people'}. Select someone below to proceed with the payment.
          </Text>
        </View>

        <View style={styles.listContainer}>
          {pendingDues.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialIcons name="check-circle" size={48} color={colors.DUES_OWED} />
              <Text style={styles.emptyStateText}>You have no pending dues to pay!</Text>
            </View>
          ) : (
            pendingDues.map((due) => (
              <TouchableOpacity
                key={due.userId}
                style={styles.payeeCard}
                activeOpacity={0.7}
                onPress={() => onSelectPayee(due.userId, Math.abs(due.amount))}
              >
                <View style={styles.payeeLeft}>
                  {due.profilePhoto ? (
                    <Image source={{ uri: due.profilePhoto }} style={styles.payeeAvatar} />
                  ) : (
                    <View style={styles.payeeAvatarPlaceholder}>
                      <MaterialIcons name="person" size={24} color={colors.TEXT_SECONDARY} />
                    </View>
                  )}
                  <View>
                    <Text style={styles.payeeName}>{due.name}</Text>
                    <Text style={styles.payeeDueText}>
                      You will give ₹{formatCurrency(due.amount)}
                    </Text>
                  </View>
                </View>
                <View style={styles.payeeRight}>
                  <MaterialIcons name="chevron-right" size={24} color={colors.OUTLINE} />
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
};

const makeStyles = (C) => StyleSheet.create({
  sheetBackground: {
    backgroundColor: C.SURFACE,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  handleIndicator: {
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    width: 48,
    height: 6,
    borderRadius: 3,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 48,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  headerIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(79, 70, 229, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    ...TYPOGRAPHY.HEADLINE_SM,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 8,
  },
  headerSubtitle: {
    ...TYPOGRAPHY.BODY_MD,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    paddingHorizontal: 16,
    lineHeight: 22,
  },
  headerHighlight: {
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
  },
  listContainer: {
    gap: 16,
  },
  payeeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: C.SURFACE_CONTAINER_LOW,
    borderRadius: 16,
  },
  payeeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  payeeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  payeeAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: C.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payeeName: {
    ...TYPOGRAPHY.BODY_LG,
    fontFamily: FONT_FAMILY.BOLD,
    color: C.TEXT_PRIMARY,
    marginBottom: 2,
  },
  payeeDueText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.DUES_OWE,
  },
  payeeRight: {
    paddingLeft: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 16,
  },
  emptyStateText: {
    ...TYPOGRAPHY.BODY_MD,
    fontFamily: FONT_FAMILY.MEDIUM,
    color: C.TEXT_SECONDARY,
  },
});

export default PayAllDuesSheet;
