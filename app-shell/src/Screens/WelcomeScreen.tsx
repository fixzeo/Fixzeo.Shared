import { useTranslation } from '@fixzeo/i18n';
import { AppText, Button, LogoMark, useTheme, Wordmark } from '@fixzeo/ui';
import { useRouter } from 'expo-router';
import { ShieldCheck, Tag, UserRoundCheck } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppRole } from '../AppRoot';

export interface WelcomeScreenProps {
  /** Up to three photos of the work, fanned out at the bottom of the brand panel. */
  photos?: ImageSourcePropType[];
}

/**
 * First screen: a navy brand panel (logo, headline, what Fixzeo is, photos of the work), the
 * customer's three promises, then the buttons. Reanimated skips the entrance animation when the
 * phone's "reduce motion" setting is on.
 */
export function WelcomeScreen({ photos = [] }: WelcomeScreenProps) {
  const role = useAppRole();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, spacing, radius, shadows, tints } = useTheme();
  const shown = photos.slice(0, 3);
  // Pro has no photos or promises: the panel fills the screen and carries the big round logo instead.
  const fill = role === 'pro' && !shown.length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.grow} bounces={false} showsVerticalScrollIndicator={false}>
        {/* ---------------- Brand panel ---------------- */}
        <View style={[styles.panel, { backgroundColor: colors.ink, paddingBottom: shown.length ? 0 : spacing['2xl'] }, fill && styles.grow]}>
          <View pointerEvents="none" style={[styles.glow, { backgroundColor: colors.primary }]} />
          <SafeAreaView edges={['top']} style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.lg, gap: spacing.md }}>
            <Animated.View entering={FadeIn.duration(400)} style={[styles.row, { gap: spacing.md }]}>
              <LogoMark size={44} />
              <Wordmark size={30} color={colors.onInk} suffix={role === 'pro' ? 'PRO' : undefined} />
            </Animated.View>
            <Animated.View entering={FadeInUp.delay(150).duration(500)} style={{ gap: spacing.sm, marginTop: spacing.sm }}>
              <AppText variant="hero" accessibilityRole="header" style={{ color: colors.onInk }}>
                {t(`welcome.${role}.titleBefore`)}
                <AppText variant="hero" style={{ color: colors.warm }}>
                  {t(`welcome.${role}.titleAccent`)}
                </AppText>
                {t(`welcome.${role}.titleAfter`)}
              </AppText>
              <AppText style={{ color: colors.onInkMuted }}>{t(`welcome.${role}.body`)}</AppText>
            </Animated.View>
          </SafeAreaView>

          {shown.length ? (
            <Animated.View entering={FadeInUp.delay(300).duration(600)} style={[styles.collage, { marginTop: spacing.xl }]}>
              {shown.map((source, i) => (
                <Image
                  key={i}
                  source={source}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                  style={[styles.photo, PHOTO_PLACES[i], { borderRadius: radius.xl, borderColor: colors.onInk, boxShadow: shadows.lift }]}
                />
              ))}
            </Animated.View>
          ) : null}

          {fill ? (
            <Animated.View entering={FadeIn.delay(300).duration(600)} style={styles.centre}>
              <LogoMark size={140} shape="circle" />
            </Animated.View>
          ) : null}
        </View>

        {/* ---------------- Promises ---------------- */}
        {role === 'customer' ? (
          <Animated.View entering={FadeInUp.delay(450).duration(500)} style={{ paddingHorizontal: spacing.xl, paddingTop: spacing['2xl'], gap: spacing.md }}>
            <Promise icon={<Tag color={tints.amber.fg} size={20} />} tint={tints.amber.bg} text={t('welcome.customer.promisePrice')} />
            <Promise icon={<UserRoundCheck color={tints.blue.fg} size={20} />} tint={tints.blue.bg} text={t('home.promiseVerified')} />
            <Promise icon={<ShieldCheck color={tints.green.fg} size={20} />} tint={tints.green.bg} text={t('home.promiseGuarantee')} />
          </Animated.View>
        ) : null}
      </ScrollView>

      {/* ---------------- Actions ---------------- */}
      <SafeAreaView edges={['bottom']}>
        <Animated.View entering={FadeInUp.delay(600).duration(500)} style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm }}>
          {/* The pro button already reads "Login / Join", so a second "I already have an account" would do the same thing. */}
          <Button
            size="large"
            variant="warm"
            label={t(`welcome.${role}.cta`)}
            onPress={() => router.push(role === 'pro' ? '/login' : { pathname: '/login', params: { mode: 'signup' } })}
          />
          {role === 'pro' ? null : (
            <Button variant="ghost" label={t('welcome.haveAccount')} onPress={() => router.push({ pathname: '/login', params: { mode: 'login' } })} />
          )}
          <AppText variant="caption" tone="faint" align="center">
            {t('welcome.terms')}
          </AppText>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

/** One promise line: a tinted icon square and the text. */
function Promise({ icon, tint, text }: { icon: ReactNode; tint: string; text: string }) {
  const { spacing, radius } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.md }]}>
      <View
        style={[styles.promiseIcon, { borderRadius: radius.md, backgroundColor: tint }]}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {icon}
      </View>
      <AppText variant="bodyStrong" style={{ flex: 1 }}>
        {text}
      </AppText>
    </View>
  );
}

/** Left, centre (in front) and right photo of the fan; the panel's bottom edge crops them. */
const PHOTO_PLACES = [
  { left: 0, top: 14, width: '40%', height: 150, transform: [{ rotate: '-4deg' }] },
  { left: '29%', top: 0, width: '42%', height: 164, zIndex: 2 },
  { right: 0, top: 18, width: '38%', height: 146, transform: [{ rotate: '4deg' }] },
] as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flexGrow: 1 },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 24 },
  row: { flexDirection: 'row', alignItems: 'center' },
  panel: { overflow: 'hidden' },
  glow: { position: 'absolute', width: 340, height: 340, borderRadius: 170, top: -150, right: -120, opacity: 0.35 },
  collage: { height: 150, marginHorizontal: 24 },
  photo: { position: 'absolute', borderWidth: 3 },
  promiseIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
