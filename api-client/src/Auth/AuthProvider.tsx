import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { Account, AuthClient, NewHome, Session } from './AuthTypes';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';
export type AccountStatus = 'idle' | 'loading' | 'ready' | 'error';
/** Sign-up step still missing for a signed-in person, or null when sign-up is complete. */
export type OnboardingStep = 'name' | 'address' | null;

interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  isTestMode: boolean;
  account: Account | null;
  accountStatus: AccountStatus;
  onboardingStep: OnboardingStep;
  reloadAccount: () => Promise<void>;
  sendOtp: AuthClient['sendOtp'];
  verifyOtp: (phone: string, code: string) => Promise<void>;
  saveName: (fullName: string) => Promise<void>;
  addHome: (home: NewHome) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  client: AuthClient;
  /** Customers must save an address during sign-up; pros do not. */
  requireHome: boolean;
  children: ReactNode;
}

export function AuthProvider({ client, requireHome, children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('idle');

  const reloadAccount = useCallback(async () => {
    setAccountStatus('loading');
    try {
      setAccount(await client.getAccount());
      setAccountStatus('ready');
    } catch {
      setAccountStatus('error');
    }
  }, [client]);

  useEffect(() => {
    let active = true;
    client
      .restore()
      .catch(() => null)
      .then((s) => {
        if (!active) return;
        setSession(s);
        setStatus(s ? 'signedIn' : 'signedOut');
        if (s) void reloadAccount();
      });
    return () => {
      active = false;
    };
  }, [client, reloadAccount]);

  const verifyOtp = useCallback(
    async (phone: string, code: string) => {
      const s = await client.verifyOtp(phone, code);
      // Load the account before switching screens, so a returning user never sees the sign-up form.
      setAccountStatus('loading');
      setSession(s);
      setStatus('signedIn');
      await reloadAccount();
    },
    [client, reloadAccount],
  );

  const saveName = useCallback(
    async (fullName: string) => {
      await client.saveName(fullName);
      setAccount((a) => ({ homeCount: a?.homeCount ?? 0, fullName }));
    },
    [client],
  );

  const addHome = useCallback(
    async (home: NewHome) => {
      await client.addHome(home);
      setAccount((a) => ({ fullName: a?.fullName ?? null, homeCount: (a?.homeCount ?? 0) + 1 }));
    },
    [client],
  );

  const signOut = useCallback(async () => {
    await client.signOut();
    setSession(null);
    setAccount(null);
    setAccountStatus('idle');
    setStatus('signedOut');
  }, [client]);

  const onboardingStep: OnboardingStep =
    status !== 'signedIn' || !account
      ? null
      : !account.fullName
        ? 'name'
        : requireHome && account.homeCount === 0
          ? 'address'
          : null;

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      isTestMode: client.isTestMode,
      account,
      accountStatus,
      onboardingStep,
      reloadAccount,
      sendOtp: (phone) => client.sendOtp(phone),
      verifyOtp,
      saveName,
      addHome,
      signOut,
    }),
    [status, session, client, account, accountStatus, onboardingStep, reloadAccount, verifyOtp, saveName, addHome, signOut],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
