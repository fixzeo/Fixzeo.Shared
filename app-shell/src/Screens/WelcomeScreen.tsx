import { useTranslation } from '@fixzeo/i18n';
import { AppText, Button, LogoMark, useTheme, Wordmark } from '@fixzeo/ui';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppRole } from '../AppRoot';

/**
 * First screen, splash style: plain white, the round logo and name in the middle, the buttons at the
 * bottom. Reanimated skips the entrance animation when the phone's "reduce motion" setting is on.
 */
export function WelcomeScreen() {
  const role = useAppRole();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: '#FFFFFF' }]} edges={['top', 'bottom']}>
      <View style={[styles.center, { gap: spacing.lg }]}>
        <Animated.View entering={ZoomIn.springify().damping(14).mass(0.8)}>
          <LogoMark size={150} shape="circle" />
        </Animated.View>
        <Animated.View entering={FadeIn.delay(250).duration(500)}>
          <Wordmark size={44} color={colors.primary} suffix={role === 'pro' ? 'PRO' : undefined} />
        </Animated.View>
      </View>
      <Animated.View entering={FadeInUp.delay(600).duration(500)} style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: spacing.md }}>
        <View style={{ gap: spacing.sm }}>
          {/* The pro button already reads "Login / Join", so a second "I already have an account" would do the same thing. */}
          <Button
            size="large"
            label={t(`welcome.${role}.cta`)}
            onPress={() => router.push(role === 'pro' ? '/login' : { pathname: '/login', params: { mode: 'signup' } })}
          />
          {role === 'pro' ? null : (
            <Button
              variant="ghost"
              label={t('welcome.haveAccount')}
              onPress={() => router.push({ pathname: '/login', params: { mode: 'login' } })}
            />
          )}
        </View>
        <AppText variant="caption" tone="faint" align="center">
          {t('welcome.terms')}
        </AppText>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
