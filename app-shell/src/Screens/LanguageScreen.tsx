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
  const { colors, spacing, radius } = useTheme();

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
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: pressed ? colors.primarySoft : colors.surface,
                  },
                ]}
              >
                <View style={[styles.letter, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
                  <AppText variant="title" tone="onPrimary">
                    {o.letter}
                  </AppText>
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="heading">{o.title}</AppText>
                  <AppText tone="muted">{o.sub}</AppText>
                </View>
                {selected ? <Check color={colors.primary} size={22} /> : <ChevronRight color={colors.textFaint} size={22} />}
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
  option: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5 },
  letter: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
});
