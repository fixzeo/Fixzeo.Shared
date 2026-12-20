import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { createDevAuthClient, createMemoryStorage } from '../Auth/DevAuthClient';
import { BookingError } from './BookingTypes';
import { createDevBookingClient } from './DevBookingClient';
import { mapPendingApprovals } from './ShopApi';
import { createSupabaseBookingClient, createUnconfiguredBookingClient } from './SupabaseBookingClient';

const CASE = '30000000-0000-0000-0000-0000000000b1';

function fakeSupabase(reply: { data: unknown; error: { message: string; code?: string } | null }) {
  const calls: { fn: string; args: unknown }[] = [];
  const supabase = {
    rpc: (fn: string, args?: unknown) => {
      calls.push({ fn, args });
      return Promise.resolve(reply);
    },
  } as unknown as SupabaseClient;
  return { supabase, calls };
}

describe('mapPendingApprovals', () => {
  it('maps the entries', () => {
    expect(mapPendingApprovals([{ case_id: CASE, count: 2, has_local: true }, { case_id: 'c2', count: '1', has_local: false }])).toEqual([
      { caseId: CASE, count: 2, hasLocal: true },
      { caseId: 'c2', count: 1, hasLocal: false },
    ]);
  });

  it('treats an empty or unexpected answer as no pending approvals', () => {
    expect(mapPendingApprovals([])).toEqual([]);
    expect(mapPendingApprovals(null)).toEqual([]);
    expect(mapPendingApprovals(undefined)).toEqual([]);
    expect(mapPendingApprovals({ case_id: CASE })).toEqual([]);
  });

  it('drops an entry without a booking or a positive count, and reads a missing flag as not local', () => {
    expect(
      mapPendingApprovals([null, {}, { case_id: '', count: 1 }, { case_id: 'a', count: 0 }, { case_id: 'b', count: 'x' }, { case_id: 'c', count: 3 }]),
    ).toEqual([{ caseId: 'c', count: 3, hasLocal: false }]);
  });
});

describe('customer clients: pendingApprovals', () => {
  it('calls my_pending_approvals with no arguments and maps the answer', async () => {
    const f = fakeSupabase({ data: [{ case_id: CASE, count: 1, has_local: false }], error: null });
    const client = createSupabaseBookingClient(f.supabase);
    expect(await client.pendingApprovals()).toEqual([{ caseId: CASE, count: 1, hasLocal: false }]);
    expect(f.calls).toEqual([{ fn: 'my_pending_approvals', args: undefined }]);
  });

  it('returns an empty list when nothing is pending', async () => {
    const client = createSupabaseBookingClient(fakeSupabase({ data: [], error: null }).supabase);
    expect(await client.pendingApprovals()).toEqual([]);
  });

  it('turns a server error into a BookingError', async () => {
    const client = createSupabaseBookingClient(fakeSupabase({ data: null, error: { message: 'boom' } }).supabase);
    await expect(client.pendingApprovals()).rejects.toBeInstanceOf(BookingError);
  });

  it('turns a network failure into a BookingError', async () => {
    const supabase = { rpc: () => Promise.reject(new Error('Network request failed')) } as unknown as SupabaseClient;
    await expect(createSupabaseBookingClient(supabase).pendingApprovals()).rejects.toMatchObject({ code: 'network' });
  });

  it('the in-memory client has none', async () => {
    const storage = createMemoryStorage();
    createDevAuthClient({ role: 'customer', storage, latencyMs: 0 });
    expect(await createDevBookingClient({ storage, latencyMs: 0 }).pendingApprovals()).toEqual([]);
  });

  it('the unconfigured client fails clearly', async () => {
    await expect(createUnconfiguredBookingClient().pendingApprovals()).rejects.toBeInstanceOf(BookingError);
  });
});
