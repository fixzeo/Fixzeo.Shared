import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from './Theme';

/**
 * `warm`: the one main action on a screen (amber with navy text). Use at most once per screen.
 * `danger`: confirms a step that cancels, removes or can't be undone (solid red, white text).
 */
export type ButtonVariant = 'primary' | 'warm' | 'danger' | 'secondary' | 'ghost';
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
  const { colors, radius, spacing, touchTarget, typography, shadows } = useTheme();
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
            : variant === 'warm'
              ? isDisabled
                ? colors.primaryDisabled
                : pressed
                  ? colors.warmPressed
                  : colors.warm
              : variant === 'danger'
                ? isDisabled
                  ? colors.primaryDisabled
                  : colors.danger
              : variant === 'secondary'
                ? pressed
                  ? colors.primarySoft
                  : 'transparent'
                : pressed
                  ? colors.surface
                  : 'transparent';
        return [
          styles.base,
          {
            minHeight: height,
            borderRadius: radius.md,
            paddingHorizontal: spacing.xl,
            backgroundColor: bg,
            borderWidth: variant === 'secondary' ? 1 : 0,
            borderColor: variant === 'secondary' ? colors.border : colors.primary,
            boxShadow: variant === 'warm' && !isDisabled ? shadows.warmGlow : shadows.none,
            transform: [{ scale: pressed ? 0.98 : 1 }],
            // Red has no pressed token: dim it slightly instead.
            ...(variant === 'danger' && pressed ? { opacity: 0.88 } : null),
            alignSelf: fullWidth ? 'stretch' : 'flex-start',
            opacity: (variant === 'secondary' || variant === 'ghost') && isDisabled ? 0.5 : 1,
          },
        ];
      }}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? colors.onPrimary : variant === 'warm' ? colors.onWarm : colors.primary} />
      ) : (
        <View style={[styles.row, { gap: spacing.sm }]}>
          {icon}
          <AppText
            variant="bodyStrong"
            tone={variant === 'primary' || variant === 'warm' || variant === 'danger' ? (isDisabled ? 'faint' : 'onPrimary') : 'primary'}
            style={[{ fontFamily: typography.bodyStrong.fontFamily }, variant === 'warm' && !isDisabled ? { color: colors.onWarm } : null]}
          >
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
