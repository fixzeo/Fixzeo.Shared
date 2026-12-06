import { normalizeIndianMobile } from '@fixzeo/shared';

import { AuthError, type AppRole, type AuthClient, type KeyValueStorage, type NewHome, type Session } from './AuthTypes';

export const DEV_OTP = '123456';
const SESSION_KEY = 'fixzeo.session';
const RESEND_SECONDS = 30;
const MAX_ATTEMPTS = 5;
const OTP_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface DevAuthOptions {
  role: AppRole;
  storage: KeyValueStorage;
  /** Simulated network delay in ms. */
  latencyMs?: number;
  now?: () => number;
}

/**
 * Development-only auth. Any valid Indian mobile works; the OTP is always 123456.
 * Mirrors the real rules (normalisation, expiry, attempt limit) so screens are tested properly.
 * Never ship this in a release build: the app chooses it only when __DEV__ is true.
 */
export function createDevAuthClient({ role, storage, latencyMs = 600, now = Date.now }: DevAuthOptions): AuthClient {
  const pending = new Map<string, { sentAt: number; attempts: number }>();
  const wait = () => new Promise<void>((r) => setTimeout(r, latencyMs));

  function parseSession(raw: string | null): Session | null {
    if (!raw) return null;
    try {
      const s = JSON.parse(raw) as Session;
      if (typeof s.userId !== 'string' || typeof s.expiresAt !== 'number' || s.role !== role) return null;
      return s.expiresAt > now() ? s : null;
    } catch {
      return null;
    }
  }

  // Account data is kept per user in local storage, so "existing user" can be tested across reloads.
  interface DevAccount {
    fullName: string | null;
    homes: NewHome[];
  }
  async function currentUserId() {
    const session = parseSession(await storage.getItem(SESSION_KEY));
    if (!session) throw new AuthError('unknown', 'Not signed in');
    return session.userId;
  }
  async function readAccount(userId: string): Promise<DevAccount> {
    try {
      const raw = await storage.getItem(`fixzeo.devAccount.${userId}`);
      return raw ? (JSON.parse(raw) as DevAccount) : { fullName: null, homes: [] };
    } catch {
      return { fullName: null, homes: [] };
    }
  }
  async function writeAccount(userId: string, account: DevAccount) {
    await storage.setItem(`fixzeo.devAccount.${userId}`, JSON.stringify(account));
  }

  return {
    isTestMode: true,

    async getAccount() {
      await wait();
      const account = await readAccount(await currentUserId());
      return { fullName: account.fullName, homeCount: account.homes.length };
    },

    async saveName(fullName) {
      await wait();
      const userId = await currentUserId();
      await writeAccount(userId, { ...(await readAccount(userId)), fullName });
    },

    async addHome(home) {
      await wait();
      const userId = await currentUserId();
      const account = await readAccount(userId);
      await writeAccount(userId, { ...account, homes: [...account.homes, home] });
    },

    async restore() {
      const session = parseSession(await storage.getItem(SESSION_KEY));
      if (!session) await storage.removeItem(SESSION_KEY);
      return session;
    },

    async sendOtp(input) {
      const phone = normalizeIndianMobile(input);
      if (!phone) throw new AuthError('invalid_phone');
      await wait();
      pending.set(phone, { sentAt: now(), attempts: 0 });
      return { phone, resendAfterSeconds: RESEND_SECONDS };
    },

    async verifyOtp(input, code) {
      const phone = normalizeIndianMobile(input);
      if (!phone) throw new AuthError('invalid_phone');
      await wait();
      const entry = pending.get(phone);
      if (!entry || now() - entry.sentAt > OTP_TTL_MS) throw new AuthError('otp_expired');
      if (entry.attempts >= MAX_ATTEMPTS) throw new AuthError('too_many_attempts');
      entry.attempts += 1;
      if (code !== DEV_OTP) throw new AuthError('invalid_otp');

      pending.delete(phone);
      const session: Session = {
        userId: `dev-${role}-${phone.slice(-10)}`,
        phone,
        role,
        accessToken: 'dev-token',
        expiresAt: now() + SESSION_TTL_MS,
      };
      await storage.setItem(SESSION_KEY, JSON.stringify(session));
      return session;
    },

    async signOut() {
      await storage.removeItem(SESSION_KEY);
    },
  };
}

/** Used in release builds until the real backend is wired in: every call fails clearly. */
export function createUnconfiguredAuthClient(): AuthClient {
  const fail = () => Promise.reject(new AuthError('not_configured'));
  return {
    isTestMode: false,
    getAccount: fail,
    saveName: fail,
    addHome: fail,
    restore: () => Promise.resolve(null),
    sendOtp: fail,
    verifyOtp: fail,
    signOut: () => Promise.resolve(),
  };
}

/** In-memory storage for tests. */
export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
}
