import { useAuth } from '@fixzeo/api-client';
import { useTranslation } from '@fixzeo/i18n';
import { isValidIndianMobile } from '@fixzeo/shared';
import { AppText, Button, Screen, TextField, useTheme } from '@fixzeo/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Smartphone } from 'lucide-react-native';

import { PageHeader, Panel } from '../Components/Surfaces';
import { TopBar } from '../Components/TopBar';
import { getAuthErrorMessageKey } from '../Errors/ErrorMessageKeys';

/** Keep only the 10-digit local part, so pasted "+91 98765 43210" or "098765..." also works. */
function toLocalDigits(text: string) {
  const digits = text.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function PhoneScreen() {
  const router = useRouter();
  // Sign up and log in share this screen; only the title differs. After the OTP the app
  // checks the account and sends new people to sign-up and returning people to Home.
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { sendOtp } = useAuth();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (loading) return;
    if (!isValidIndianMobile(digits)) {
      setError(t('auth.phone.invalid'));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { phone, resendAfterSeconds } = await sendOtp(digits);
      router.push({ pathname: '/otp', params: { phone, resend: String(resendAfterSeconds) } });
    } catch (e) {
      setError(t(getAuthErrorMessageKey(e)));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      footer={
        <Button
          size="large"
          label={t('auth.phone.cta')}
          loading={loading}
          disabled={digits.length !== 10}
          onPress={submit}
        />
      }
    >
      <TopBar back />
      <PageHeader
        icon={<Smartphone color={colors.primary} size={24} />}
        title={t(mode === 'signup' ? 'auth.phone.titleSignup' : mode === 'login' ? 'auth.phone.titleLogin' : 'auth.phone.title')}
        subtitle={t('auth.phone.subtitle')}
      />
      <Panel style={{ gap: spacing.md }}>
      <TextField
        label={t('auth.phone.label')}
        prefix="+91"
        placeholder={t('auth.phone.placeholder')}
        value={digits}
        onChangeText={(text) => {
          setDigits(toLocalDigits(text));
          if (error) setError(null);
        }}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={submit}
        error={error}
      />
      </Panel>
    </Screen>
  );
}
