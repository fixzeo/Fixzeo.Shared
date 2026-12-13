import { createClient, isAuthApiError, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeIndianMobile } from '@fixzeo/shared';
import { AppState, Platform } from 'react-native';

import { AuthError, type AppRole, type AuthClient, type KeyValueStorage, type Session } from './AuthTypes';
import { toGeography } from '../Booking/Geo';

export interface SupabaseConfig {
  url: string;
  /** Publishable (anon) key. Safe in apps; Row Level Security protects the data. */
  publishableKey: string;
}

let shared: SupabaseClient | undefined;

/** One Supabase client per app. Data screens will use this too. */
export function getSupabaseClient(config: SupabaseConfig, storage: KeyValueStorage): SupabaseClient {
  if (!shared) {
    shared = createClient(config.url, config.publishableKey, {
      auth: {
        storage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
    // Refresh tokens only while the app is open (Supabase's guidance for React Native).
    if (Platform.OS !== 'web') {
      const client = shared;
      AppState.addEventListener('change', (state) => {
        if (state === 'active') void client.auth.startAutoRefresh();
        else void client.auth.stopAutoRefresh();
      });
    }
  }
  return shared;
}

/** A local Supabase (supabase start) uses fixed test OTPs from api/supabase/config.jsonc in the Fixzeo.API repo. */
function isLocal(url: string) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.)/.test(url);
}

function toAuthError(error: unknown): AuthError {
  if (isAuthRetryableFetchError(error)) return new AuthError('network', error.message);
  if (isAuthApiError(error)) {
    switch (error.code) {
      // Supabase uses one code for both a wrong and an expired OTP.
      case 'otp_expired':
        return new AuthError('invalid_otp', error.message);
      case 'over_sms_send_rate_limit':
      case 'over_request_rate_limit':
        return new AuthError('too_many_attempts', error.message);
      case 'validation_failed':
        return new AuthError('invalid_phone', error.message);
      case 'phone_provider_disabled':
        return new AuthError('not_configured', error.message);
      // Twilio refused or could not deliver the SMS (bad number, carrier block, Verify limits).
      case 'sms_send_failed':
        return new AuthError('sms_failed', error.message);
    }
  }
  if (error instanceof TypeError) return new AuthError('network', error.message);
  return new AuthError('unknown', error instanceof Error ? error.message : String(error));
}

const RESEND_SECONDS = 30;

export function createSupabaseAuthClient(options: {
  role: AppRole;
  config: SupabaseConfig;
  storage: KeyValueStorage;
}): AuthClient {
  const { role, config, storage } = options;
  const supabase = getSupabaseClient(config, storage);

  function toSession(s: { access_token: string; expires_at?: number; user: { id: string; phone?: string } }): Session {
    return {
      userId: s.user.id,
      phone: normalizeIndianMobile(s.user.phone ?? '') ?? '',
      role,
      accessToken: s.access_token,
      expiresAt: (s.expires_at ?? 0) * 1000,
    };
  }

  async function userId() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new AuthError('unknown', 'Not signed in');
    return data.session.user.id;
  }

  /** Row Level Security limits every query below to the signed-in person's own rows. */
  function dataError(error: { message: string; code?: string }): AuthError {
    return new AuthError(error.code === 'PGRST301' ? 'unknown' : 'network', error.message);
  }

  return {
    isTestMode: isLocal(config.url),

    async getAccount() {
      const id = await userId();
      const [profile, homes] = await Promise.all([
        supabase.from('profiles').select('full_name').eq('id', id).maybeSingle(),
        supabase.from('homes').select('id', { count: 'exact', head: true }).eq('owner_id', id),
      ]);
      if (profile.error) throw dataError(profile.error);
      if (homes.error) throw dataError(homes.error);
      return { fullName: (profile.data?.full_name as string | null | undefined) ?? null, homeCount: homes.count ?? 0 };
    },

    async saveName(fullName) {
      const id = await userId();
      const { error } = await supabase.from('profiles').update({ full_name: fullName }).eq('id', id);
      if (error) throw dataError(error);
    },

    async addHome(home) {
      const { error } = await supabase.from('homes').insert({
        label: home.label,
        address_line: home.addressLine,
        landmark: home.landmark || null,
        pincode: home.pincode,
        location: home.location ? toGeography(home.location) : null,
      });
      if (error) throw dataError(error);
    },

    async restore() {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) return null;
      return toSession(data.session);
    },

    async sendOtp(input) {
      const phone = normalizeIndianMobile(input);
      if (!phone) throw new AuthError('invalid_phone');
      const { error } = await supabase.auth.signInWithOtp({ phone, options: { channel: 'sms' } });
      if (error) throw toAuthError(error);
      return { phone, resendAfterSeconds: RESEND_SECONDS };
    },

    async verifyOtp(input, code) {
      const phone = normalizeIndianMobile(input);
      if (!phone) throw new AuthError('invalid_phone');
      if (!/^\d{6}$/.test(code)) throw new AuthError('invalid_otp');
      const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: 'sms' });
      if (error) throw toAuthError(error);
      if (!data.session) throw new AuthError('unknown', 'No session returned');
      return toSession(data.session);
    },

    async signOut() {
      // Local sign-out always succeeds even when offline; the server session expires on its own.
      await supabase.auth.signOut({ scope: 'local' });
    },
  };
}
