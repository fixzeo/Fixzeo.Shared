import type { DeviceLocation } from '@fixzeo/api-client';
import { useTranslation } from '@fixzeo/i18n';
import { AppText, useTheme } from '@fixzeo/ui';
import { Phone, ShieldAlert, Siren, TriangleAlert } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { getBookingErrorMessageKey } from '../Errors/ErrorMessageKeys';
import { readDeviceLocation } from '../Location/DeviceLocation';

const HOLD_MS = 3000;

/**
 * SOS for a live job. Hold for 3 seconds (a tap does nothing, so it never fires from a pocket);
 * screen readers open it directly. The sheet puts "Call 112" first, then alerting the safety team.
 * `compact` is a small pill for a card corner: the "hold for 3 seconds" hint shows after a short tap.
 */
export function SosButton({ onRaise, compact = false }: { onRaise: (where: DeviceLocation | null) => Promise<string>; compact?: boolean }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const progress = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alerted, setAlerted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Compact only: a tap shorter than the hold shows the hint for a few seconds.
  const [hint, setHint] = useState(false);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!hint) return;
    const shown = setTimeout(() => setHint(false), 4000);
    return () => clearTimeout(shown);
  }, [hint]);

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
    if (timer.current) {
      clearTimeout(timer.current);
      if (compact) setHint(true);
    }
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
    <View style={{ gap: spacing.xs, alignItems: compact ? 'flex-end' : 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('safety.sos')}
        accessibilityHint={t('safety.holdHint')}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => setOpen(true)}
        onPressIn={startHold}
        onPressOut={endHold}
        hitSlop={compact ? 6 : undefined}
        style={
          compact
            ? [styles.pill, { borderRadius: radius.md, backgroundColor: colors.danger, gap: spacing.xs }]
            : [styles.hold, { borderRadius: radius.md, backgroundColor: colors.danger }]
        }
      >
        {/* While held, a darker band fills from the left over 3 seconds. */}
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }, fill]} />
        {compact ? <TriangleAlert color={colors.onInk} size={16} /> : <Siren color={colors.onInk} size={18} />}
        <AppText variant={compact ? 'label' : 'bodyStrong'} style={{ color: colors.onInk }}>
          {holding && !compact ? t('safety.holding') : t('safety.sos')}
        </AppText>
      </Pressable>
      {!compact || hint || holding ? (
        <AppText
          variant="caption"
          tone={compact ? 'danger' : 'muted'}
          align={compact ? 'right' : 'center'}
          accessibilityLiveRegion={compact ? 'polite' : undefined}
          style={compact ? { maxWidth: 220 } : undefined}
        >
          {holding && compact ? t('safety.holding') : t('safety.holdHint')}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={[styles.scrim, { padding: spacing.lg, backgroundColor: colors.overlay }]}>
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
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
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
    minHeight: 44,
    minWidth: 160,
    paddingHorizontal: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  pill: { minHeight: 34, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  scrim: { flex: 1, justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center' },
  actionIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
