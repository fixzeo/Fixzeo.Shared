import type { Booking } from '@fixzeo/api-client';
import { useLanguage, useTranslation } from '@fixzeo/i18n';
import { formatRupees, type CaseStatus, type Trade } from '@fixzeo/shared';
import { AppText, useTheme } from '@fixzeo/ui';
import { CalendarDays, ChevronRight, Droplets, Hammer, Minus, Plus, Sparkles, Umbrella, Zap } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { formatSlotTime, getLocalizedText } from './BookingFormatters';

const TRADE_ICONS: Record<Trade, typeof Zap> = {
  plumbing: Droplets,
  electrical: Zap,
  carpentry: Hammer,
  waterproofing: Umbrella,
  cleaning: Sparkles,
};

/** Trade icon in a soft indigo circle, or a solid indigo one with a white icon when `filled`. */
export function TradeIcon({ trade, size = 48, filled = false }: { trade: Trade; size?: number; filled?: boolean }) {
  const { colors } = useTheme();
  const Icon = TRADE_ICONS[trade];
  return (
    <View
      style={[
        styles.iconCircle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: filled ? colors.primary : colors.primarySoft },
      ]}
    >
      <Icon color={filled ? colors.onPrimary : colors.primary} size={size * 0.46} />
    </View>
  );
}

/** White rounded panel with a hairline border. Pressable when onPress is set. */
export function Card({
  children,
  onPress,
  accessibilityLabel,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius, spacing } = useTheme();
  const base: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, pressed && { backgroundColor: colors.surfaceRaised }, style]}
    >
      {children}
    </Pressable>
  );
}

const STATUS_TONE: Partial<Record<CaseStatus, 'success' | 'danger' | 'muted'>> = {
  completed: 'success',
  closed: 'muted',
  lost: 'muted',
  cancelled: 'danger',
};

export function BookingStatusChip({ status }: { status: CaseStatus }) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const tone = STATUS_TONE[status];
  const bg = tone === 'success' ? colors.successSoft : tone === 'danger' ? colors.dangerSoft : tone === 'muted' ? colors.surfaceRaised : colors.primarySoft;
  return (
    <View style={[styles.chip, { backgroundColor: bg, borderRadius: radius.pill }]}>
      <AppText variant="caption" tone={tone ?? 'primary'} style={styles.chipText}>
        {t(`bookings.status.${status}`)}
      </AppText>
    </View>
  );
}

/** − 1 + control; shows a single "Add" button when the quantity is 0. */
export function QuantityStepper({
  quantity,
  onChange,
  name,
  max = 10,
}: {
  quantity: number;
  onChange: (quantity: number) => void;
  name: string;
  max?: number;
}) {
  const { t } = useTranslation();
  const { colors, radius, spacing } = useTheme();
  if (quantity === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('book.services.add')}: ${name}`}
        onPress={() => onChange(1)}
        hitSlop={6}
        style={({ pressed }) => [
          styles.addButton,
          {
            borderRadius: radius.pill,
            borderColor: colors.primary,
            backgroundColor: pressed ? colors.primarySoft : colors.surface,
            paddingHorizontal: spacing.lg,
          },
        ]}
      >
        <AppText variant="bodyStrong" tone="primary">
          {t('book.services.add')}
        </AppText>
      </Pressable>
    );
  }
  const step = (label: string, icon: ReactNode, next: number, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onChange(next)}
      hitSlop={6}
      style={[styles.stepButton, { opacity: disabled ? 0.4 : 1 }]}
    >
      {icon}
    </Pressable>
  );
  return (
    <View style={[styles.stepper, { borderRadius: radius.pill, backgroundColor: colors.primary }]}>
      {step(t('book.services.decrease', { name }), <Minus color={colors.onPrimary} size={18} />, quantity - 1)}
      <AppText variant="bodyStrong" tone="onPrimary" style={styles.qty} accessibilityLiveRegion="polite">
        {quantity}
      </AppText>
      {step(t('book.services.increase', { name }), <Plus color={colors.onPrimary} size={18} />, quantity + 1, quantity >= max)}
    </View>
  );
}

/** One booking in a list: trade icon, what, when, status. */
export function BookingCard({ booking, onPress }: { booking: Booking; onPress: () => void }) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { colors, spacing } = useTheme();
  const first = booking.items[0];
  const what = first
    ? getLocalizedText(first.name, language) + (booking.items.length > 1 ? ` +${booking.items.length - 1}` : '')
    : t('bookings.diagnosisVisit');
  return (
    <Card onPress={onPress} accessibilityLabel={`${t(`trades.${booking.trade}`)}: ${what}`}>
      <View style={[styles.row, { gap: spacing.md }]}>
        <TradeIcon trade={booking.trade} size={44} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {what}
          </AppText>
          {booking.slotStart ? (
            <View style={[styles.row, { gap: spacing.xs }]}>
              <CalendarDays color={colors.textFaint} size={14} />
              <AppText variant="caption" tone="muted">
                {formatSlotTime(booking.slotStart, t)}
              </AppText>
            </View>
          ) : null}
          <View style={[styles.row, { gap: spacing.sm, marginTop: spacing.xs }]}>
            <BookingStatusChip status={booking.status} />
            {booking.estimatePaise != null ? (
              <AppText variant="caption" tone="muted">
                {formatRupees(booking.estimatePaise)}
              </AppText>
            ) : null}
          </View>
        </View>
        <ChevronRight color={colors.textFaint} size={20} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  iconCircle: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: { paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  chipText: { fontWeight: '600' },
  addButton: { minHeight: 40, minWidth: 84, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  stepper: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  stepButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 20, textAlign: 'center' },
});
