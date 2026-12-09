import { useAuth } from '@fixzeo/api-client';
import { useTranslation } from '@fixzeo/i18n';
import { normalizeFullName, isValidName } from '@fixzeo/shared';
import { Button, Screen, TextField, useTheme } from '@fixzeo/ui';
import { useState } from 'react';
import { UserRound } from 'lucide-react-native';

import { useAppRole } from '../AppRoot';
import { StepHeader } from '../Components/StepHeader';
import { PageHeader, Panel } from '../Components/Surfaces';
import { getAuthErrorMessageKey } from '../Errors/ErrorMessageKeys';

/** Sign-up step 1: the person's name. Saved to their profile; the router then moves on. */
export function NameScreen() {
  const role = useAppRole();
  const { saveName, account } = useAuth();
  const { t } = useTranslation();
  const { colors } = useTheme();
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
      <PageHeader
        icon={<UserRound color={colors.primary} size={24} />}
        title={t('onboarding.name.title')}
        subtitle={t(role === 'customer' ? 'onboarding.name.subtitleCustomer' : 'onboarding.name.subtitlePro')}
      />
      <Panel>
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
      </Panel>
    </Screen>
  );
}
