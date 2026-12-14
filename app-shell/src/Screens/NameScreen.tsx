import { useAuth } from '@fixzeo/api-client';
import { useTranslation } from '@fixzeo/i18n';
import { normalizeFullName, isValidName } from '@fixzeo/shared';
import { AppText, Button, Screen, TextField, useTheme } from '@fixzeo/ui';
import { UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthBadge } from '../Components/AuthBadge';
import { useAppRole } from '../AppRoot';
import { getAuthErrorMessageKey } from '../Errors/ErrorMessageKeys';

/** The one sign-up step: the person's name. Saved to their profile; the router then moves on. */
export function NameScreen() {
  const role = useAppRole();
  const { saveName, account } = useAuth();
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [name, setName] = useState(account?.fullName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
    <Screen>
      <View style={{ gap: spacing.sm, marginTop: spacing.xl, marginBottom: spacing.xl }}>
        <AuthBadge icon={UserRound} />
        <AppText variant="title" accessibilityRole="header">
          {t('onboarding.name.title')}
        </AppText>
        <AppText tone="muted">{t(role === 'customer' ? 'onboarding.name.subtitleCustomer' : 'onboarding.name.subtitlePro')}</AppText>
      </View>
      <View style={{ gap: spacing.xl }}>
      <TextField
        outlined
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
      <Button variant="warm" size="large" label={t('onboarding.name.cta')} loading={saving} onPress={submit} />
      </View>
    </Screen>
  );
}
