import { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from './Theme';

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  error?: boolean;
  autoFocus?: boolean;
  accessibilityLabel: string;
  onComplete?: (value: string) => void;
  /** White boxes with a thin border, as on the login screens. */
  outlined?: boolean;
}

/**
 * One hidden input drawn as boxes. A single real TextInput keeps paste and SMS autofill
 * (Android sms-otp, iOS oneTimeCode) working.
 */
export function OtpInput({
  value,
  onChange,
  length = 6,
  error = false,
  autoFocus = true,
  accessibilityLabel,
  onComplete,
  outlined = false,
}: OtpInputProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const ref = useRef<TextInputInstance>(null);
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <Pressable onPress={() => ref.current?.focus()} accessible={false}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        {Array.from({ length }, (_, i) => {
          const char = value[i] ?? '';
          const isActive = i === activeIndex && value.length < length;
          return (
            <View
              key={i}
              style={[
                styles.box,
                {
                  borderRadius: radius.md,
                  backgroundColor: outlined ? colors.surface : char ? colors.primarySoft : colors.surfaceRaised,
                  borderColor: error
                    ? colors.danger
                    : isActive
                      ? colors.primary
                      : outlined
                        ? char
                          ? colors.text
                          : colors.border
                        : char
                          ? colors.primarySoft
                          : colors.surfaceRaised,
                },
              ]}
            >
              <AppText style={[typography.number, { fontSize: 26, lineHeight: 30 }]}>{char}</AppText>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, '').slice(0, length);
          onChange(digits);
          if (digits.length === length) onComplete?.(digits);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus={autoFocus}
        accessibilityLabel={accessibilityLabel}
        caretHidden
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center' },
  box: {
    width: 48,
    height: 56,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
