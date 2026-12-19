import type { Booking } from '@fixzeo/api-client';
import { useLanguage, useTranslation } from '@fixzeo/i18n';
import { formatRupees, type CaseStatus, type Trade } from '@fixzeo/shared';
import { AppText, Card, ServiceArt, StatusPill, useTheme, type PillTone, type Theme } from '@fixzeo/ui';
import { CalendarDays, ChevronRight, Minus, Plus, Zap } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatBookedAt, formatSlotTime, getLocalizedText } from './BookingFormatters';

const TRADE_TINTS: Record<Trade, keyof Theme['tints']> = {
  plumbing: 'teal',
  electrical: 'amber',
  carpentry: 'orange',
  waterproofing: 'blue',
  cleaning: 'green',
  furniture_assembly: 'purple',
  appliances: 'blue',
};

/** The trade's category colours: a soft tile and a matching icon colour. */
export function useTradeTint(trade: Trade) {
  return useTheme().tints[TRADE_TINTS[trade]];
}

/**
 * The trade's illustration on its category tint (rounded square, or a circle with `round`).
 * `navy` shows the trade's single bold object on a brand-navy tile instead of its scene.
 */
export function TradeIcon({
  trade,
  size = 48,
  round = false,
  navy = false,
}: {
  trade: Trade;
  size?: number;
  round?: boolean;
  navy?: boolean;
}) {
  const { colors } = useTheme();
  const tint = useTradeTint(trade);
  return (
    <View
      style={[
        styles.iconCircle,
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : Math.round(size * 0.28),
          overflow: 'hidden',
          backgroundColor: navy ? colors.primary : tint.bg,
        },
      ]}
    >
      <ServiceArt kind={trade} size={Math.round(size * (navy ? 0.8 : round ? 0.86 : 0.96))} onNavy={navy} />
    </View>
  );
}

const STATUS_TONE: Partial<Record<CaseStatus, PillTone>> = {
  completed: 'success',
  closed: 'neutral',
  lost: 'neutral',
  cancelled: 'danger',
};

/** A booking's status as a pill: green when done, red when cancelled, blue while it is going on. */
export function BookingStatusChip({ status }: { status: CaseStatus }) {
  const { t } = useTranslation();
  return <StatusPill tone={STATUS_TONE[status] ?? 'info'} label={t(`bookings.status.${status}`)} />;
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
            borderRadius: radius.md,
            backgroundColor: pressed ? colors.primaryPressed : colors.primary,
            paddingHorizontal: spacing.lg,
          },
        ]}
      >
        <AppText variant="bodyStrong" tone="onPrimary">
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
    <View style={[styles.stepper, { borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.primarySoft }]}>
      {step(t('book.services.decrease', { name }), <Minus color={colors.primary} size={18} strokeWidth={2.5} />, quantity - 1)}
      <AppText variant="bodyStrong" tone="primary" style={styles.qty} accessibilityLiveRegion="polite">
        {quantity}
      </AppText>
      {step(t('book.services.increase', { name }), <Plus color={colors.primary} size={18} strokeWidth={2.5} />, quantity + 1, quantity >= max)}
    </View>
  );
}

/** One booking in a list: trade icon, what, when, status. */
export function BookingCard({ booking, onPress }: { booking: Booking; onPress: () => void }) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { colors, spacing } = useTheme();
  const first = booking.items[0];
  // Inspection visits all share one service name: the customer's own words tell them apart.
  const what =
    booking.jobType === 'diagnose_and_fix' && booking.description
      ? booking.description
      : first
        ? getLocalizedText(first.name, language) + (booking.items.length > 1 ? ` +${booking.items.length - 1}` : '')
        : t('bookings.diagnosisVisit');
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={[
        `${t(`trades.${booking.trade}`)}: ${what}`,
        booking.slotStart ? formatSlotTime(booking.slotStart, t) : null,
        t(`bookings.status.${booking.status}`),
        booking.estimatePaise != null ? formatRupees(booking.estimatePaise) : null,
      ]
        .filter(Boolean)
        .join(', ')}
    >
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
          ) : booking.requestedNow ? (
            <View style={[styles.row, { gap: spacing.xs }]}>
              <Zap color={colors.textFaint} size={14} />
              <AppText variant="caption" tone="muted">
                {t('timing.nowBooked')} · {formatBookedAt(booking.createdAt, t)}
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
  addButton: { minHeight: 38, minWidth: 88, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', minHeight: 38, minWidth: 88 },
  stepButton: { width: 34, height: 38, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 20, textAlign: 'center' },
});
