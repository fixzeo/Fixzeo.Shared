import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from './Theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'default' | 'large';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Optional icon shown before the label. */
  icon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  label,
  variant = 'primary',
  size = 'default',
  loading = false,
  disabled,
  icon,
  fullWidth = true,
  ...rest
}: ButtonProps) {
  const { colors, radius, spacing, touchTarget } = useTheme();
  const isDisabled = disabled || loading;
  const height = size === 'large' ? touchTarget.large : touchTarget.default;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={8}
      style={({ pressed }) => {
        const bg =
          variant === 'primary'
            ? isDisabled
              ? colors.primaryDisabled
              : pressed
                ? colors.primaryPressed
                : colors.primary
            : variant === 'secondary'
              ? pressed
                ? colors.surfaceRaised
                : 'transparent'
              : pressed
                ? colors.surface
                : 'transparent';
        return [
          styles.base,
          {
            minHeight: height,
            borderRadius: radius.pill,
            paddingHorizontal: spacing.xl,
            backgroundColor: bg,
            borderWidth: variant === 'secondary' ? 1.5 : 0,
            borderColor: variant === 'secondary' ? (isDisabled ? colors.border : colors.primary) : 'transparent',
            alignSelf: fullWidth ? 'stretch' : 'flex-start',
            opacity: variant !== 'primary' && isDisabled ? 0.5 : 1,
          },
        ];
      }}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.onPrimary : colors.primary} />
      ) : (
        <View style={[styles.row, { gap: spacing.sm }]}>
          {icon}
          <AppText variant="bodyStrong" tone={variant === 'primary' ? 'onPrimary' : 'primary'}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
