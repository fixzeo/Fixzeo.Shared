import { useAuth } from '@fixzeo/api-client';
import { useTranslation } from '@fixzeo/i18n';
import { normalizeFullName, isValidName } from '@fixzeo/shared';
import { AppText, Button, Screen, TextField, useTheme } from '@fixzeo/ui';
import { useState } from 'react';
import { View } from 'react-native';

import { useAppRole } from '../AppRoot';
import { StepHeader } from '../Components/StepHeader';
import { getAuthErrorMessageKey } from '../Errors/ErrorMessageKeys';

/** Sign-up step 1: the person's name. Saved to their profile; the router then moves on. */
export function NameScreen() {
  const role = useAppRole();
  const { saveName, account } = useAuth();
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [name, setName] = useState(account?.fullName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const totalSteps = role === 'customer' ? 2 : 1;

  async function submit() {
    if (saving) return;
    if (!isValidName(name)) {
      setError(t('onboarding.name.invalid'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveName(normalizeFullName(name));
      // No navigation here: the onboarding layout sends the person to the next step or Home.
    } catch (e) {
      setError(t(getAuthErrorMessageKey(e)));
      setSaving(false);
    }
  }

  return (
    <Screen footer={<Button size="large" label={t('onboarding.name.cta')} loading={saving} onPress={submit} />}>
      <StepHeader current={1} total={totalSteps} />
      <View style={{ gap: spacing.sm, marginBottom: spacing.xl }}>
        <AppText variant="title" accessibilityRole="header">
          {t('onboarding.name.title')}
        </AppText>
        <AppText tone="muted">
          {t(role === 'customer' ? 'onboarding.name.subtitleCustomer' : 'onboarding.name.subtitlePro')}
        </AppText>
      </View>
      <TextField
        label={t('onboarding.name.label')}
        placeholder={t('onboarding.name.placeholder')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (error) setError(null);
        }}
        autoFocus
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={60}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={submit}
        error={error}
      />
    </Screen>
  );
}
