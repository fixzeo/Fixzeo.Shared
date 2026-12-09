import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from './Theme';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  accessibilityLabel?: string;
}

/** Small pill switch, e.g. English / हिन्दी. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.row, { backgroundColor: colors.surfaceRaised, borderRadius: radius.pill }]}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            onPress={() => onChange(o.value)}
            hitSlop={6}
            style={[
              styles.item,
              { borderRadius: radius.pill, paddingHorizontal: spacing.lg, backgroundColor: selected ? colors.primary : 'transparent' },
            ]}
          >
            <AppText variant="label" tone={selected ? 'onPrimary' : 'muted'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', padding: 4 },
  item: { minHeight: 36, justifyContent: 'center' },
});
