import { LANGUAGES, useLanguage, type Language } from '@fixzeo/i18n';
import { AppText, LanguageArt, LogoMark, useTheme } from '@fixzeo/ui';
import { useRouter } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLanguageChoice } from '../AppRoot';

/** Shown in both languages on purpose: the person has not chosen one yet. */
const OPTIONS: Record<Language, { title: string; sub: string; letter: string }> = {
  en: { title: 'English', sub: 'Continue in English', letter: 'A' },
  hi: { title: 'हिन्दी', sub: 'हिन्दी में जारी रखें', letter: 'अ' },
};

/** First launch only: pick the app language. It can be changed later from Account. */
export function LanguageScreen() {
  const router = useRouter();
  const { language, setLanguage } = useLanguage();
  const { chosen, markChosen } = useLanguageChoice();
  const { colors, spacing, radius, shadows } = useTheme();

  function choose(lang: Language) {
    setLanguage(lang);
    markChosen();
    router.replace('/welcome');
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.root, { padding: spacing.xl, justifyContent: 'center', gap: spacing.xl }]}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: 'center', gap: spacing.lg }}>
          <LogoMark size={56} />
          <LanguageArt width={200} />
          <View style={{ alignItems: 'center', gap: spacing.xs }}>
            <AppText variant="title" align="center" accessibilityRole="header">
              Choose your language
            </AppText>
            <AppText variant="heading" tone="muted" align="center">
              अपनी भाषा चुनें
            </AppText>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(250).duration(500)} style={{ gap: spacing.md }}>
          {LANGUAGES.map((lang) => {
            const o = OPTIONS[lang];
            const selected = chosen && lang === language;
            return (
              <Pressable
                key={lang}
                accessibilityRole="button"
                accessibilityLabel={`${o.title}. ${o.sub}`}
                onPress={() => choose(lang)}
                style={({ pressed }) => [
                  styles.option,
                  {
                    gap: spacing.lg,
                    padding: spacing.lg,
                    borderRadius: radius.lg,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.accentSoft : pressed ? colors.primarySoft : colors.surface,
                    boxShadow: pressed ? shadows.card : shadows.raised,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                ]}
              >
                <View style={[styles.letter, { backgroundColor: colors.primary }]}>
                  <AppText variant="title" tone="onPrimary">
                    {o.letter}
                  </AppText>
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="heading">{o.title}</AppText>
                  <AppText tone="muted">{o.sub}</AppText>
                </View>
                <View style={[styles.go, { backgroundColor: selected ? colors.primary : colors.surfaceRaised }]}>
                  {selected ? <Check color={colors.onPrimary} size={18} /> : <ChevronRight color={colors.primary} size={18} />}
                </View>
              </Pressable>
            );
          })}
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 80 },
  letter: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  go: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
