import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { createDevAuthClient, createMemoryStorage } from '../Auth/DevAuthClient';
import { createDevBookingClient } from './DevBookingClient';
import { BookingError } from './BookingTypes';
import { createNotificationApi } from './ShopApi';
import { createUnconfiguredBookingClient } from './SupabaseBookingClient';

type Reply = { data: unknown; error: { message: string; code?: string } | null };

/** A stand-in for the Supabase client that records the rpc calls and the realtime channel. */
function fakeSupabase(reply: (fn: string) => Reply) {
  const calls: { fn: string; args: unknown }[] = [];
  let onInsert: (() => void) | undefined;
  const removed: unknown[] = [];
  const channel = {
    on: (_type: string, _filter: unknown, cb: () => void) => {
      onInsert = cb;
      return channel;
    },
    subscribe: () => channel,
  };
  const supabase = {
    rpc: (fn: string, args?: unknown) => {
      calls.push({ fn, args });
      return Promise.resolve(reply(fn));
    },
    channel: vi.fn(() => channel),
    removeChannel: (c: unknown) => {
      removed.push(c);
      return Promise.resolve('ok');
    },
  } as unknown as SupabaseClient;
  return { supabase, calls, fire: () => onInsert?.(), removed };
}

const run = async <T>(q: PromiseLike<{ data: T; error: { message: string } | null }>) => {
  const r = await q;
  if (r.error) throw new BookingError('unknown', r.error.message);
  return r.data;
};

describe('createNotificationApi', () => {
  it('maps the inbox rows and passes the paging arguments', async () => {
    const f = fakeSupabase(() => ({
      data: [{ id: 'n1', kind: 'material_approval', params: { case_id: 'c1', source: 'partner' }, created_at: '2026-12-20T10:00:00Z', read: false }],
      error: null,
    }));
    const api = createNotificationApi(f.supabase, run);
    expect(await api.notifications(10, '2026-12-21T00:00:00Z')).toEqual([
      { id: 'n1', kind: 'material_approval', params: { case_id: 'c1', source: 'partner' }, createdAt: '2026-12-20T10:00:00Z', read: false },
    ]);
    expect(f.calls[0]).toEqual({ fn: 'my_notifications', args: { p_limit: 10, p_before: '2026-12-21T00:00:00Z' } });
  });

  it('asks for 30 rows from the start by default, and treats an empty answer as an empty inbox', async () => {
    const f = fakeSupabase(() => ({ data: null, error: null }));
    const api = createNotificationApi(f.supabase, run);
    expect(await api.notifications()).toEqual([]);
    expect(f.calls[0]).toEqual({ fn: 'my_notifications', args: { p_limit: 30, p_before: null } });
  });

  it('reads the unread count, and zero for the expert-only counts', async () => {
    const f = fakeSupabase(() => ({ data: { unread: '3', offers: 0, shop_orders: {}, shop_repairs: {} }, error: null }));
    const api = createNotificationApi(f.supabase, run);
    expect(await api.notificationCounts()).toEqual({ unread: 3, offers: 0, shopOrders: {}, shopRepairs: {} });
    expect(f.calls[0]!.fn).toBe('my_notification_counts');
  });

  it('marks chosen rows, or everything, as read', async () => {
    const f = fakeSupabase(() => ({ data: 2, error: null }));
    const api = createNotificationApi(f.supabase, run);
    expect(await api.markNotificationsRead(['a', 'b'])).toBe(2);
    expect(await api.markNotificationsRead()).toBe(2);
    expect(f.calls.map((c) => c.args)).toEqual([{ p_ids: ['a', 'b'] }, { p_ids: null }]);
  });

  it('surfaces a server error', async () => {
    const f = fakeSupabase(() => ({ data: null, error: { message: 'boom' } }));
    await expect(createNotificationApi(f.supabase, run).notificationCounts()).rejects.toBeInstanceOf(BookingError);
  });

  it('calls back on a new notification and stops when unsubscribed', () => {
    const f = fakeSupabase(() => ({ data: null, error: null }));
    const listener = vi.fn();
    const stop = createNotificationApi(f.supabase, run).onNotification(listener);
    f.fire();
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    expect(f.removed).toHaveLength(1);
  });
});

describe('customer clients', () => {
  it('the in-memory client has an empty inbox', async () => {
    const storage = createMemoryStorage();
    createDevAuthClient({ role: 'customer', storage, latencyMs: 0 });
    const booking = createDevBookingClient({ storage, latencyMs: 0 });
    expect(await booking.notifications()).toEqual([]);
    expect((await booking.notificationCounts()).unread).toBe(0);
    expect(await booking.markNotificationsRead()).toBe(0);
    expect(booking.onNotification(() => undefined)).toBeTypeOf('function');
  });

  it('the unconfigured client fails clearly and never throws on subscribe', async () => {
    const c = createUnconfiguredBookingClient();
    await expect(c.notifications()).rejects.toBeInstanceOf(BookingError);
    await expect(c.notificationCounts()).rejects.toBeInstanceOf(BookingError);
    await expect(c.markNotificationsRead()).rejects.toBeInstanceOf(BookingError);
    expect(() => c.onNotification(() => undefined)()).not.toThrow();
  });
});
