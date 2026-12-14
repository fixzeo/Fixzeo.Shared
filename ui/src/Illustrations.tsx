/**
 * Flat vector illustrations drawn in the theme colours (forest, soft sage, cream).
 * Each takes a width; height follows the art's aspect ratio. Decorative: hidden from screen readers.
 */
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from './Theme';

interface ArtProps {
  width?: number;
}

// On web the svg is a DOM element, so use the ARIA attribute there.
const hidden =
  Platform.OS === 'web'
    ? ({ 'aria-hidden': true } as const)
    : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const);

/** Magnifier over a water drop and a crack: "tell us the problem". */
export function DiagnoseArt({ width = 96 }: ArtProps) {
  const { colors } = useTheme();
  return (
    <Svg width={width} height={width} viewBox="0 0 96 96" {...hidden}>
      <Circle cx={48} cy={48} r={44} fill={colors.primarySoft} />
      <Rect x={20} y={22} width={44} height={52} rx={6} fill={colors.surface} />
      <Path d="M30 30 l6 10 l-5 7 l7 9" stroke={colors.border} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d="M48 34 c0 0 -9 10 -9 16 a9 9 0 0 0 18 0 c0 -6 -9 -16 -9 -16 Z" fill={colors.primary} />
      <Circle cx={45} cy={52} r={2.2} fill={colors.surface} opacity={0.8} />
      <Circle cx={60} cy={60} r={14} fill="none" stroke={colors.accent} strokeWidth={5} />
      <Rect x={68} y={70} width={7} height={18} rx={3.5} fill={colors.accent} transform="rotate(-45 71.5 79)" />
    </Svg>
  );
}

/** Clipboard with a tick: empty bookings list. */
export function EmptyBookingsArt({ width = 140 }: ArtProps) {
  const { colors } = useTheme();
  return (
    <Svg width={width} height={width * 0.85} viewBox="0 0 140 120" {...hidden}>
      <Circle cx={70} cy={62} r={52} fill={colors.primarySoft} />
      <Rect x={42} y={24} width={56} height={76} rx={8} fill={colors.surface} stroke={colors.border} strokeWidth={2} />
      <Rect x={56} y={18} width={28} height={12} rx={6} fill={colors.primary} />
      <Rect x={52} y={44} width={36} height={6} rx={3} fill={colors.primarySoft} />
      <Rect x={52} y={58} width={28} height={6} rx={3} fill={colors.primarySoft} />
      <Rect x={52} y={72} width={32} height={6} rx={3} fill={colors.primarySoft} />
      <Circle cx={98} cy={88} r={16} fill={colors.accent} />
      <Path d="M90 88 l6 6 l10 -12" stroke={colors.surface} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Pro with a toolbox and a phone alert: pro app home while offline / waiting. */
export function ProWaitingArt({ width = 180 }: ArtProps) {
  const { colors } = useTheme();
  return (
    <Svg width={width} height={width * 0.7} viewBox="0 0 170 120" {...hidden}>
      <Rect x={0} y={0} width={170} height={120} rx={20} fill={colors.primarySoft} />
      {/* toolbox */}
      <Rect x={22} y={70} width={56} height={34} rx={5} fill={colors.primary} />
      <Rect x={22} y={70} width={56} height={9} fill={colors.primaryPressed} />
      <Path d="M40 70 v-8 a4 4 0 0 1 4 -4 h12 a4 4 0 0 1 4 4 v8" stroke={colors.primaryPressed} strokeWidth={4} fill="none" />
      <Rect x={46} y={84} width={8} height={6} rx={1.5} fill={colors.accent} />
      {/* phone */}
      <Rect x={98} y={22} width={46} height={84} rx={9} fill={colors.text} />
      <Rect x={102} y={30} width={38} height={66} rx={5} fill={colors.surface} />
      <Rect x={106} y={40} width={30} height={20} rx={4} fill={colors.primarySoft} />
      <Circle cx={113} cy={50} r={4} fill={colors.primary} />
      <Rect x={120} y={46} width={12} height={3} rx={1.5} fill={colors.primary} />
      <Rect x={120} y={52} width={9} height={3} rx={1.5} fill={colors.textFaint} />
      <Rect x={106} y={66} width={30} height={9} rx={4.5} fill={colors.success} />
      <Rect x={106} y={79} width={30} height={9} rx={4.5} fill={colors.border} />
      {/* alert waves */}
      <Path d="M150 34 a14 14 0 0 1 0 20" stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M156 28 a22 22 0 0 1 0 32" stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.6} />
    </Svg>
  );
}

/** Small expert avatar: round face with a cap in the brand colour. */
export function ExpertAvatar({ size = 56 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56" {...hidden}>
      <Circle cx={28} cy={28} r={28} fill={colors.primarySoft} />
      <Path d="M10 52 a18 14 0 0 1 36 0 Z" fill={colors.primary} />
      <Circle cx={28} cy={26} r={11} fill="#F2C8A0" />
      <Path d="M16 24 a12 11 0 0 1 24 0 Z" fill={colors.primaryPressed} />
      <Rect x={14} y={22} width={30} height={4} rx={2} fill={colors.primaryPressed} />
      <Circle cx={28} cy={17} r={2} fill={colors.accent} />
    </Svg>
  );
}
