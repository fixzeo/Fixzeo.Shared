import type { SupabaseClient } from '@supabase/supabase-js';
import type { CaseStatus, JobType, Trade } from '@fixzeo/shared';

import type { KeyValueStorage, Session } from '../Auth/AuthTypes';
import { runSupabaseQuery as run } from './SupabaseBookingClient';
import { BookingError, type JobOffer, type OfferItem, type ProClient, type ProJob, type ProProfile, type QuoteOption } from './BookingTypes';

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
        job_type: JobType;
        case_status: CaseStatus;
        requested_now: boolean;
        slot_start: string | null;
        estimate_paise: number | null;
        description: string | null;
        customer_name: string;
        address: string;
        items: RawItem[];
        quote_total_paise: number | null;
        quote_note: string | null;
        quote: (RawItem & { service_id: string; unit_price_paise: number })[];
        visit_no: number;
        extension: { id: string; status: 'pending' | 'declined'; slot_start: string } | null;
        handover: { done: string; left: string } | null;
      }[];
      return (raw ?? []).map<ProJob>((j) => ({
        jobId: j.job_id,
        status: j.status,
        trade: j.trade,
        jobType: j.job_type,
        caseStatus: j.case_status,
        requestedNow: j.requested_now,
        slotStart: j.slot_start,
        estimatePaise: j.estimate_paise,
        description: j.description,
        customerName: j.customer_name,
        address: j.address,
        items: toItems(j.items),
        quote:
          j.quote_total_paise != null
            ? {
                totalPaise: j.quote_total_paise,
                note: j.quote_note,
                items: j.quote.map((q) => ({
                  serviceId: q.service_id,
                  name: { en: q.name_en, hi: q.name_hi },
                  quantity: q.quantity,
                  unitPricePaise: q.unit_price_paise,
                })),
              }
            : null,
        visitNo: j.visit_no ?? 1,
        extension: j.extension ? { id: j.extension.id, status: j.extension.status, slotStart: j.extension.slot_start } : null,
        handover: j.handover,
      }));
    },

    async advance(jobId, to, code) {
      await run(supabase.rpc('advance_job', { p_job_id: jobId, p_to: to, p_code: code ?? null }));
    },

    async quoteOptions(jobId) {
      const raw = (await run(supabase.rpc('pro_quote_options', { p_job_id: jobId }))) as {
        service_id: string;
        code: string;
        job_type: JobType;
        name_en: string;
        name_hi: string;
        category_en: string | null;
        category_hi: string | null;
        min_paise: number;
        max_paise: number;
      }[];
      return (raw ?? []).map<QuoteOption>((o) => ({
        serviceId: o.service_id,
        code: o.code,
        jobType: o.job_type,
        name: { en: o.name_en, hi: o.name_hi },
        category: o.category_en ? { en: o.category_en, hi: o.category_hi ?? o.category_en } : null,
        minPaise: o.min_paise,
        maxPaise: o.max_paise,
      }));
    },

    async submitQuote(jobId, items, note) {
      await run(
        supabase.rpc('submit_quote', {
          p_job_id: jobId,
          p_items: items.map((i) => ({ service_id: i.serviceId, quantity: i.quantity, unit_price_paise: i.unitPricePaise })),
          p_note: note,
        }),
      );
    },
    async raiseSos(jobId, where) {
      return run(
        supabase.rpc('raise_sos', {
          p_job_id: jobId,
          p_lat: where?.lat ?? null,
          p_lng: where?.lng ?? null,
          p_accuracy_m: where?.accuracyM == null ? null : Math.round(where.accuracyM),
        }),
      ) as Promise<string>;
    },
    async requestExtension(jobId, input) {
      return run(
        supabase.rpc('request_extension', {
          p_job_id: jobId,
          p_reason: input.reason,
          p_done: input.done,
          p_left: input.left,
          p_slot_start: input.slotStart,
        }),
      ) as Promise<string>;
    },
    async pingLocation(where) {
      await run(
        supabase.rpc('pro_ping_location', {
          p_lat: where.lat,
          p_lng: where.lng,
          p_accuracy_m: where.accuracyM == null ? null : Math.round(where.accuracyM),
        }),
      );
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
    quoteOptions: () => Promise.reject(new BookingError('not_found')),
    submitQuote: () => Promise.reject(new BookingError('not_found')),
    raiseSos: () => Promise.reject(new BookingError('sos_not_live')),
    pingLocation: async () => undefined,
    requestExtension: () => Promise.reject(new BookingError('not_found')),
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
    quoteOptions: fail,
    submitQuote: fail,
    raiseSos: fail,
    pingLocation: fail,
    requestExtension: fail,
  };
}
