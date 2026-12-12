import type { SupabaseClient } from '@supabase/supabase-js';
import type { CaseStatus, JobType, Trade } from '@fixzeo/shared';

import type { KeyValueStorage, Session } from '../Auth/AuthTypes';
import { runSupabaseQuery as run } from './SupabaseBookingClient';
import {
  BookingError,
  type JobOffer,
  type OfferItem,
  type ProClient,
  type ProJob,
  type ProProfile,
  type QuoteOption,
  type VerificationCheck,
  type VerificationCheckType,
} from './BookingTypes';

interface RawItem {
  name_en: string;
  name_hi: string;
  quantity: number;
}
const toItems = (items: RawItem[]): OfferItem[] =>
  items.map((i) => ({ name: { en: i.name_en, hi: i.name_hi }, quantity: i.quantity }));

/** The checks a pro must pass, in the order the app shows them. */
export const VERIFICATION_CHECKS: VerificationCheckType[] = ['identity', 'selfie', 'background', 'skill'];

const notStarted = (check: VerificationCheckType): VerificationCheck => ({ check, status: 'not_started', note: null, idDocument: null, idLast4: null });

const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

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
    async verification() {
      const id = await userId();
      const rows = (await run(
        supabase.from('pro_verifications').select('check_type, status, note, id_document, id_last4').eq('pro_id', id),
      )) as { check_type: VerificationCheckType; status: VerificationCheck['status']; note: string | null; id_document: VerificationCheck['idDocument']; id_last4: string | null }[];
      return VERIFICATION_CHECKS.map((check) => {
        const r = rows?.find((x) => x.check_type === check);
        return r ? { check, status: r.status, note: r.note, idDocument: r.id_document, idLast4: r.id_last4 } : notStarted(check);
      });
    },
    async submitIdentity(document, last4, consent) {
      await run(supabase.rpc('submit_identity', { p_document: document, p_last4: last4, p_consent: consent }));
    },
    async submitSelfie(photo) {
      const id = await userId();
      const type = photo.mimeType && PHOTO_TYPES[photo.mimeType] ? photo.mimeType : 'image/jpeg';
      const path = `${id}/selfie-${Date.now()}.${PHOTO_TYPES[type]}`;
      let body: ArrayBuffer;
      try {
        body = await (await fetch(photo.uri)).arrayBuffer();
      } catch {
        throw new BookingError('unknown', 'Could not read the photo');
      }
      const { error } = await supabase.storage.from('pro-photos').upload(path, body, { contentType: type, upsert: false });
      if (error) throw new BookingError('unknown', error.message);
      await run(supabase.rpc('submit_selfie', { p_path: path }));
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
 *
 * Verification works like the real flow: after applying, the pro sends ID details and a selfie.
 * No staff exist in demo mode, so once both are sent the demo passes all four checks and makes
 * the pro active (reload to go online).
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
  async function readChecks(): Promise<VerificationCheck[]> {
    const raw = await storage.getItem(`${await key()}.checks`);
    if (raw) return JSON.parse(raw) as VerificationCheck[];
    // Pros saved before verification existed were already active: treat them as verified.
    const profile = await read();
    const status = profile?.status === 'active' ? ('passed' as const) : ('not_started' as const);
    return VERIFICATION_CHECKS.map((check) => ({ ...notStarted(check), status }));
  }
  async function saveCheck(next: VerificationCheck) {
    let checks = (await readChecks()).map((c) => (c.check === next.check ? next : c));
    const sent = (type: VerificationCheckType) => checks.find((c) => c.check === type)?.status === 'submitted';
    if (sent('identity') && sent('selfie')) {
      checks = checks.map((c) => ({ ...c, status: 'passed' as const }));
      const profile = await read();
      if (profile) await storage.setItem(await key(), JSON.stringify({ ...profile, status: 'active' }));
    }
    await storage.setItem(`${await key()}.checks`, JSON.stringify(checks));
  }
  return {
    getProfile: read,
    async apply(_name, trades) {
      await storage.setItem(await key(), JSON.stringify({ status: 'applied', level: 1, trades, isOnline: false }));
      await storage.removeItem(`${await key()}.checks`);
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
    verification: readChecks,
    async submitIdentity(document, last4, consent) {
      if (!consent) throw new BookingError('consent_required');
      if (!/^[0-9A-Z]{4}$/.test(last4)) throw new BookingError('invalid_last4');
      await saveCheck({ check: 'identity', status: 'submitted', note: null, idDocument: document, idLast4: last4 });
    },
    async submitSelfie() {
      await saveCheck({ ...notStarted('selfie'), status: 'submitted' });
    },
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
    verification: fail,
    submitIdentity: fail,
    submitSelfie: fail,
  };
}
