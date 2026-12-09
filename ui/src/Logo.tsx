import { StyleSheet, View } from 'react-native';

import { fonts } from '@fixzeo/ui-tokens';

import { AppText } from './AppText';
import { useTheme } from './Theme';

/** Square brand mark: coral tile with a bold F. Placeholder until the final logo is designed. */
export function LogoMark({ size = 64 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Fixzeo"
      style={[styles.mark, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: colors.primary }]}
    >
      <AppText style={{ fontSize: size * 0.56, lineHeight: size * 0.7, fontFamily: fonts.title[800] }} tone="onPrimary">
        F
      </AppText>
    </View>
  );
}

/** "Fixzeo" in the brand colour, with an optional small badge such as "Pro". */
export function Wordmark({ suffix, size = 40 }: { suffix?: string; size?: number }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]} accessibilityRole="header">
      <AppText style={[styles.word, { fontSize: size, lineHeight: size * 1.2 }]}>
        Fixzeo
      </AppText>
      {suffix ? (
        <View style={[styles.badge, { backgroundColor: colors.primarySoft, borderRadius: radius.sm }]}>
          <AppText variant="label" tone="primary">
            {suffix}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  word: { fontFamily: fonts.title[800], letterSpacing: -0.5 },
  badge: { paddingHorizontal: 10, paddingVertical: 4 },
});
