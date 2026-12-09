import { AppText, useTheme } from '@fixzeo/ui';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * The bold block of the app: a solid forest card used wherever a job is live
 * (Home, booking detail). Pressable when onPress is set.
 */
export function JobTicket({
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
  const base: ViewStyle = { backgroundColor: colors.ink, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, { opacity: pressed ? 0.92 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}

/** Small status line with a sage dot, e.g. "On the way". `onLight` for cream cards. */
export function TicketStatus({ children, onLight = false }: { children: ReactNode; onLight?: boolean }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <View style={[styles.dot, { backgroundColor: onLight ? colors.primary : colors.accent }]} />
      <AppText variant="label" style={{ color: onLight ? colors.textMuted : colors.onInkMuted }}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
