import { forwardRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from './Theme';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Fixed text or element shown inside the field before the input, e.g. "+91". */
  prefix?: ReactNode;
  error?: string | null;
  helper?: string;
  /** White field with a thin border and a bold label, as on the login screens. */
  outlined?: boolean;
}

export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  { label, prefix, error, helper, outlined = false, onFocus, onBlur, ...rest },
  ref,
) {
  const { colors, radius, spacing, typography, touchTarget } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : outlined ? colors.border : colors.surfaceRaised;

  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant={outlined ? 'bodyStrong' : 'label'} tone={outlined ? 'default' : 'muted'}>
        {label}
      </AppText>
      <View
        style={[
          styles.field,
          {
            minHeight: touchTarget.large,
            borderRadius: radius.md,
            backgroundColor: focused || outlined ? colors.surface : colors.surfaceRaised,
            borderColor,
            boxShadow: focused && !error && !outlined ? `0px 0px 0px 4px ${colors.primarySoft}` : 'none',
          },
        ]}
      >
        {prefix ? (
          <View
            style={[
              styles.prefix,
              {
                paddingHorizontal: spacing.lg,
                borderRightColor: outlined ? colors.border : colors.primarySoft,
              },
            ]}
          >
            {typeof prefix === 'string' ? <AppText variant="bodyStrong">{prefix}</AppText> : prefix}
          </View>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.primary}
          maxFontSizeMultiplier={1.6}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            typography.body,
            styles.input,
            { color: colors.text, paddingHorizontal: spacing.lg },
            rest.multiline && { minHeight: 120, paddingVertical: spacing.md },
          ]}
          {...rest}
        />
      </View>
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" tone="faint">
          {helper}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  prefix: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    borderRightWidth: 1,
  },
  // Transparent outline hides the browser's own focus ring on web; the field border shows focus instead.
  input: { flex: 1, alignSelf: 'stretch', outlineColor: 'transparent' },
});
