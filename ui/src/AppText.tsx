import { Text, type TextProps } from 'react-native';
import type { ColorTheme, TextStyleName } from '@fixzeo/ui-tokens';

import { useTheme } from './Theme';

type Tone = 'default' | 'muted' | 'faint' | 'primary' | 'danger' | 'success' | 'onPrimary';

const toneKey: Record<Tone, keyof ColorTheme> = {
  default: 'text',
  muted: 'textMuted',
  faint: 'textFaint',
  primary: 'primaryText',
  danger: 'danger',
  success: 'success',
  onPrimary: 'onPrimary',
};

export interface AppTextProps extends TextProps {
  variant?: TextStyleName;
  tone?: Tone;
  align?: 'left' | 'center' | 'right';
}

/** Text that always uses Fixzeo type styles and theme colours. Scales with the phone's font size setting. */
export function AppText({ variant = 'body', tone = 'default', align, style, ...rest }: AppTextProps) {
  const { colors, typography } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      style={[typography[variant], { color: colors[toneKey[tone]], textAlign: align }, style]}
      {...rest}
    />
  );
}
