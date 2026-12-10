import type { GeoPoint } from '../Booking/Geo';

export type AppRole = 'customer' | 'pro';

export interface Session {
  userId: string;
  /** E.164, e.g. +919876543210 */
  phone: string;
  role: AppRole;
  accessToken: string;
  /** Unix ms */
  expiresAt: number;
}

export type AuthErrorCode =
  | 'invalid_phone'
  | 'invalid_otp'
  | 'otp_expired'
  | 'too_many_attempts'
  /** The SMS provider (Twilio) could not send the code, e.g. blocked or unreachable number. */
  | 'sms_failed'
  | 'network'
  | 'not_configured'
  | 'unknown';

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  constructor(code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AuthError';
    this.code = code;
  }
}

export function isAuthError(value: unknown): value is AuthError {
  return value instanceof AuthError;
}

/** What we know about the signed-in person, to decide if sign-up is finished. */
export interface Account {
  fullName: string | null;
  homeCount: number;
}

export interface NewHome {
  label: string;
  addressLine: string;
  landmark?: string;
  pincode: string;
  /** Map pin, when the person let the app read their location for this address. */
  location?: GeoPoint;
}

/** What every auth backend (dev mock, or Supabase with Twilio Verify SMS) must provide. */
export interface AuthClient {
  /** Name and number of saved homes of the signed-in person. */
  getAccount(): Promise<Account>;
  saveName(fullName: string): Promise<void>;
  addHome(home: NewHome): Promise<void>;
  /** Load a saved session at app start. Returns null if none or expired. */
  restore(): Promise<Session | null>;
  /** Send an OTP. `phone` may be in any format; it is normalised. Returns the E.164 number used. */
  sendOtp(phone: string): Promise<{ phone: string; resendAfterSeconds: number }>;
  verifyOtp(phone: string, code: string): Promise<Session>;
  signOut(): Promise<void>;
  /** True when talking to the dev mock or a local Supabase with fixed test OTPs. Screens show a hint. */
  readonly isTestMode: boolean;
}

/** Minimal key-value store so the client can be tested without native modules. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}
