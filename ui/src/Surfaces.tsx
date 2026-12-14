import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from './Theme';

/**
 * Building blocks shared by both apps: a white card on a soft shadow, a status pill, an icon row
 * and a step bar. Cards have no border: depth comes from the shadow on the light page.
 */

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Floats over a brand block (bigger shadow). */
  lifted?: boolean;
  /** Navy outline, e.g. a chosen option. */
  selected?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Card({ children, onPress, accessibilityLabel, lifted = false, selected = false, padded = true, style }: CardProps) {
  const { colors, radius, spacing, shadows } = useTheme();
  const base: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: padded ? spacing.lg : 0,
    gap: spacing.md,
    borderWidth: selected ? 2 : 0,
    borderColor: colors.primary,
    boxShadow: lifted ? shadows.lift : shadows.card,
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, pressed && { backgroundColor: colors.background }, style]}
    >
      {children}
    </Pressable>
  );
}

export type PillTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

/** Small rounded status label with a dot, e.g. "Work started". */
export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: PillTone }) {
  const { colors, radius, spacing, tints } = useTheme();
  const palette: Record<PillTone, { bg: string; fg: string }> = {
    success: { bg: colors.successSoft, fg: colors.success },
    info: { bg: tints.blue.bg, fg: tints.blue.fg },
    warning: { bg: tints.amber.bg, fg: tints.amber.fg },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    neutral: { bg: colors.primarySoft, fg: colors.primaryText },
  };
  const { bg, fg } = palette[tone];
  return (
    <View style={[styles.pill, { gap: spacing.xs + 2, borderRadius: radius.pill, backgroundColor: bg, paddingHorizontal: spacing.md }]}>
      <View style={[styles.dot, { backgroundColor: fg }]} />
      <AppText variant="label" style={{ color: fg }}>
        {label}
      </AppText>
    </View>
  );
}

/** An icon (decorative) beside a line of text. */
export function InfoRow({ icon, children, strong = false }: { icon: ReactNode; children: ReactNode; strong?: boolean }) {
  const { spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm, alignItems: 'flex-start' }]}>
      <View style={styles.icon} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {icon}
      </View>
      <AppText variant={strong ? 'bodyStrong' : 'body'} tone={strong ? 'default' : 'muted'} style={{ flex: 1 }}>
        {children}
      </AppText>
    </View>
  );
}

/** A bar of `total` segments with the first `done` filled. Decorative: say the step in words nearby. */
export function ProgressSteps({ total, done }: { total: number; done: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { gap: 4 }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.step, { backgroundColor: i < done ? colors.primary : colors.primarySoft }]} />
      ))}
    </View>
  );
}

/** A thin dashed line between sections of a card. */
export function Divider({ dashed = false }: { dashed?: boolean }) {
  const { colors } = useTheme();
  return <View style={{ borderTopWidth: 1, borderColor: colors.border, borderStyle: dashed ? 'dashed' : 'solid' }} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 26, paddingVertical: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  icon: { width: 20, alignItems: 'center', paddingTop: 2 },
  step: { flex: 1, height: 5, borderRadius: 3 },
});
