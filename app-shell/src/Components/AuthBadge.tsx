import { useTheme } from '@fixzeo/ui';
import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

/** Rounded icon tile above the title on the sign-in screens. Decorative: the title says what the step is. */
export function AuthBadge({ icon: Icon }: { icon: LucideIcon }) {
  const { colors, radius } = useTheme();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: 56, height: 56, borderRadius: radius.lg, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}
    >
      <Icon color={colors.primary} size={26} />
    </View>
  );
}
