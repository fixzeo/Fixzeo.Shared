import { useTranslation } from '@fixzeo/i18n';
import { AppText, Button, LogoMark, Screen, useTheme, Wordmark } from '@fixzeo/ui';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';

import { useAppRole } from '../AppRoot';

/**
 * First screen: just the brand, centred, then the tagline and one button.
 * Entrance animation: logo pops in, name rises, bottom block fades up. Reanimated skips the
 * animation automatically when the phone's "reduce motion" setting is on.
 */
export function WelcomeScreen() {
  const role = useAppRole();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();

  return (
    <Screen
      scroll={false}
      footer={
        <Animated.View entering={FadeInUp.delay(700).duration(500)} style={{ gap: spacing.lg }}>
          <AppText variant="heading" tone="muted" align="center">
            {t(`welcome.${role}.tagline`)}
          </AppText>
          <View style={{ gap: spacing.sm }}>
            <Button
              size="large"
              label={t(`welcome.${role}.cta`)}
              onPress={() => router.push({ pathname: '/login', params: { mode: 'signup' } })}
            />
            <Button
              variant="ghost"
              label={t('welcome.haveAccount')}
              onPress={() => router.push({ pathname: '/login', params: { mode: 'login' } })}
            />
          </View>
          <AppText variant="caption" tone="faint" align="center">
            {t('welcome.terms')}
          </AppText>
        </Animated.View>
      }
    >
      <View style={[styles.center, { gap: spacing.lg }]}>
        <Animated.View entering={ZoomIn.springify().damping(14).mass(0.8)} style={[styles.ring, { width: 248, height: 248, backgroundColor: colors.surfaceRaised }]}>
          <View style={[styles.ring, { width: 184, height: 184, backgroundColor: colors.primarySoft }]}>
            <LogoMark size={104} />
          </View>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(300).duration(500)}>
          <Wordmark suffix={role === 'pro' ? 'PRO' : undefined} />
        </Animated.View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Sit slightly above the true middle, like most app splash layouts.
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 48 },
  ring: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
});
