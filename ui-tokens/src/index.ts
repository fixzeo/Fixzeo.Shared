/**
 * Fixzeo design tokens.
 * One source for colours, spacing, type and radii, shared by the customer app,
 * the pro app and the web apps. Brand: warm coral on light grey, with white cards.
 */

/** The brand palette. Every theme colour below is one of these or a tint / shade of one. */
const brand = {
  coral: '#D96868',
  /** Deeper coral for text, links and blocks that carry small white text (coral alone is too light for that). */
  coralDeep: '#A8403F',
  paper: '#F1F1F1',
  white: '#FFFFFF',
  night: '#231A1A',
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
  surfaceRaised: '#F7F2F1',
  border: '#E4E0DF',
  text: brand.night,
  textMuted: '#5C5454',
  textFaint: '#6B6363',
  primary: brand.coral,
  primaryText: brand.coralDeep,
  primaryPressed: '#C25353',
  primarySoft: '#FBEBEA',
  onPrimary: brand.white,
  primaryDisabled: '#EFDDDC',
  success: '#1E7A46',
  successSoft: '#E3F4EA',
  dangerSoft: '#FBE7E5',
  accent: '#E99393',
  accentSoft: '#FDF4F3',
  warning: '#8A5A00',
  danger: '#B3261E',
  info: '#2E5E8C',
  overlay: 'rgba(35,26,26,0.45)',
  ink: '#B84E4E',
  onInk: brand.white,
  onInkMuted: '#FBE1E1',
  night: brand.night,
};

/** Optional dark theme (not the default). */
export const darkColors: ColorTheme = {
  background: '#151010',
  surface: '#1F1818',
  surfaceRaised: '#2A2120',
  border: '#3A2E2D',
  text: '#F7F1F0',
  textMuted: '#D3C5C4',
  textFaint: '#B9AAA9',
  primary: '#E58080',
  primaryText: '#F0A3A3',
  primaryPressed: '#D96868',
  primarySoft: '#3A2423',
  onPrimary: '#151010',
  primaryDisabled: '#4A3533',
  success: '#7FD3A1',
  successSoft: '#163425',
  dangerSoft: '#3A1D19',
  accent: '#E58080',
  accentSoft: '#3A2423',
  warning: '#E0B25C',
  danger: '#F2867B',
  info: '#8AB4DE',
  overlay: 'rgba(0,0,0,0.6)',
  ink: '#7A3535',
  onInk: brand.white,
  onInkMuted: '#FBE1E1',
  night: '#0E0A0A',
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
  card: '0px 1px 2px rgba(35, 26, 26, 0.04), 0px 4px 12px rgba(35, 26, 26, 0.05)',
  raised: '0px -2px 12px rgba(35, 26, 26, 0.08)',
  glow: '0px 6px 16px rgba(217, 104, 104, 0.30)',
  none: 'none',
} as const;

/**
 * Category tints: warm pastels from the coral family, so each trade tile is a little different
 * while the whole app stays on the coral theme. `fg` is a matching deeper tone.
 */
export const tints = {
  coral: { bg: '#FDECEA', fg: '#B9524C' },
  peach: { bg: '#FCEEEB', fg: '#B9524C' },
  apricot: { bg: '#FBEAE7', fg: '#A8403F' },
  rose: { bg: '#FCE9E7', fg: '#A8403F' },
  blush: { bg: '#F9EEEC', fg: '#9E4F49' },
} as const;
export type TintName = keyof typeof tints;

/** Fixed palette for the service illustrations (the same in light and dark themes). */
export const artPalette = {
  coral: '#E07A72',
  coralDark: '#B9524C',
  coralLight: '#F8C9C3',
  steel: '#E9BDB8',
  steelDark: '#B9524C',
  steelLight: '#FBEDEB',
  ink: '#7E2F2D',
  screen: '#8E3836',
  water: '#E58A82',
  waterLight: '#FBD9D5',
  amber: '#EE8E85',
  amberDark: '#C25353',
  amberLight: '#FBDCD8',
  wood: '#E8958D',
  woodDark: '#B9524C',
  green: '#D65F58',
  greenLight: '#F8C9C3',
  white: '#FFFFFF',
  shadow: 'rgba(35, 26, 26, 0.10)',
} as const;

/** Minimum touch target in dp. Pro app uses the larger one. */
export const touchTarget = { default: 48, large: 56 } as const;

export type ThemeName = 'dark' | 'light';
export type Spacing = keyof typeof spacing;
export type Radius = keyof typeof radius;
export type TextStyleName = keyof typeof typography;
