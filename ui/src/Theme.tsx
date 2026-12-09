import { createContext, use, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';
import {
  colors,
  radius,
  shadows,
  spacing,
  tints,
  touchTarget,
  typography,
  type ColorTheme,
  type ThemeName,
} from '@fixzeo/ui-tokens';

export interface Theme {
  name: ThemeName;
  isDark: boolean;
  colors: ColorTheme;
  spacing: typeof spacing;
  radius: typeof radius;
  shadows: typeof shadows;
  tints: typeof tints;
  typography: typeof typography;
  touchTarget: typeof touchTarget;
}

function buildTheme(name: ThemeName): Theme {
  return {
    name,
    isDark: name === 'dark',
    colors: name === 'dark' ? colors.dark : colors.light,
    spacing,
    radius,
    shadows,
    tints,
    typography,
    touchTarget,
  };
}

const ThemeContext = createContext<Theme | null>(null);

interface ThemeProviderProps {
  /** Theme to use. Default: the light coral-on-grey brand theme. */
  forced?: ThemeName;
  /** Follow the phone's light/dark setting instead (only when `forced` is not set). */
  followSystem?: boolean;
}

export function ThemeProvider({ forced, followSystem = false, children }: PropsWithChildren<ThemeProviderProps>) {
  const system = useColorScheme();
  const name: ThemeName = forced ?? (followSystem && system === 'dark' ? 'dark' : 'light');
  const theme = useMemo(() => buildTheme(name), [name]);
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}

export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside <ThemeProvider>');
  return theme;
}
