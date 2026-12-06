import { describe, expect, it } from 'vitest';

import { createDevAuthClient, createMemoryStorage, createUnconfiguredAuthClient, DEV_OTP } from './DevAuthClient';
import { AuthError } from './AuthTypes';

function setup(start = 1_000_000) {
  let t = start;
  const storage = createMemoryStorage();
  const client = createDevAuthClient({ role: 'customer', storage, latencyMs: 0, now: () => t });
  return { client, storage, advance: (ms: number) => (t += ms) };
}

const code = (p: Promise<unknown>) => p.then(() => 'ok', (e: AuthError) => e.code);

describe('dev auth client', () => {
  it('normalises the phone and signs in with the dev OTP', async () => {
    const { client } = setup();
    const { phone } = await client.sendOtp('098765 43210');
    expect(phone).toBe('+919876543210');
    const session = await client.verifyOtp(phone, DEV_OTP);
    expect(session.role).toBe('customer');
    expect(await client.restore()).toEqual(session);
  });

  it('rejects invalid phones and wrong codes', async () => {
    const { client } = setup();
    expect(await code(client.sendOtp('12345'))).toBe('invalid_phone');
    await client.sendOtp('9876543210');
    expect(await code(client.verifyOtp('9876543210', '000000'))).toBe('invalid_otp');
  });

  it('locks after too many attempts and expires old OTPs', async () => {
    const { client, advance } = setup();
    await client.sendOtp('9876543210');
    for (let i = 0; i < 5; i++) await code(client.verifyOtp('9876543210', '000000'));
    expect(await code(client.verifyOtp('9876543210', DEV_OTP))).toBe('too_many_attempts');

    await client.sendOtp('9876543210');
    advance(6 * 60 * 1000);
    expect(await code(client.verifyOtp('9876543210', DEV_OTP))).toBe('otp_expired');
  });

  it('drops expired or wrong-role sessions on restore, and signs out', async () => {
    const { client, storage, advance } = setup();
    await client.sendOtp('9876543210');
    await client.verifyOtp('9876543210', DEV_OTP);
    await client.signOut();
    expect(await client.restore()).toBeNull();

    await client.sendOtp('9876543210');
    await client.verifyOtp('9876543210', DEV_OTP);
    advance(31 * 24 * 60 * 60 * 1000);
    expect(await client.restore()).toBeNull();

    await storage.setItem('fixzeo.session', JSON.stringify({ userId: 'x', role: 'pro', expiresAt: 9e15 }));
    expect(await client.restore()).toBeNull();
  });

  it('unconfigured client fails clearly', async () => {
    const client = createUnconfiguredAuthClient();
    expect(await code(client.sendOtp('9876543210'))).toBe('not_configured');
    expect(await client.restore()).toBeNull();
  });
});
