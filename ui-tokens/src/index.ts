/**
 * Fixzeo design tokens.
 * One source for colours, spacing, type and radii, shared by the customer app,
 * the pro app and the web apps. Brand: indigo-violet on warm off-white.
 */

const brand = {
  indigo: '#5B5BD6',
  indigoDark: '#4646B8',
  indigoSoft: '#EDEDFC',
  indigoDisabled: '#B8B8EE',
  offWhite: '#FAF9F6',
} as const;

export interface ColorTheme {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  primary: string;
  primaryPressed: string;
  /** Tinted background for icon circles, chips and selected rows. */
  primarySoft: string;
  onPrimary: string;
  primaryDisabled: string;
  success: string;
  /** Tinted backgrounds for success / danger chips and banners. */
  successSoft: string;
  dangerSoft: string;
  /** Warm highlight for illustrations, offers and badges (used sparingly). */
  accent: string;
  accentSoft: string;
  warning: string;
  danger: string;
  info: string;
  overlay: string;
}

/** Default theme. Text colours keep at least 4.5:1 contrast on the background. */
export const lightColors: ColorTheme = {
  background: brand.offWhite,
  surface: '#FFFFFF',
  surfaceRaised: '#F3F2FB',
  border: '#E3E1EE',
  text: '#1B1A2E',
  textMuted: '#55536B',
  textFaint: '#6E6C86',
  primary: brand.indigo,
  primaryPressed: brand.indigoDark,
  primarySoft: brand.indigoSoft,
  onPrimary: '#FFFFFF',
  primaryDisabled: brand.indigoDisabled,
  success: '#15803D',
  successSoft: '#E7F6EC',
  dangerSoft: '#FDECEC',
  accent: '#F5A524',
  accentSoft: '#FFF4DF',
  warning: '#B45309',
  danger: '#DC2626',
  info: '#2563EB',
  overlay: 'rgba(27,26,46,0.4)',
};

/** Optional dark theme (not the default). */
export const darkColors: ColorTheme = {
  background: '#13131F',
  surface: '#1C1C2B',
  surfaceRaised: '#252537',
  border: '#2F2F45',
  text: '#F5F4FA',
  textMuted: '#A9A7C0',
  textFaint: '#8A88A3',
  primary: '#7474E8',
  primaryPressed: brand.indigo,
  primarySoft: '#26264A',
  onPrimary: '#FFFFFF',
  primaryDisabled: '#3A3A6A',
  success: '#22C55E',
  successSoft: '#14301F',
  dangerSoft: '#3A1A1A',
  accent: '#F5B544',
  accentSoft: '#3A2E14',
  warning: '#F59E0B',
  danger: '#F87171',
  info: '#60A5FA',
  overlay: 'rgba(0,0,0,0.6)',
};

export const colors = { dark: darkColors, light: lightColors, brand } as const;

/** 4-pt spacing scale. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Text styles. Sizes are generous: many users are on small, low-cost phones. */
export const typography = {
  display: { fontSize: 36, lineHeight: 42, fontWeight: '800' },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.8 },
} as const;

/** Minimum touch target in dp. Pro app uses the larger one. */
export const touchTarget = { default: 48, large: 56 } as const;

export type ThemeName = 'dark' | 'light';
export type Spacing = keyof typeof spacing;
export type Radius = keyof typeof radius;
export type TextStyleName = keyof typeof typography;
