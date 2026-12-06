import { useTranslation } from '@fixzeo/i18n';
import { AppText, useTheme } from '@fixzeo/ui';
import { View } from 'react-native';

/** "Step 1 of 2" label and progress bar shown on the sign-up screens. */
export function StepHeader({ current, total }: { current: number; total: number }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  if (total < 2) return <View style={{ height: spacing.xl }} />;
  return (
    <View style={{ gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl }}>
      <AppText variant="label" tone="primary">
        {t('onboarding.step', { current, total })}
      </AppText>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 4,
              borderRadius: radius.pill,
              backgroundColor: i < current ? colors.primary : colors.primarySoft,
            }}
          />
        ))}
      </View>
    </View>
  );
}
