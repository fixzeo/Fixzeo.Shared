import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from './Theme';

export interface ScreenProps {
  /** Content pinned to the bottom (e.g. the main button). Stays above the keyboard. */
  footer?: ReactNode;
  /** Scroll the content. Default true. */
  scroll?: boolean;
  /**
   * Full-width block at the very top of the scroll content, running under the status bar. It owns
   * the top safe area (wrap its content in a top-edge SafeAreaView). Only used with `scroll`.
   */
  hero?: ReactNode;
  /** White page (default). Pass false for the light grey page that sets white sections apart. */
  plain?: boolean;
}

/** Standard page: safe area, theme background, keyboard handling, consistent padding. */
export function Screen({ children, footer, scroll = true, hero, plain = true }: PropsWithChildren<ScreenProps>) {
  const { colors, spacing } = useTheme();
  const padding = { paddingHorizontal: spacing.lg };

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: plain ? colors.surface : colors.background }]}
      edges={hero && scroll ? ['bottom'] : ['top', 'bottom']}
    >
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          hero ? (
            <ScrollView contentContainerStyle={[styles.grow, { paddingBottom: spacing.xl }]} keyboardShouldPersistTaps="handled">
              {hero}
              <View style={[styles.grow, padding, { paddingTop: spacing.lg }]}>{children}</View>
            </ScrollView>
          ) : (
            <ScrollView
              contentContainerStyle={[styles.grow, padding, { paddingTop: spacing.lg, paddingBottom: spacing.xl }]}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          )
        ) : (
          <View style={[styles.root, padding, { paddingTop: spacing.lg }]}>{children}</View>
        )}
        {footer ? (
          <View style={[padding, { paddingVertical: spacing.md, gap: spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border }]}>
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flexGrow: 1 },
});
