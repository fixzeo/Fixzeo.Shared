import {
  AuthProvider,
  BookingProvider,
  createDevAuthClient,
  createDevBookingClient,
  createDevProClient,
  createSecureStorage,
  createSupabaseAuthClient,
  createSupabaseBookingClient,
  createSupabaseProClient,
  createUnconfiguredAuthClient,
  createUnconfiguredBookingClient,
  createUnconfiguredProClient,
  getSupabaseClient,
  useAuth,
  type AppRole,
  type AuthClient,
  type BookingClient,
  type ProClient,
} from '@fixzeo/api-client';
import { initI18n, isLanguage, setLanguage, useTranslation } from '@fixzeo/i18n';
import { AppText, Button, ThemeProvider, useAppFonts, useTheme } from '@fixzeo/ui';
import { Redirect, SplashScreen, Stack, usePathname, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BookingDraftProvider } from './Booking/BookingDraft';

const LANGUAGE_KEY = 'fixzeo.language';
const storage = createSecureStorage();

// Text must be ready before the first frame; the saved language is applied while the splash is still up.
initI18n({ onLanguageChange: (lang) => void storage.setItem(LANGUAGE_KEY, lang) });

const RoleContext = createContext<AppRole>('customer');
export const useAppRole = () => use(RoleContext);

/** Whether the person has picked a language yet (asked once, on the very first launch). */
const LanguageChosenContext = createContext<{ chosen: boolean; markChosen: () => void }>({
  chosen: true,
  markChosen: () => undefined,
});
export const useLanguageChoice = () => use(LanguageChosenContext);

export interface BackendEnv {
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

/**
 * 1. Supabase URL and key set  -> real phone-OTP login (local or hosted Supabase).
 * 2. Not set, development build -> in-memory mock (any number, OTP 123456).
 * 3. Not set, release build     -> login refused, so a test OTP can never reach a real user.
 */
interface Clients {
  auth: AuthClient;
  booking: BookingClient;
  pro: ProClient;
}

function createClients(role: AppRole, env: BackendEnv): Clients {
  if (env.supabaseUrl && env.supabasePublishableKey) {
    const config = { url: env.supabaseUrl, publishableKey: env.supabasePublishableKey };
    const supabase = getSupabaseClient(config, storage);
    return {
      auth: createSupabaseAuthClient({ role, storage, config }),
      booking: createSupabaseBookingClient(supabase),
      pro: createSupabaseProClient(supabase),
    };
  }
  return __DEV__
    ? {
        auth: createDevAuthClient({ role, storage }),
        booking: createDevBookingClient({ storage }),
        pro: createDevProClient({ storage }),
      }
    : { auth: createUnconfiguredAuthClient(), booking: createUnconfiguredBookingClient(), pro: createUnconfiguredProClient() };
}

/**
 * The whole root layout of an app. Each app's src/app/_layout.tsx renders this with its role and
 * its EXPO_PUBLIC_* values (read there, because Expo only inlines them reliably in app code).
 */
export function AppRoot({ role, env = {} }: { role: AppRole; env?: BackendEnv }) {
  const [clients] = useState(() => createClients(role, env));
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <RoleContext value={role}>
            <AuthProvider client={clients.auth} requireHome={role === 'customer'}>
              <BookingProvider client={clients.booking} proClient={clients.pro}>
                <RootNavigator />
              </BookingProvider>
            </AuthProvider>
          </RoleContext>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { status } = useAuth();
  const { colors, isDark } = useTheme();
  const [languageLoaded, setLanguageLoaded] = useState(false);
  const [languageChosen, setLanguageChosen] = useState(false);

  useEffect(() => {
    storage
      .getItem(LANGUAGE_KEY)
      .then((saved) => {
        if (isLanguage(saved)) {
          setLanguage(saved);
          setLanguageChosen(true);
        }
      })
      .catch(() => undefined)
      .finally(() => setLanguageLoaded(true));
  }, []);
  const languageChoice = useMemo(() => ({ chosen: languageChosen, markChosen: () => setLanguageChosen(true) }), [languageChosen]);

  const fontsReady = useAppFonts();
  const ready = languageLoaded && fontsReady && status !== 'loading';
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <LanguageChosenContext value={languageChoice}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(app)" />
      </Stack>
    </LanguageChosenContext>
  );
}

type Destination = { kind: 'href'; href: Href } | { kind: 'loading' } | { kind: 'error' } | { kind: 'here' };

/**
 * Where the person belongs right now:
 *   signed out                -> /welcome
 *   signed in, account loading -> wait (spinner)
 *   sign-up not finished      -> /onboarding/name or /onboarding/address
 *   otherwise                 -> /home
 * Existing users therefore go straight from OTP to Home; new users fill in their details first.
 */
function useDestination(area: 'auth' | 'onboarding' | 'app'): Destination {
  const { status, accountStatus, onboardingStep } = useAuth();
  const { chosen: languageChosen } = useLanguageChoice();
  const pathname = usePathname();
  if (status === 'signedOut') {
    // Very first launch: pick a language before anything else.
    if (!languageChosen) return pathname === '/language' ? { kind: 'here' } : { kind: 'href', href: '/language' };
    return area === 'auth' ? { kind: 'here' } : { kind: 'href', href: '/welcome' };
  }
  if (accountStatus === 'error') return { kind: 'error' };
  if (accountStatus !== 'ready') return { kind: 'loading' };
  if (onboardingStep) {
    const href = `/onboarding/${onboardingStep}` as const;
    return area === 'onboarding' && pathname === href ? { kind: 'here' } : { kind: 'href', href };
  }
  return area === 'app' ? { kind: 'here' } : { kind: 'href', href: '/home' };
}

function Gate({ area, children }: { area: 'auth' | 'onboarding' | 'app'; children: ReactNode }) {
  const destination = useDestination(area);
  if (destination.kind === 'href') return <Redirect href={destination.href} />;
  if (destination.kind === 'loading') return <LoadingView />;
  if (destination.kind === 'error') return <AccountErrorView />;
  return children;
}

function LoadingView() {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

function AccountErrorView() {
  const { reloadAccount, signOut } = useAuth();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background, padding: spacing.xl, gap: spacing.lg }]}>
      <AppText align="center" tone="muted">
        {t('common.errors.network')}
      </AppText>
      <Button label={t('common.retry')} onPress={() => void reloadAccount()} />
      <Button variant="ghost" label={t('home.signOut')} onPress={() => void signOut()} />
    </View>
  );
}

/** Layout for the (auth) group: welcome, login, otp. */
export function AuthStack() {
  const { colors } = useTheme();
  return (
    <Gate area="auth">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="language" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="otp" />
      </Stack>
    </Gate>
  );
}

/** Layout for /onboarding: the sign-up details a new person fills in once. */
export function OnboardingStack() {
  const { colors } = useTheme();
  return (
    <Gate area="onboarding">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </Gate>
  );
}

/** The "/" route: sends people wherever they belong. */
export function EntryRedirect() {
  const destination = useDestination('auth');
  if (destination.kind === 'loading') return <LoadingView />;
  if (destination.kind === 'error') return <AccountErrorView />;
  return <Redirect href={destination.kind === 'href' ? destination.href : '/welcome'} />;
}

/** Layout for the signed-in (app) group. Customers also get the booking state shared by the booking screens. */
export function AppStack() {
  const { colors } = useTheme();
  const role = useAppRole();
  const stack = <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
  return <Gate area="app">{role === 'customer' ? <BookingDraftProvider>{stack}</BookingDraftProvider> : stack}</Gate>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
