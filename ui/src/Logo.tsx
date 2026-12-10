import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { fonts } from '@fixzeo/ui-tokens';

import { AppText } from './AppText';
import { LOGO_MARK_PATH, LOGO_STOPS_DARK, LOGO_TILE } from './LogoPaths';
import { useTheme } from './Theme';

/**
 * The brand mark as the app icon shows it: the F + Z monogram in a bright blue-to-cyan gradient,
 * with a light sheen across its top, on a rounded deep-navy tile.
 */
/** The app icon. `circle` is the flat round badge used on the welcome screen. */
export function LogoMark({ size = 64, shape = 'tile' }: { size?: number; shape?: 'tile' | 'circle' }) {
  const id = useId().replace(/:/g, '');
  // The 361 x 360 mark sits in the middle half of a 720 x 720 tile.
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Fixzeo"
      style={
        shape === 'circle'
          ? { width: size, height: size, borderRadius: size / 2 }
          : { width: size, height: size, borderRadius: size * 0.24, boxShadow: '0px 8px 20px rgba(14, 26, 46, 0.28)' }
      }
    >
      <Svg width={size} height={size} viewBox="0 0 720 720">
        <Defs>
          <LinearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={LOGO_TILE[0]} />
            <Stop offset="1" stopColor={LOGO_TILE[1]} />
          </LinearGradient>
          <LinearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
            {LOGO_STOPS_DARK.map((s) => (
              <Stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </LinearGradient>
          <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.3} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {shape === 'circle' ? (
          <Circle cx={360} cy={360} r={360} fill={`url(#${id}t)`} />
        ) : (
          <Rect width={720} height={720} rx={173} fill={`url(#${id}t)`} />
        )}
        <Path d={LOGO_MARK_PATH} transform="translate(180 180)" fill={`url(#${id}m)`} />
        <Path d={LOGO_MARK_PATH} transform="translate(180 180)" fill={`url(#${id}s)`} />
      </Svg>
    </View>
  );
}

/** The lowercase "fixzeo" wordmark, with an optional small badge such as "Pro". */
export function Wordmark({ suffix, size = 40, color }: { suffix?: string; size?: number; color?: string }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]} accessibilityRole="header">
      <AppText style={[styles.word, { fontSize: size, lineHeight: size * 1.2 }, color ? { color } : null]}>
        fixzeo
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
  row: { flexDirection: 'row', alignItems: 'center' },
  word: { fontFamily: fonts.title[800], letterSpacing: -0.5 },
  badge: { paddingHorizontal: 10, paddingVertical: 4 },
});
