/**
 * Fixzeo design tokens.
 * One source for colours, spacing, type and radii, shared by the customer app,
 * the pro app and the web apps. Brand: deep navy blue on white, made for blue-collar work.
 */

/** The brand palette. Every theme colour below is one of these or a tint / shade of one. */
const brand = {
  navy: '#1D3B6F',
  /** Deeper navy for bold blocks (banners, heroes) and pressed states. */
  navyDeep: '#13294B',
  paper: '#F5F7FB',
  white: '#FFFFFF',
  night: '#0E1A2E',
} as const;

export interface ColorTheme {
  background: string;
  surface: string;
  /** Filled blocks: icon tiles, inputs, unselected options. */
  surfaceRaised: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  primary: string;
  /** The brand colour as text: links, Add labels, selected values. Darker than primary so it stays readable. */
  primaryText: string;
  primaryPressed: string;
  /** Tinted background for chips, icon wells and selected rows. */
  primarySoft: string;
  onPrimary: string;
  primaryDisabled: string;
  success: string;
  /** Tinted backgrounds for success / danger chips and banners. */
  successSoft: string;
  dangerSoft: string;
  /** Quiet highlight (light coral): live dots, icons, progress. */
  accent: string;
  accentSoft: string;
  warning: string;
  danger: string;
  info: string;
  overlay: string;
  /** The bold block per screen (offer banner, live job card). */
  ink: string;
  onInk: string;
  onInkMuted: string;
  /** Near-black block: pro app while online. */
  night: string;
}

/** Default theme. Text colours keep at least 4.5:1 contrast on the background and on white. */
export const lightColors: ColorTheme = {
  background: brand.paper,
  surface: brand.white,
  surfaceRaised: '#EEF2F8',
  border: '#DDE3EC',
  text: brand.night,
  textMuted: '#4E5A6E',
  textFaint: '#5E6A7E',
  primary: brand.navy,
  primaryText: brand.navy,
  primaryPressed: brand.navyDeep,
  primarySoft: '#E6ECF6',
  onPrimary: brand.white,
  primaryDisabled: '#D3DCEA',
  success: '#1E7A46',
  successSoft: '#E3F4EA',
  dangerSoft: '#FBE7E5',
  accent: '#5B84C4',
  accentSoft: '#F1F5FB',
  warning: '#8A5A00',
  danger: '#B3261E',
  info: '#2E5E8C',
  overlay: 'rgba(14,26,46,0.45)',
  ink: brand.navyDeep,
  onInk: brand.white,
  onInkMuted: '#C9D6EC',
  night: '#0B1424',
};

/** Optional dark theme (not the default). */
export const darkColors: ColorTheme = {
  background: '#0B1220',
  surface: '#131C2E',
  surfaceRaised: '#1B2640',
  border: '#2A3753',
  text: '#F1F4FA',
  textMuted: '#C3CCDC',
  textFaint: '#A6B1C4',
  primary: '#7EA2E0',
  primaryText: '#A9C2EE',
  primaryPressed: '#5B84C4',
  primarySoft: '#1E2C4A',
  onPrimary: '#0B1220',
  primaryDisabled: '#2B3A5A',
  success: '#7FD3A1',
  successSoft: '#163425',
  dangerSoft: '#3A1D19',
  accent: '#7EA2E0',
  accentSoft: '#1E2C4A',
  warning: '#E0B25C',
  danger: '#F2867B',
  info: '#8AB4DE',
  overlay: 'rgba(0,0,0,0.6)',
  ink: brand.navy,
  onInk: brand.white,
  onInkMuted: '#C9D6EC',
  night: '#060B15',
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

/** Crisp, modest corners: cards 14, buttons 10. */
export const radius = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 18,
  pill: 999,
} as const;

/**
 * Font family names, one per weight (custom fonts can't be bolded with fontWeight on Android).
 * Mukta throughout: a clean humanist sans with matching Latin and Devanagari.
 * `title` is the heavier set used for headlines and prices.
 * The apps load these in AppRoot before the first screen renders.
 */
export const fonts = {
  title: { 600: 'Mukta_600SemiBold', 700: 'Mukta_700Bold', 800: 'Mukta_700Bold' },
  text: { 400: 'Mukta_400Regular', 500: 'Mukta_500Medium', 600: 'Mukta_600SemiBold', 700: 'Mukta_700Bold' },
} as const;

/** Text styles. Sizes are generous: many users are on small, low-cost phones. */
export const typography = {
  display: { fontSize: 30, lineHeight: 38, fontFamily: fonts.title[700] },
  title: { fontSize: 24, lineHeight: 32, fontFamily: fonts.title[700] },
  heading: { fontSize: 18, lineHeight: 25, fontFamily: fonts.title[700] },
  body: { fontSize: 16, lineHeight: 23, fontFamily: fonts.text[400] },
  bodyStrong: { fontSize: 16, lineHeight: 23, fontFamily: fonts.text[600] },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: fonts.text[400] },
  label: { fontSize: 13, lineHeight: 18, fontFamily: fonts.text[600] },
  /** Prices, codes, timers: bold with even-width figures. */
  number: { fontSize: 18, lineHeight: 24, fontFamily: fonts.title[700], fontVariant: ['tabular-nums'] },
} as const;

/**
 * Soft, neutral shadows (CSS box-shadow syntax; React Native 0.76+ renders it on both platforms).
 * card: resting cards. raised: sticky bars and selected items. glow: the main button.
 */
export const shadows = {
  card: '0px 1px 2px rgba(14, 26, 46, 0.04), 0px 4px 12px rgba(14, 26, 46, 0.05)',
  raised: '0px -2px 12px rgba(14, 26, 46, 0.08)',
  glow: '0px 6px 16px rgba(29, 59, 111, 0.30)',
  none: 'none',
} as const;

/**
 * Category tints: one light colour per trade, matching that trade's picture, so lists of trades read
 * colourful below the navy brand blocks. `fg` is a matching deeper tone.
 */
export const tints = {
  teal: { bg: '#E4F6F6', fg: '#0E7C7C' },
  amber: { bg: '#FFF6E0', fg: '#8A5A00' },
  orange: { bg: '#FFF1E6', fg: '#B0551A' },
  blue: { bg: '#E8F1FD', fg: '#1D5FB0' },
  green: { bg: '#E8F7EE', fg: '#1E7F4F' },
  purple: { bg: '#F1EDFD', fg: '#5B3FB0' },
} as const;
export type TintName = keyof typeof tints;

/** Fixed palette for the service illustrations (the same in light and dark themes). */
export const artPalette = {
  coral: '#2F5B9E',
  coralDark: '#1D3B6F',
  coralLight: '#C9D8F0',
  steel: '#C5D2E6',
  steelDark: '#1D3B6F',
  steelLight: '#EEF3FA',
  ink: '#13294B',
  screen: '#1D3B6F',
  water: '#5B8FD6',
  waterLight: '#D6E4F7',
  amber: '#F2B24C',
  amberDark: '#C98A1E',
  amberLight: '#FCE9C6',
  wood: '#D9A066',
  woodDark: '#B9824A',
  green: '#4FB477',
  greenLight: '#D4EEDD',
  white: '#FFFFFF',
  shadow: 'rgba(14, 26, 46, 0.10)',
} as const;

/** Minimum touch target in dp. Pro app uses the larger one. */
export const touchTarget = { default: 48, large: 56 } as const;

export type ThemeName = 'dark' | 'light';
export type Spacing = keyof typeof spacing;
export type Radius = keyof typeof radius;
export type TextStyleName = keyof typeof typography;
