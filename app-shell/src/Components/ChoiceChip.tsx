import { AppText, useTheme } from '@fixzeo/ui';
import { Pressable } from 'react-native';

/** A small pill to pick one option (reason, day, time slot). */
export function ChoiceChip({ label, selected, onPress, disabled }: { label: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primarySoft : colors.surface,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <AppText variant="label" style={{ color: selected ? colors.primaryText : colors.text }}>
        {label}
      </AppText>
    </Pressable>
  );
}
