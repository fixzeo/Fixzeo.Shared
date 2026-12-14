import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from './Theme';

export interface ToggleProps {
  value: boolean;
  onChange: (next: boolean) => void;
  /** Spoken name, e.g. "Go online". */
  accessibilityLabel: string;
  /** Saving: shows a spinner in the knob and ignores taps. */
  busy?: boolean;
  disabled?: boolean;
}

/** On/off switch: green track when on. The whole 48dp-tall area is tappable. */
export function Toggle({ value, onChange, accessibilityLabel, busy = false, disabled = false }: ToggleProps) {
  const { colors } = useTheme();
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: off, busy }}
      disabled={off}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={styles.area}
    >
      <View style={[styles.track, { backgroundColor: value ? colors.success : colors.border, opacity: disabled ? 0.5 : 1 }]}>
        <View style={[styles.knob, { backgroundColor: colors.onInk, alignSelf: value ? 'flex-end' : 'flex-start' }]}>
          {busy ? <ActivityIndicator size="small" color={value ? colors.success : colors.textMuted} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  area: { minHeight: 48, minWidth: 56, alignItems: 'center', justifyContent: 'center' },
  track: { width: 54, height: 32, borderRadius: 16, padding: 3, justifyContent: 'center' },
  knob: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
