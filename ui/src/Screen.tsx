import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from './Theme';

export interface ScreenProps {
  /** Content pinned to the bottom (e.g. the main button). Stays above the keyboard. */
  footer?: ReactNode;
  /** Scroll the content. Default true. */
  scroll?: boolean;
}

/** Standard page: safe area, theme background, keyboard handling, consistent padding. */
export function Screen({ children, footer, scroll = true }: PropsWithChildren<ScreenProps>) {
  const { colors, spacing } = useTheme();
  const padding = { paddingHorizontal: spacing.xl };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={[styles.grow, padding, { paddingTop: spacing.lg, paddingBottom: spacing.xl }]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.root, padding, { paddingTop: spacing.lg }]}>{children}</View>
        )}
        {footer ? <View style={[padding, { paddingVertical: spacing.lg, gap: spacing.md }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flexGrow: 1 },
});
