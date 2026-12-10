import type { DeviceLocation } from '@fixzeo/api-client';
import { useTranslation } from '@fixzeo/i18n';
import { AppText, useTheme } from '@fixzeo/ui';
import { Phone, ShieldAlert, Siren } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { getBookingErrorMessageKey } from '../Errors/ErrorMessageKeys';
import { readDeviceLocation } from '../Location/DeviceLocation';

const HOLD_MS = 3000;

/**
 * SOS for a live job. Hold for 3 seconds (a tap does nothing, so it never fires from a pocket);
 * screen readers open it directly. The sheet puts "Call 112" first, then alerting the safety team.
 */
export function SosButton({ onRaise }: { onRaise: (where: DeviceLocation | null) => Promise<string> }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const progress = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alerted, setAlerted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  function startHold() {
    setHolding(true);
    progress.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear });
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      progress.value = 0;
      setOpen(true);
    }, HOLD_MS);
  }

  function endHold() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
    cancelAnimation(progress);
    progress.value = withTiming(0, { duration: 150 });
  }

  async function alertTeam() {
    setBusy(true);
    setError(null);
    try {
      const found = await readDeviceLocation(5000);
      await onRaise(found.ok ? found.where : null);
      setAlerted(true);
    } catch (e) {
      setError(t(getBookingErrorMessageKey(e)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('safety.sos')}
        accessibilityHint={t('safety.holdHint')}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => setOpen(true)}
        onPressIn={startHold}
        onPressOut={endHold}
        style={[styles.hold, { borderRadius: radius.lg, borderColor: colors.danger, backgroundColor: colors.dangerSoft }]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.danger, opacity: 0.25 }, fill]} />
        <Siren color={colors.danger} size={20} />
        <AppText variant="bodyStrong" style={{ color: colors.danger }}>
          {holding ? t('safety.holding') : t('safety.sos')}
        </AppText>
      </Pressable>
      <AppText variant="caption" tone="muted" align="center">
        {t('safety.holdHint')}
      </AppText>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={[styles.scrim, { padding: spacing.lg }]}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md }}>
            <AppText variant="heading" accessibilityRole="header">
              {t('safety.sheetTitle')}
            </AppText>
            <SheetAction
              icon={<Phone color={colors.onPrimary} size={22} />}
              title={t('safety.call112')}
              body={t('safety.call112Body')}
              strong
              onPress={() => void Linking.openURL('tel:112')}
            />
            {alerted ? (
              <View style={{ backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: spacing.md }} accessibilityLiveRegion="polite">
                <AppText variant="bodyStrong">{t('safety.alerted')}</AppText>
              </View>
            ) : (
              <SheetAction
                icon={busy ? <ActivityIndicator color={colors.danger} /> : <ShieldAlert color={colors.danger} size={22} />}
                title={t('safety.alertTeam')}
                body={t('safety.alertTeamBody')}
                disabled={busy}
                onPress={alertTeam}
              />
            )}
            {error ? (
              <AppText variant="caption" tone="danger" align="center" accessibilityLiveRegion="polite">
                {error}
              </AppText>
            ) : null}
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={{ alignSelf: 'center', padding: spacing.sm }}>
              <AppText variant="bodyStrong" tone="muted">
                {t('safety.close')}
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SheetAction({
  icon,
  title,
  body,
  strong = false,
  disabled = false,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  strong?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={body}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        {
          gap: spacing.md,
          padding: spacing.md,
          borderRadius: radius.lg,
          backgroundColor: strong ? colors.danger : colors.dangerSoft,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={[styles.actionIcon, { backgroundColor: strong ? 'rgba(255,255,255,0.18)' : colors.background }]}>{icon}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyStrong" style={{ color: strong ? colors.onPrimary : colors.danger }}>
          {title}
        </AppText>
        <AppText variant="caption" style={{ color: strong ? colors.onPrimary : colors.text }}>
          {body}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hold: {
    minHeight: 52,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  scrim: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(14,26,46,0.55)' },
  action: { flexDirection: 'row', alignItems: 'center' },
  actionIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
