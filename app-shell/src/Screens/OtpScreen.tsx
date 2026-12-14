import { useAuth } from '@fixzeo/api-client';
import { useTranslation } from '@fixzeo/i18n';
import { formatIndianMobile, normalizeIndianMobile } from '@fixzeo/shared';
import { AppText, Button, OtpInput, Screen, useTheme } from '@fixzeo/ui';
import { ShieldCheck } from 'lucide-react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AuthBadge } from '../Components/AuthBadge';
import { TopBar } from '../Components/TopBar';
import { getAuthErrorMessageKey } from '../Errors/ErrorMessageKeys';

const OTP_LENGTH = 6;

export function OtpScreen() {
  const params = useLocalSearchParams<{ phone?: string; resend?: string }>();
  const phone = normalizeIndianMobile(params.phone ?? '');
  if (!phone) return <Redirect href="/login" />;
  return <OtpForm phone={phone} initialResend={Number(params.resend) || 30} />;
}

function OtpForm({ phone, initialResend }: { phone: string; initialResend: number }) {
  const router = useRouter();
  const { verifyOtp, sendOtp, isTestMode } = useAuth();
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(initialResend);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft]);

  async function verify(value = code) {
    if (loading || value.length !== OTP_LENGTH) return;
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await verifyOtp(phone, value);
      // On success the root guard switches to the signed-in stack; nothing else to do here.
    } catch (e) {
      setError(t(getAuthErrorMessageKey(e)));
      setCode('');
      setLoading(false);
    }
  }

  async function resend() {
    setError(null);
    setCode('');
    try {
      const { resendAfterSeconds } = await sendOtp(phone);
      setSecondsLeft(resendAfterSeconds);
      setNotice(t('auth.otp.resent'));
    } catch (e) {
      setError(t(getAuthErrorMessageKey(e)));
    }
  }

  return (
    <Screen>
      <TopBar back />
      <View
        style={{
          gap: spacing.sm,
          marginTop: spacing.lg,
          marginBottom: spacing.xl,
        }}
      >
        <AuthBadge icon={ShieldCheck} />
        <AppText variant="title" accessibilityRole="header">
          {t('auth.otp.title')}
        </AppText>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: spacing.sm,
            alignItems: 'center',
          }}
        >
          <AppText tone="muted">{t('auth.otp.subtitle', { phone: formatIndianMobile(phone) })}</AppText>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
            <AppText tone="primary" variant="bodyStrong">
              {t('auth.otp.changeNumber')}
            </AppText>
          </Pressable>
        </View>
      </View>

      <AppText variant="bodyStrong" style={{ marginBottom: spacing.sm }}>
        {t('auth.otp.label')}
      </AppText>
      <OtpInput
        outlined
        value={code}
        length={OTP_LENGTH}
        onChange={(v) => {
          setCode(v);
          if (error) setError(null);
        }}
        onComplete={(v) => void verify(v)}
        error={!!error}
        accessibilityLabel={t('auth.otp.label')}
      />

      <View style={{ marginTop: spacing.xl }}>
        <Button variant="warm" size="large" label={t('auth.otp.cta')} loading={loading} disabled={code.length !== OTP_LENGTH} onPress={() => verify()} />
      </View>

      <View style={{ gap: spacing.md, marginTop: spacing.lg, alignItems: 'center' }}>
        {error ? (
          <AppText tone="danger" variant="caption" align="center" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : notice ? (
          <AppText tone="success" variant="caption" align="center" accessibilityLiveRegion="polite">
            {notice}
          </AppText>
        ) : null}

        {secondsLeft > 0 ? (
          <AppText tone="faint" variant="caption">
            {t('auth.otp.resendIn', { seconds: secondsLeft })}
          </AppText>
        ) : (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={resend}>
            <AppText tone="primary" variant="bodyStrong">
              {t('auth.otp.resend')}
            </AppText>
          </Pressable>
        )}

        {isTestMode ? (
          <AppText tone="faint" variant="caption" align="center">
            {t('auth.otp.devHint')}
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}
