import { AppText, useTheme } from '@fixzeo/ui';
import { Check } from 'lucide-react-native';
import { Pressable } from 'react-native';

/** A small pill to pick one option (reason, day, time slot). The chosen one is solid brand colour with a tick. */
export function ChoiceChip({ label, selected, onPress, disabled }: { label: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        minHeight: 44,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : colors.surface,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {selected ? <Check color={colors.onPrimary} size={14} strokeWidth={3} /> : null}
      <AppText variant="label" style={{ color: selected ? colors.onPrimary : colors.text }}>
        {label}
      </AppText>
    </Pressable>
  );
}
