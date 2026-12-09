import { useTranslation } from '@fixzeo/i18n';
import { useTheme } from '@fixzeo/ui';
import { useCanGoBack, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

/** Back arrow on the left, optional content on the right. */
export function TopBar({ back = false, right, color }: { back?: boolean; right?: React.ReactNode; color?: string }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { colors, touchTarget } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      {back && canGoBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          hitSlop={8}
          style={[styles.back, { width: touchTarget.default, height: touchTarget.default }]}
        >
          <ArrowLeft color={color ?? colors.text} size={24} />
        </Pressable>
      ) : (
        <View />
      )}
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  back: { alignItems: 'flex-start', justifyContent: 'center' },
});
