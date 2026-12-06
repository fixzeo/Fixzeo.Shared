import type { SupabaseClient } from '@supabase/supabase-js';
import type { Trade } from '@fixzeo/shared';

import type { KeyValueStorage, Session } from '../Auth/AuthTypes';
import { runSupabaseQuery as run } from './SupabaseBookingClient';
import { BookingError, type JobOffer, type OfferItem, type ProClient, type ProJob, type ProProfile } from './BookingTypes';

interface RawItem {
  name_en: string;
  name_hi: string;
  quantity: number;
}
const toItems = (items: RawItem[]): OfferItem[] =>
  items.map((i) => ({ name: { en: i.name_en, hi: i.name_hi }, quantity: i.quantity }));

export function createSupabaseProClient(supabase: SupabaseClient): ProClient {
  async function userId() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new BookingError('unknown', 'Not signed in');
    return data.session.user.id;
  }

  return {
    async getProfile() {
      const id = await userId();
      const row = (await run(
        supabase.from('pros').select('status, level, trades, is_online').eq('id', id).maybeSingle(),
      )) as { status: ProProfile['status']; level: number; trades: Trade[]; is_online: boolean } | null;
      return row ? { status: row.status, level: row.level, trades: row.trades, isOnline: row.is_online } : null;
    },

    async apply(fullName, trades) {
      await run(supabase.from('pros').insert({ full_name: fullName, trades }));
    },

    async setOnline(online) {
      const id = await userId();
      await run(supabase.from('pros').update({ is_online: online }).eq('id', id));
    },

    async offers() {
      const raw = (await run(supabase.rpc('pro_offers'))) as {
        job_id: string;
        expires_at: string;
        trade: Trade;
        requested_now: boolean;
        slot_start: string | null;
        estimate_paise: number | null;
        area: string;
        items: RawItem[];
      }[];
      return (raw ?? []).map<JobOffer>((o) => ({
        jobId: o.job_id,
        expiresAt: o.expires_at,
        trade: o.trade,
        requestedNow: o.requested_now,
        slotStart: o.slot_start,
        estimatePaise: o.estimate_paise,
        area: o.area,
        items: toItems(o.items),
      }));
    },

    async accept(jobId) {
      await run(supabase.rpc('accept_offer', { p_job_id: jobId }));
    },

    async decline(jobId) {
      await run(supabase.rpc('decline_offer', { p_job_id: jobId }));
    },

    async jobs() {
      const raw = (await run(supabase.rpc('pro_jobs'))) as {
        job_id: string;
        status: ProJob['status'];
        trade: Trade;
        requested_now: boolean;
        slot_start: string | null;
        estimate_paise: number | null;
        description: string | null;
        customer_name: string;
        address: string;
        items: RawItem[];
      }[];
      return (raw ?? []).map<ProJob>((j) => ({
        jobId: j.job_id,
        status: j.status,
        trade: j.trade,
        requestedNow: j.requested_now,
        slotStart: j.slot_start,
        estimatePaise: j.estimate_paise,
        description: j.description,
        customerName: j.customer_name,
        address: j.address,
        items: toItems(j.items),
      }));
    },

    async advance(jobId, to, code) {
      await run(supabase.rpc('advance_job', { p_job_id: jobId, p_to: to, p_code: code ?? null }));
    },
  };
}

/**
 * Development-only pro side without a backend: the pro is active and can go online, but no
 * customer exists to send alerts. Use local Supabase to try live matching end to end.
 */
export function createDevProClient({ storage }: { storage: KeyValueStorage }): ProClient {
  async function key() {
    const raw = await storage.getItem('fixzeo.session');
    const session = raw ? (JSON.parse(raw) as Session) : null;
    if (!session) throw new BookingError('unknown', 'Not signed in');
    return `fixzeo.devPro.${session.userId}`;
  }
  async function read(): Promise<ProProfile | null> {
    const raw = await storage.getItem(await key());
    return raw ? (JSON.parse(raw) as ProProfile) : null;
  }
  return {
    getProfile: read,
    async apply(_name, trades) {
      // The dev mock approves at once so the online screens can be seen.
      await storage.setItem(await key(), JSON.stringify({ status: 'active', level: 1, trades, isOnline: false }));
    },
    async setOnline(online) {
      const profile = await read();
      if (!profile) throw new BookingError('not_found');
      await storage.setItem(await key(), JSON.stringify({ ...profile, isOnline: online }));
    },
    offers: async () => [],
    accept: () => Promise.reject(new BookingError('offer_taken')),
    decline: async () => undefined,
    jobs: async () => [],
    advance: () => Promise.reject(new BookingError('not_found')),
  };
}

export function createUnconfiguredProClient(): ProClient {
  const fail = () => Promise.reject(new BookingError('not_configured'));
  return {
    getProfile: fail,
    apply: fail,
    setOnline: fail,
    offers: fail,
    accept: fail,
    decline: fail,
    jobs: fail,
    advance: fail,
  };
}
