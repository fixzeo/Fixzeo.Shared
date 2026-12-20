import type { SupabaseClient } from '@supabase/supabase-js';
import { isBookableSlot, splitLabour, type CaseStatus, type JobType, type Trade } from '@fixzeo/shared';

import type { KeyValueStorage, Session } from '../Auth/AuthTypes';
import { DEV_APPLIANCE_TYPES, getDevCatalog } from './DevCatalog';
import { runSupabaseQuery as run, toBookingAppliances } from './SupabaseBookingClient';
import { createShopApi } from './ShopApi';
import { createWorkshopApi } from './WorkshopApi';
import {
  BookingError,
  type CrewMember,
  type CrewRequestForMe,
  type CrewRequestKind,
  type TeamMate,
  type JobOffer,
  type MyCrew,
  type OfferItem,
  type ProClient,
  type ProJob,
  type PartOption,
  type JobBill,
  type PaymentReceipt,
  type ShopSuggestion,
  type ApplianceSetup,
  type ShopLink,
  type LinkableShop,
  type BringingLine,
  type CasePhotoKind,
  type PhotoFile,
  type ProEarnings,
  type ProProfile,
  type QuoteOption,
  type QuotePartLine,
  type ExtensionReason,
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
  const workshopApi = createWorkshopApi(supabase, run);
  const shopApi = createShopApi(supabase, run);
  async function userId() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new BookingError('unknown', 'Not signed in');
    return data.session.user.id;
  }

  async function upload(path: string, photo: PhotoFile) {
    const type = photo.mimeType && PHOTO_TYPES[photo.mimeType] ? photo.mimeType : 'image/jpeg';
    const fullPath = `${path}.${PHOTO_TYPES[type]}`;
    let body: ArrayBuffer;
    try {
      body = await (await fetch(photo.uri)).arrayBuffer();
    } catch {
      throw new BookingError('unknown', 'Could not read the photo');
    }
    const { error } = await supabase.storage.from('pro-photos').upload(fullPath, body, { contentType: type, upsert: false });
    if (error) throw new BookingError('unknown', error.message);
    return fullPath;
  }

  // Short-lived links to private photos (team members' faces), reused for 50 minutes.
  const photoLinks = new Map<string, { url: string; until: number }>();
  async function photoUrl(path: string | null, bucket = 'pro-photos'): Promise<string | null> {
    if (!path) return null;
    const key = `${bucket}/${path}`;
    const cached = photoLinks.get(key);
    if (cached && cached.until > Date.now()) return cached.url;
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
    if (error || !data) return null;
    photoLinks.set(key, { url: data.signedUrl, until: Date.now() + 50 * 60 * 1000 });
    return data.signedUrl;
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
        priority_paise: number | null;
        area: string;
        items: RawItem[];
        appliances: { name_en: string; name_hi: string }[] | null;
      }[];
      return (raw ?? []).map<JobOffer>((o) => ({
        jobId: o.job_id,
        expiresAt: o.expires_at,
        trade: o.trade,
        requestedNow: o.requested_now,
        slotStart: o.slot_start,
        estimatePaise: o.estimate_paise,
        priorityPaise: o.priority_paise ?? 0,
        area: o.area,
        items: toItems(o.items),
        appliances: (o.appliances ?? []).map((a) => ({ en: a.name_en, hi: a.name_hi })),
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
        case_id: string;
        status: ProJob['status'];
        trade: Trade;
        job_type: JobType;
        case_status: CaseStatus;
        requested_now: boolean;
        slot_start: string | null;
        estimate_paise: number | null;
        priority_paise: number | null;
        description: string | null;
        customer_name: string;
        address: string;
        items: RawItem[];
        quote_total_paise: number | null;
        quote_note: string | null;
        quote: (RawItem & { service_id: string; unit_price_paise: number })[];
        quote_parts: (RawItem & { part_id: string; unit_price_paise: number })[] | null;
        advice_only: boolean;
        photos: { path: string; kind: CasePhotoKind }[] | null;
        bringing: { part_id: string; name_en: string; name_hi: string; quantity: number; price_paise: number | null }[] | null;
        appliances: { type: string; name_en: string; name_hi: string; brand: string | null; age_years: number | null; problem: string }[] | null;
        visit_no: number;
        extension: { id: string; status: 'pending' | 'declined'; slot_start: string } | null;
        handover: { done: string; left: string } | null;
        role: ProJob['role'];
        lead_name: string;
        can_ask: boolean;
        can_give: boolean;
        sent_by: { crew_name: string; giver_name: string } | null;
        partners: { pro_id: string; name: string; photo_path: string | null }[] | null;
        requests: { id: string; kind: CrewRequestKind; status: 'pending' | 'declined'; pro_id: string; name: string }[] | null;
      }[];
      return Promise.all((raw ?? []).map<Promise<ProJob>>(async (j) => ({
        jobId: j.job_id,
        caseId: j.case_id,
        status: j.status,
        trade: j.trade,
        jobType: j.job_type,
        caseStatus: j.case_status,
        requestedNow: j.requested_now,
        slotStart: j.slot_start,
        estimatePaise: j.estimate_paise,
        priorityPaise: j.priority_paise ?? 0,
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
                parts: (j.quote_parts ?? []).map<QuotePartLine>((p) => ({
                  partId: p.part_id,
                  name: { en: p.name_en, hi: p.name_hi },
                  quantity: p.quantity,
                  unitPricePaise: p.unit_price_paise,
                })),
                partsTotalPaise: (j.quote_parts ?? []).reduce((sum, p) => sum + p.unit_price_paise * p.quantity, 0),
              }
            : null,
        adviceOnly: !!j.advice_only,
        appliances: toBookingAppliances(
          (j.appliances ?? []).map((a) => ({
            appliance_type: a.type,
            brand: a.brand,
            age_years: a.age_years,
            problem: a.problem,
            type: { name_en: a.name_en, name_hi: a.name_hi, sort_order: 0 },
          })),
        ),
        photos: (
          await Promise.all((j.photos ?? []).map(async (p) => ({ url: await photoUrl(p.path, 'case-photos'), kind: p.kind })))
        ).flatMap((p) => (p.url ? [{ url: p.url, kind: p.kind }] : [])),
        bringing: (j.bringing ?? []).map<BringingLine>((b) => ({
          partId: b.part_id,
          name: { en: b.name_en, hi: b.name_hi },
          quantity: b.quantity,
          pricePaise: b.price_paise,
        })),
        visitNo: j.visit_no ?? 1,
        extension: j.extension ? { id: j.extension.id, status: j.extension.status, slotStart: j.extension.slot_start } : null,
        handover: j.handover,
        role: j.role ?? 'lead',
        leadName: j.lead_name,
        canAsk: !!j.can_ask,
        canGive: !!j.can_give,
        sentBy: j.sent_by ? { crewName: j.sent_by.crew_name, giverName: j.sent_by.giver_name } : null,
        partners: await Promise.all(
          (j.partners ?? []).map(async (p) => ({ proId: p.pro_id, name: p.name, photoUrl: await photoUrl(p.photo_path) })),
        ),
        requests: (j.requests ?? []).map((r) => ({ id: r.id, kind: r.kind, status: r.status, proId: r.pro_id, name: r.name })),
      })));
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

    async quoteParts(jobId) {
      const raw = (await run(supabase.rpc('pro_quote_parts', { p_job_id: jobId }))) as {
        part_id: string;
        code: string;
        name_en: string;
        name_hi: string;
        price_paise: number;
        guarantee_days: number;
      }[];
      return (raw ?? []).map<PartOption>((p) => ({
        partId: p.part_id,
        code: p.code,
        name: { en: p.name_en, hi: p.name_hi },
        pricePaise: p.price_paise,
        guaranteeDays: p.guarantee_days,
      }));
    },

    async submitQuote(jobId, items, note, parts = []) {
      await run(
        supabase.rpc('submit_quote', {
          p_job_id: jobId,
          p_items: items.map((i) => ({ service_id: i.serviceId, quantity: i.quantity, unit_price_paise: i.unitPricePaise })),
          p_note: note,
          p_parts: parts.map((p) => ({ part_id: p.partId, quantity: p.quantity })),
        }),
      );
    },
    async submitAdvice(jobId, note) {
      await run(supabase.rpc('submit_advice', { p_job_id: jobId, p_note: note }));
    },
    async setBringing(jobId, parts) {
      await run(supabase.rpc('set_bringing', { p_job_id: jobId, p_parts: parts.map((p) => ({ part_id: p.partId, quantity: p.quantity })) }));
    },
    async applianceSetup() {
      const raw = (await run(supabase.rpc('pro_appliance_setup'))) as {
        types: string[];
        links: { id: string; shop_id: string; shop_name: string; shop_address: string; status: ShopLink['status']; owner_status: ShopLink['ownerStatus']; appliances: string[]; note: string | null }[];
        shops: { id: string; name: string; address: string; hours: string | null; phone: string; appliances: string[] }[];
      };
      const catalogue = (await run(supabase.from('appliance_types').select('code, name_en, name_hi').eq('is_active', true).order('sort_order'))) as unknown as {
        code: string;
        name_en: string;
        name_hi: string;
      }[];
      return {
        catalogue: catalogue.map((c) => ({ code: c.code, name: { en: c.name_en, hi: c.name_hi } })),
        types: raw.types ?? [],
        links: (raw.links ?? []).map<ShopLink>((l) => ({
          id: l.id,
          shopId: l.shop_id,
          shopName: l.shop_name,
          shopAddress: l.shop_address,
          status: l.status,
          ownerStatus: l.owner_status,
          appliances: l.appliances,
          note: l.note,
        })),
        shops: (raw.shops ?? []).map<LinkableShop>((s) => ({ id: s.id, name: s.name, address: s.address, hours: s.hours, phone: s.phone, appliances: s.appliances })),
      };
    },
    async setAppliances(types) {
      await run(supabase.rpc('pro_set_appliances', { p_types: types }));
    },
    async requestShopLink(shopId, types) {
      await run(supabase.rpc('pro_request_link', { p_shop_id: shopId, p_appliances: types }));
    },
    async cancelShopLink(linkId) {
      await run(supabase.rpc('pro_cancel_link', { p_link_id: linkId }));
    },
    ...shopApi,
    workshopShops: (jobId) => workshopApi.shops(jobId),
    proposeWorkshop: (jobId, shopId, valuePaise) => workshopApi.propose(jobId, shopId, valuePaise),
    workshop: (caseId) => workshopApi.read(caseId),
    workshopPickup: (order, code, photos, note) => workshopApi.pickup(order, code, photos, note),
    workshopStage: (order, to, photos, note) => workshopApi.stage(order, to, photos, note),
    workshopDeliver: (order, code, photos, note) => workshopApi.deliver(order, code, photos, note),
    async nearbyShops(jobId) {
      const raw = (await run(supabase.rpc('pro_nearby_shops', { p_job_id: jobId }))) as {
        id: string;
        name: string;
        address: string;
        phone: string;
        hours: string | null;
        abilities: ('parts' | 'workshop')[];
        distance_m: number;
        detour_m: number;
      }[];
      return (raw ?? []).map<ShopSuggestion>((s) => ({
        id: s.id,
        name: s.name,
        address: s.address,
        phone: s.phone,
        hours: s.hours,
        abilities: s.abilities,
        distanceM: s.distance_m,
        detourM: s.detour_m,
      }));
    },
    async collectCash(jobId) {
      const r = (await run(supabase.rpc('collect_cash', { p_job_id: jobId }))) as {
        method: PaymentReceipt['method'];
        total_paise: number;
        labour_paise: number;
        parts_paise: number;
        materials_paise: number;
        pro_paise: number;
        fixzeo_paise: number;
      };
      return { method: r.method, totalPaise: r.total_paise, labourPaise: r.labour_paise, partsPaise: r.parts_paise, materialsPaise: r.materials_paise ?? 0, proPaise: r.pro_paise, fixzeoPaise: r.fixzeo_paise };
    },
    async earnings() {
      const e = (await run(supabase.rpc('pro_earnings'))) as {
        week_paise: number;
        total_paise: number;
        jobs_paid: number;
        cash_to_settle_paise: number;
        rating_avg: number | string | null;
        rating_count: number;
        unpaid: { job_id: string; title: string; trade: Trade; total_paise: number; done_at: string | null }[];
        recent: { job_id: string; title: string; trade: Trade; method: 'cash' | 'online'; total_paise: number; pro_paise: number; parts_paise: number; materials_paise?: number; at: string }[];
      };
      return {
        weekPaise: e.week_paise,
        totalPaise: e.total_paise,
        jobsPaid: e.jobs_paid,
        cashToSettlePaise: e.cash_to_settle_paise,
        ratingAvg: e.rating_avg == null ? null : Number(e.rating_avg),
        ratingCount: e.rating_count ?? 0,
        unpaid: (e.unpaid ?? []).map((u) => ({ jobId: u.job_id, title: u.title, trade: u.trade, totalPaise: u.total_paise, doneAt: u.done_at })),
        recent: (e.recent ?? []).map((r) => ({
          jobId: r.job_id,
          title: r.title,
          trade: r.trade,
          method: r.method,
          totalPaise: r.total_paise,
          proPaise: r.pro_paise,
          partsPaise: r.parts_paise,
          materialsPaise: r.materials_paise ?? 0,
          at: r.at,
        })),
      } satisfies ProEarnings;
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
      const path = await upload(`${id}/selfie-${Date.now()}`, photo);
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

    async myCrew() {
      const raw = (await run(supabase.rpc('my_crew'))) as {
        led: {
          id: string;
          name: string;
          members: { pro_id: string; name: string; photo_path: string | null; trades: Trade[]; level: number; active: boolean; verified: boolean; busy: boolean }[];
          invites: { id: string; phone_last4: string }[];
        } | null;
        mates: { pro_id: string; name: string; photo_path: string | null; trades: Trade[]; level: number; is_leader: boolean; active: boolean; verified: boolean; busy: boolean }[] | null;
        jobs_out: { job_id: string; status: ProJob['status']; trade: Trade; member_name: string; slot_start: string | null; requested_now: boolean }[] | null;
        member_of: { crew_id: string; name: string; leader_name: string } | null;
        invites_for_me: { id: string; crew_name: string; leader_name: string }[];
        requests_for_me: {
          id: string;
          kind: CrewRequestKind;
          from_name: string;
          crew_name: string;
          trade: Trade;
          job_type: JobType;
          requested_now: boolean;
          slot_start: string | null;
          area: string;
          estimate_paise: number | null;
          items: RawItem[];
        }[];
      };
      const led = raw.led;
      return {
        led: led
          ? {
              id: led.id,
              name: led.name,
              members: await Promise.all(
                led.members.map<Promise<CrewMember>>(async (m) => ({
                  proId: m.pro_id,
                  name: m.name,
                  photoUrl: await photoUrl(m.photo_path),
                  trades: m.trades,
                  level: m.level,
                  verified: m.verified && m.active,
                  busy: m.busy,
                })),
              ),
              invites: led.invites.map((i) => ({ id: i.id, phoneLast4: i.phone_last4 })),
            }
          : null,
        mates: await Promise.all(
          (raw.mates ?? []).map<Promise<TeamMate>>(async (m) => ({
            proId: m.pro_id,
            name: m.name,
            photoUrl: await photoUrl(m.photo_path),
            trades: m.trades,
            level: m.level,
            isLeader: m.is_leader,
            verified: m.verified && m.active,
            busy: m.busy,
          })),
        ),
        jobsOut: (raw.jobs_out ?? []).map((j) => ({
          jobId: j.job_id,
          status: j.status,
          trade: j.trade,
          memberName: j.member_name,
          slotStart: j.slot_start,
          requestedNow: j.requested_now,
        })),
        memberOf: raw.member_of ? { crewId: raw.member_of.crew_id, name: raw.member_of.name, leaderName: raw.member_of.leader_name } : null,
        invitesForMe: (raw.invites_for_me ?? []).map((i) => ({ id: i.id, crewName: i.crew_name, leaderName: i.leader_name })),
        requestsForMe: (raw.requests_for_me ?? []).map<CrewRequestForMe>((r) => ({
          id: r.id,
          kind: r.kind,
          fromName: r.from_name,
          crewName: r.crew_name,
          trade: r.trade,
          jobType: r.job_type,
          requestedNow: r.requested_now,
          slotStart: r.slot_start,
          area: r.area,
          estimatePaise: r.estimate_paise,
          items: toItems(r.items),
        })),
      } satisfies MyCrew;
    },
    async createCrew(name) {
      await run(supabase.rpc('crew_create', { p_name: name }));
    },
    async inviteMember(phone) {
      await run(supabase.rpc('crew_invite', { p_phone: phone }));
    },
    async cancelInvite(inviteId) {
      await run(supabase.rpc('crew_cancel_invite', { p_invite: inviteId }));
    },
    async respondInvite(inviteId, accept) {
      await run(supabase.rpc('crew_respond_invite', { p_invite: inviteId, p_accept: accept }));
    },
    async leaveCrew() {
      await run(supabase.rpc('crew_leave'));
    },
    async removeMember(proId) {
      await run(supabase.rpc('crew_remove_member', { p_pro: proId }));
    },
    async askMember(jobId, proId, kind) {
      await run(supabase.rpc('crew_request', { p_job_id: jobId, p_member: proId, p_kind: kind }));
    },
    async cancelRequest(requestId) {
      await run(supabase.rpc('crew_cancel_request', { p_request: requestId }));
    },
    async answerRequest(requestId, accept) {
      await run(supabase.rpc('crew_answer_request', { p_request: requestId, p_accept: accept }));
    },
    async partnerOff(jobId, proId) {
      await run(supabase.rpc('crew_partner_off', { p_job_id: jobId, p_pro: proId }));
    },
    async returnJob(jobId) {
      await run(supabase.rpc('crew_return_job', { p_job_id: jobId }));
    },
  };
}

/**
 * Development-only pro side without a backend. No customers or staff exist, so the demo plays them.
 *
 * Verification works like the real flow: after applying, the pro sends ID details and a selfie.
 * Once both are sent, ID and selfie pass and the background and skill checks wait for staff;
 * 10 s later the demo passes them and makes the pro active (reload to go online).
 *
 * Alerts: going online brings three alerts (45 s each): an instant fix, an inspection visit for
 * tomorrow, and one that another expert takes first ("taken" when accepted).
 *  - The customer's start code is always 4821; any other code is refused, as on the server.
 *  - Inspection visit: once work starts the pro builds a quote; the demo customer approves it
 *    6 s after it is sent, and only then can the work be marked done.
 *  - SOS works on a job that is on the way, arrived or started.
 *  - Asking for another day: the demo customer answers 4 s later, approving unless the
 *    reason is "Other". Approving books the next visit for that day.
 *
 * Teams (no other demo users exist, so teammates are played by the demo):
 *  - Leader: starting a team adds two demo members and one booked demo job.
 *  - Member: a pro without a team sees an invite from a demo team. Joining adds the pro's own
 *    booked demo job, and a request from the demo leader to come along on another job.
 * When the pro asks a teammate about a job, Lakshmi and Suresh say yes and Imran says no, 4 s later.
 */
const DEMO_PEOPLE: { proId: string; name: string; accepts: boolean }[] = [
  { proId: 'dev-lakshmi', name: 'Lakshmi Rao (demo)', accepts: true },
  { proId: 'dev-suresh', name: 'Suresh Kumar (demo)', accepts: true },
  { proId: 'dev-imran', name: 'Imran Shaikh (demo)', accepts: false },
];
const DEMO_TEAM = { crewId: 'dev-team', name: 'Lakshmi Electricals (demo)', leaderName: 'Lakshmi Rao' };
const ANSWER_AFTER_MS = 4000;

interface DevRequest {
  id: string;
  proId: string;
  name: string;
  kind: CrewRequestKind;
  status: 'pending' | 'declined' | 'accepted' | 'cancelled';
  at: number;
}
/** A demo job, plus who this pro asked about it and who took it. */
interface DevJob {
  job: ProJob;
  requests: DevRequest[];
  /** Teammate who took the job (it left this pro). */
  transferredTo: string | null;
  /** When the quote was sent: the demo customer approves it a few seconds later. */
  quotedAt?: number;
  /** The waiting request for another day, and when it was sent. */
  ext?: { at: number; reason: ExtensionReason; done: string; left: string };
}
/** An alert, with what accepting it gives: a job, or "taken" by another expert. */
interface DevOffer {
  offer: JobOffer;
  kind: 'now' | 'inspection' | 'taken';
}
const DEMO_START_CODE = '4821';
const OFFER_WINDOW_MS = 45_000;
const QUOTE_APPROVED_AFTER_MS = 6000;
const APPROVE_AFTER_MS = 10_000;
const QUOTE_MAX_FACTOR = 2;
const QUOTE_MAX_FACTOR_SURVEY = 5;
/** A small parts list for the demo (the server has a longer one per city tier). */
const DEV_PARTS: (PartOption & { trade: Trade })[] = [
  { trade: 'electrical', partId: 'dev-p-capacitor', code: 'el_p_fan_capacitor', name: { en: 'Fan capacitor', hi: 'पंखे का कैपेसिटर' }, pricePaise: 6000, guaranteeDays: 90 },
  { trade: 'electrical', partId: 'dev-p-mcb', code: 'el_p_mcb_16a', name: { en: 'MCB 16A (single pole)', hi: 'MCB 16A (सिंगल पोल)' }, pricePaise: 22000, guaranteeDays: 180 },
  { trade: 'electrical', partId: 'dev-p-socket', code: 'el_p_socket_6a', name: { en: 'Socket (6A)', hi: 'सॉकेट (6A)' }, pricePaise: 5500, guaranteeDays: 90 },
  { trade: 'plumbing', partId: 'dev-p-cartridge', code: 'pl_p_tap_cartridge', name: { en: 'Tap cartridge', hi: 'नल का कार्ट्रिज' }, pricePaise: 15000, guaranteeDays: 90 },
  { trade: 'plumbing', partId: 'dev-p-float', code: 'pl_p_float_valve', name: { en: 'Float valve', hi: 'फ़्लोट वाल्व' }, pricePaise: 18000, guaranteeDays: 90 },
  { trade: 'carpentry', partId: 'dev-p-hinge', code: 'cp_p_hinge_set', name: { en: 'Door hinge set', hi: 'दरवाज़े के कब्ज़े (सेट)' }, pricePaise: 13000, guaranteeDays: 90 },
];
interface DevDoneJob {
  jobId: string;
  title: string;
  trade: Trade;
  totalPaise: number;
  partsPaise: number;
  doneAt: string;
}
interface DevPayment {
  jobId: string;
  title: string;
  trade: Trade;
  totalPaise: number;
  partsPaise: number;
  proPaise: number;
  fixzeoPaise: number;
  at: string;
}
const MAX_VISIT_DAYS_AHEAD = 7;
interface DevTeam {
  /** The team this pro leads. */
  led: { name: string; invites: { id: string; phoneLast4: string }[]; removed: string[] } | null;
  /** The demo team this pro joined, and its leader's request to him. */
  member: { request: { id: string; status: 'pending' | 'accepted' | 'declined' } } | null;
  inviteDeclined: boolean;
}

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
  /** Staff's demo approval: due 10 s after ID and selfie were both sent. */
  async function approveIfDue() {
    const due = await storage.getItem(`${await key()}.approveAt`);
    if (!due || Date.now() < Number(due)) return;
    await storage.removeItem(`${await key()}.approveAt`);
    const raw = await storage.getItem(`${await key()}.checks`);
    const checks = raw ? (JSON.parse(raw) as VerificationCheck[]) : [];
    await storage.setItem(`${await key()}.checks`, JSON.stringify(checks.map((c) => ({ ...c, status: 'passed' as const }))));
    const profile = await read();
    if (profile) await storage.setItem(await key(), JSON.stringify({ ...profile, status: 'active' }));
  }
  async function readChecks(): Promise<VerificationCheck[]> {
    await approveIfDue();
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
      // ID and selfie pass at once; background and skill wait for (demo) staff.
      checks = checks.map((c) => ({ ...c, status: c.check === 'identity' || c.check === 'selfie' ? ('passed' as const) : ('submitted' as const) }));
      const profile = await read();
      if (profile) await storage.setItem(await key(), JSON.stringify({ ...profile, status: 'verifying' }));
      await storage.setItem(`${await key()}.approveAt`, String(Date.now() + APPROVE_AFTER_MS));
    }
    await storage.setItem(`${await key()}.checks`, JSON.stringify(checks));
  }

  async function readTeam(): Promise<DevTeam> {
    const raw = await storage.getItem(`${await key()}.team`);
    return raw ? (JSON.parse(raw) as DevTeam) : { led: null, member: null, inviteDeclined: false };
  }
  async function writeTeam(team: DevTeam) {
    await storage.setItem(`${await key()}.team`, JSON.stringify(team));
  }
  async function readJobs(): Promise<DevJob[]> {
    const raw = await storage.getItem(`${await key()}.demoJobs`);
    return raw ? (JSON.parse(raw) as DevJob[]) : [];
  }
  async function writeJobs(jobs: DevJob[]) {
    await storage.setItem(`${await key()}.demoJobs`, JSON.stringify(jobs));
  }
  async function trade(): Promise<Trade> {
    return (await read())?.trades[0] ?? 'electrical';
  }
  function tomorrowAt(hour: number) {
    const slot = new Date();
    slot.setDate(slot.getDate() + 1);
    slot.setHours(hour, 0, 0, 0);
    return slot.toISOString();
  }
  function demoJob(jobId: string, jobTrade: Trade, role: ProJob['role']): ProJob {
    const lead = role === 'lead';
    return {
      jobId,
      caseId: jobId,
      status: 'accepted',
      trade: jobTrade,
      jobType: 'quick_fix',
      caseStatus: 'scheduled',
      requestedNow: false,
      slotStart: tomorrowAt(lead ? 10 : 15),
      estimatePaise: lead ? 39900 : null,
      priorityPaise: 0,
      description: null,
      customerName: lead ? 'Ravi' : 'Anita',
      address: lead ? 'B-204, Patrika Nagar, Hitech City - 500081' : 'Flat 12, Lake View, Near City Hospital - 500081',
      items: lead
        ? [{ name: { en: 'Fan repair (demo)', hi: 'पंखा ठीक करना (डेमो)' }, quantity: 1 }]
        : [{ name: { en: 'Diwali lights (demo)', hi: 'दिवाली लाइट (डेमो)' }, quantity: 1 }],
      quote: null,
      adviceOnly: false,
      photos: [],
      bringing: [],
      appliances: [],
      visitNo: 1,
      extension: null,
      handover: null,
      role,
      leadName: lead ? 'You' : DEMO_TEAM.leaderName,
      canAsk: lead,
      canGive: lead,
      sentBy: null,
      partners: [],
      requests: [],
    };
  }
  const newId = () => `dev-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  /** The demo teammates of this pro: his members as leader, or the demo team as a member. */
  function matesOf(team: DevTeam): typeof DEMO_PEOPLE {
    if (team.led) return DEMO_PEOPLE.filter((p) => p.proId !== 'dev-lakshmi' && !team.led?.removed.includes(p.proId));
    if (team.member) return DEMO_PEOPLE;
    return [];
  }

  /** Demo teammates answer a few seconds after being asked. */
  function settle(dev: DevJob): boolean {
    let changed = false;
    if (dev.quotedAt && dev.job.caseStatus === 'quoted' && Date.now() - dev.quotedAt >= QUOTE_APPROVED_AFTER_MS) {
      // As respond_quote(): the approved quote becomes the job's price.
      dev.job.caseStatus = 'approved';
      dev.job.estimatePaise = dev.job.quote?.totalPaise ?? dev.job.estimatePaise;
      changed = true;
    }
    if (dev.ext && dev.job.extension?.status === 'pending' && Date.now() - dev.ext.at >= ANSWER_AFTER_MS) {
      changed = true;
      if (dev.ext.reason === 'other') {
        dev.job.extension = { ...dev.job.extension, status: 'declined' };
      } else {
        // The next visit is booked: the job waits for that day.
        dev.job = {
          ...dev.job,
          status: 'accepted',
          visitNo: dev.job.visitNo + 1,
          // A booked later visit is no longer "now" (as pro_jobs() reports it).
          requestedNow: false,
          slotStart: dev.job.extension.slotStart,
          handover: { done: dev.ext.done, left: dev.ext.left },
          extension: null,
        };
      }
      delete dev.ext;
    }
    for (const r of dev.requests) {
      if (r.status !== 'pending' || Date.now() - r.at < ANSWER_AFTER_MS) continue;
      const person = DEMO_PEOPLE.find((m) => m.proId === r.proId);
      changed = true;
      if (!person?.accepts || (r.kind === 'transfer' && dev.job.status !== 'accepted')) {
        r.status = 'declined';
        continue;
      }
      r.status = 'accepted';
      if (r.kind === 'join') {
        if (!dev.job.partners.some((p) => p.proId === r.proId)) dev.job.partners.push({ proId: r.proId, name: r.name, photoUrl: null });
      } else {
        dev.transferredTo = r.proId;
        dev.job.partners = dev.job.partners.filter((p) => p.proId !== r.proId);
      }
    }
    return changed;
  }
  async function settledJobs(): Promise<DevJob[]> {
    const jobs = await readJobs();
    if (jobs.map(settle).some(Boolean)) await writeJobs(jobs);
    return jobs;
  }
  /** One of this pro's own demo jobs that is still his. */
  function ownJob(jobs: DevJob[], jobId: string): DevJob {
    const dev = jobs.find((d) => d.job.jobId === jobId);
    if (!dev || dev.job.role !== 'lead' || dev.transferredTo) throw new BookingError('not_found');
    return dev;
  }

  async function readAppliances(): Promise<DevApplianceState> {
    const raw = await storage.getItem(`${await key()}.appliances`);
    return raw ? (JSON.parse(raw) as DevApplianceState) : { types: [], links: [] };
  }
  async function writeAppliances(state: DevApplianceState) {
    await storage.setItem(`${await key()}.appliances`, JSON.stringify(state));
  }

  async function readOffers(): Promise<DevOffer[]> {
    const raw = await storage.getItem(`${await key()}.offers`);
    const all = raw ? (JSON.parse(raw) as DevOffer[]) : [];
    return all.filter((o) => Date.parse(o.offer.expiresAt) > Date.now());
  }
  async function writeOffers(list: DevOffer[]) {
    await storage.setItem(`${await key()}.offers`, JSON.stringify(list));
  }
  function demoOffers(jobTrade: Trade): DevOffer[] {
    const expiresAt = new Date(Date.now() + OFFER_WINDOW_MS).toISOString();
    const fix = getDevCatalog(2).find((sv) => sv.trade === jobTrade && sv.jobType === 'quick_fix');
    const visit = getDevCatalog(2).find((sv) => sv.trade === jobTrade && sv.jobType === 'diagnose_and_fix');
    const offer = (jobId: string, o: Partial<JobOffer>): JobOffer => ({
      jobId,
      expiresAt,
      trade: jobTrade,
      requestedNow: true,
      slotStart: null,
      estimatePaise: null,
      priorityPaise: 0,
      area: 'Madhapur',
      items: [],
      appliances: [],
      ...o,
    });
    return [
      {
        kind: 'now',
        offer: offer(newId(), { estimatePaise: fix ? fix.pricePaise * 2 : null, items: fix ? [{ name: fix.name, quantity: 2 }] : [] }),
      },
      {
        kind: 'inspection',
        offer: offer(newId(), {
          requestedNow: false,
          slotStart: tomorrowAt(11),
          estimatePaise: visit?.pricePaise ?? null,
          area: 'Kondapur',
          items: visit ? [{ name: visit.name, quantity: 1 }] : [],
        }),
      },
      { kind: 'taken', offer: offer(newId(), { estimatePaise: fix?.pricePaise ?? null, area: 'Gachibowli', items: fix ? [{ name: fix.name, quantity: 1 }] : [] }) },
    ];
  }
  /** A job from an accepted demo alert: the address shows now that the pro accepted. */
  function jobFromOffer(dev: DevOffer): ProJob {
    const inspection = dev.kind === 'inspection';
    return {
      ...demoJob(dev.offer.jobId, dev.offer.trade, 'lead'),
      jobType: inspection ? 'diagnose_and_fix' : 'quick_fix',
      caseStatus: inspection ? 'inspection_booked' : 'scheduled',
      requestedNow: dev.offer.requestedNow,
      slotStart: dev.offer.slotStart,
      estimatePaise: dev.offer.estimatePaise,
      description: inspection ? 'Water stain on the bedroom ceiling, worse after rain (demo).' : null,
      customerName: inspection ? 'Meena' : 'Priya',
      address: inspection ? 'C-11, Sri Sai Residency, Kondapur - 500084' : 'Flat 402, Cyber Heights, Madhapur - 500081',
      items: dev.offer.items,
    };
  }
  /** Services allowed on an inspection job's quote (quote_options() on the server). */
  function quoteOptionsFor(dev: DevJob): QuoteOption[] {
    if (dev.job.jobType !== 'diagnose_and_fix') throw new BookingError('not_found');
    return getDevCatalog(2)
      .filter((sv) => sv.trade === dev.job.trade && (sv.jobType === 'quick_fix' || sv.jobType === 'after_inspection'))
      .sort((a, b) => Number(a.jobType !== 'after_inspection') - Number(b.jobType !== 'after_inspection'))
      .map((sv) => ({
        serviceId: sv.id,
        code: sv.code,
        jobType: sv.jobType,
        name: sv.name,
        category: sv.category?.name ?? null,
        minPaise: sv.pricePaise,
        maxPaise: sv.jobType === 'after_inspection' ? sv.pricePaise * (sv.surveyFirst ? QUOTE_MAX_FACTOR_SURVEY : QUOTE_MAX_FACTOR) : sv.pricePaise,
      }));
  }
  /** A demo job of this pro that is on the move (SOS and requests for another day need one). */
  function liveJob(jobs: DevJob[], jobId: string, statuses: ProJob['status'][]): DevJob {
    const dev = jobs.find((d) => d.job.jobId === jobId && !d.transferredTo);
    if (!dev || !statuses.includes(dev.job.status)) throw new BookingError('not_found');
    return dev;
  }

  async function readDone(): Promise<DevDoneJob[]> {
    const raw = await storage.getItem(`${await key()}.doneJobs`);
    return raw ? (JSON.parse(raw) as DevDoneJob[]) : [];
  }
  async function readPayments(): Promise<DevPayment[]> {
    const raw = await storage.getItem(`${await key()}.payments`);
    return raw ? (JSON.parse(raw) as DevPayment[]) : [];
  }
  /** A finished demo job: what the bill is, so the cash can be recorded after the job left the list. */
  async function rememberDone(job: ProJob) {
    const partsPaise = job.quote?.partsTotalPaise ?? 0;
    const totalPaise = job.quote?.totalPaise ?? job.estimatePaise ?? 0;
    const done: DevDoneJob = {
      jobId: job.jobId,
      title: job.items[0]?.name.en ?? 'Job',
      trade: job.trade,
      totalPaise,
      partsPaise,
      doneAt: new Date().toISOString(),
    };
    await storage.setItem(`${await key()}.doneJobs`, JSON.stringify([done, ...(await readDone()).filter((d) => d.jobId !== job.jobId)]));
  }

  return {
    async getProfile() {
      await approveIfDue();
      return read();
    },
    async apply(_name, trades) {
      await storage.setItem(await key(), JSON.stringify({ status: 'applied', level: 1, trades, isOnline: false }));
      await storage.removeItem(`${await key()}.checks`);
    },
    async setOnline(online) {
      const profile = await read();
      if (!profile) throw new BookingError('not_found');
      await storage.setItem(await key(), JSON.stringify({ ...profile, isOnline: online }));
      await writeOffers(online && profile.status === 'active' ? demoOffers(profile.trades[0] ?? 'electrical') : []);
    },
    async offers() {
      return (await readOffers()).map((o) => o.offer);
    },
    async accept(jobId) {
      const offers = await readOffers();
      const found = offers.find((o) => o.offer.jobId === jobId);
      await writeOffers(offers.filter((o) => o !== found));
      if (!found || found.kind === 'taken') throw new BookingError('offer_taken');
      const jobs = await readJobs();
      jobs.unshift({ job: jobFromOffer(found), requests: [], transferredTo: null });
      await writeJobs(jobs);
    },
    async decline(jobId) {
      await writeOffers((await readOffers()).filter((o) => o.offer.jobId !== jobId));
    },
    async jobs() {
      const jobs = await settledJobs();
      // A job a teammate took is no longer this pro's.
      return jobs
        .filter((d) => !d.transferredTo)
        .map((d) => ({
          ...d.job,
          requests: d.requests
            .filter((r) => r.status === 'pending' || r.status === 'declined')
            .map((r) => ({ id: r.id, kind: r.kind, status: r.status as 'pending' | 'declined', proId: r.proId, name: r.name })),
        }));
    },
    async advance(jobId, to, code) {
      const jobs = await settledJobs();
      const dev = ownJob(jobs, jobId);
      const steps: Record<string, string> = { accepted: 'en_route', en_route: 'arrived', arrived: 'started', started: 'work_done' };
      if (steps[dev.job.status] !== to) throw new BookingError('invalid_step');
      if (to === 'started' && code !== DEMO_START_CODE) throw new BookingError('wrong_code');
      const inspection = dev.job.jobType === 'diagnose_and_fix';
      if (to === 'work_done' && inspection && dev.job.caseStatus !== 'approved') throw new BookingError('quote_not_approved');
      if (to === 'work_done') {
        await writeJobs(jobs.filter((d) => d !== dev));
        await rememberDone(dev.job);
        return;
      }
      dev.job.status = to;
      // Same as advance_job(): a later visit keeps the case where it is.
      if (to === 'started' && dev.job.visitNo === 1) dev.job.caseStatus = inspection ? 'inspected' : 'in_progress';
      await writeJobs(jobs);
    },
    async quoteOptions(jobId) {
      return quoteOptionsFor(ownJob(await readJobs(), jobId));
    },
    async quoteParts(jobId) {
      const dev = ownJob(await readJobs(), jobId);
      return DEV_PARTS.filter((p) => p.trade === dev.job.trade).map(({ trade: _t, ...p }) => p);
    },
    // Same rules as submit_quote(): while the inspection visit is started, every price in range.
    async submitQuote(jobId, items, note, parts = []) {
      const jobs = await settledJobs();
      const dev = ownJob(jobs, jobId);
      if (dev.job.status !== 'started' || dev.job.jobType !== 'diagnose_and_fix' || !['inspected', 'quoted', 'approved'].includes(dev.job.caseStatus)) {
        throw new BookingError('invalid_step');
      }
      const options = quoteOptionsFor(dev);
      const ids = new Set(items.map((i) => i.serviceId));
      if (items.length < 1 || items.length > 10 || ids.size !== items.length) throw new BookingError('invalid_items');
      const lines = items.map((i) => {
        const o = options.find((x) => x.serviceId === i.serviceId);
        if (!o || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 10) throw new BookingError('invalid_items');
        if (i.unitPricePaise < o.minPaise || i.unitPricePaise > o.maxPaise) throw new BookingError('price_out_of_range');
        return { serviceId: o.serviceId, name: o.name, quantity: i.quantity, unitPricePaise: i.unitPricePaise };
      });
      const partIds = new Set(parts.map((p) => p.partId));
      if (parts.length > 10 || partIds.size !== parts.length) throw new BookingError('invalid_items');
      const partLines = parts.map<QuotePartLine>((p) => {
        const option = DEV_PARTS.find((x) => x.partId === p.partId && x.trade === dev.job.trade);
        if (!option || !Number.isInteger(p.quantity) || p.quantity < 1 || p.quantity > 10) throw new BookingError('invalid_items');
        return { partId: option.partId, name: option.name, quantity: p.quantity, unitPricePaise: option.pricePaise };
      });
      const partsTotalPaise = partLines.reduce((sum, l) => sum + l.unitPricePaise * l.quantity, 0);
      const labourPaise = lines.reduce((sum, l) => sum + l.unitPricePaise * l.quantity, 0);
      dev.job.quote = { items: lines, parts: partLines, partsTotalPaise, totalPaise: labourPaise + partsTotalPaise, note: note?.trim() || null };
      dev.job.caseStatus = 'quoted';
      dev.quotedAt = Date.now();
      await writeJobs(jobs);
    },
    // As set_bringing(): parts of the job's trade from the list, at most 10, quantities 1-10. A hint, never billed.
    async setBringing(jobId, parts) {
      const jobs = await readJobs();
      const dev = ownJob(jobs, jobId);
      if (!['accepted', 'en_route', 'arrived', 'started'].includes(dev.job.status)) throw new BookingError('invalid_step');
      const ids = new Set(parts.map((p) => p.partId));
      if (parts.length > 10 || ids.size !== parts.length) throw new BookingError('invalid_items');
      dev.job.bringing = parts.map((p) => {
        const option = DEV_PARTS.find((x) => x.partId === p.partId && x.trade === dev.job.trade);
        if (!option || !Number.isInteger(p.quantity) || p.quantity < 1 || p.quantity > 10) throw new BookingError('invalid_items');
        return { partId: option.partId, name: option.name, quantity: p.quantity, pricePaise: option.pricePaise };
      });
      await writeJobs(jobs);
    },
    // Demo "My appliances": two partner workshops; a link request is approved by "staff" 10 seconds later.
    async applianceSetup() {
      const state = await readAppliances();
      let changed = false;
      for (const l of state.links) {
        if (l.status === 'pending' && Date.now() - l.at >= 10000) {
          l.status = 'approved';
          changed = true;
        }
      }
      if (changed) await writeAppliances(state);
      return {
        catalogue: DEV_APPLIANCE_TYPES,
        types: state.types,
        links: state.links.map<ShopLink>((l) => ({ id: l.id, shopId: l.shopId, shopName: l.shopName, shopAddress: l.shopAddress, status: l.status, ownerStatus: 'approved', appliances: l.appliances, note: null })),
        shops: DEV_WORKSHOPS,
      };
    },
    async setAppliances(types) {
      if (new Set(types).size !== types.length || types.some((t) => !DEV_APPLIANCE_TYPES.some((a) => a.code === t))) throw new BookingError('invalid_appliances');
      const state = await readAppliances();
      state.types = DEV_APPLIANCE_TYPES.filter((a) => types.includes(a.code)).map((a) => a.code);
      await writeAppliances(state);
    },
    async requestShopLink(shopId, types) {
      const shop = DEV_WORKSHOPS.find((s) => s.id === shopId);
      if (!shop) throw new BookingError('not_found');
      const state = await readAppliances();
      if (!types.length || types.some((t) => !shop.appliances.includes(t) || !state.types.includes(t))) throw new BookingError('invalid_appliances');
      if (state.links.some((l) => l.shopId === shopId)) throw new BookingError('link_exists');
      state.links.push({ id: `dev-link-${shopId}`, shopId, shopName: shop.name, shopAddress: shop.address, status: 'pending', appliances: types, at: Date.now() });
      await writeAppliances(state);
    },
    async cancelShopLink(linkId) {
      const state = await readAppliances();
      if (!state.links.some((l) => l.id === linkId)) throw new BookingError('not_found');
      state.links = state.links.filter((l) => l.id !== linkId);
      await writeAppliances(state);
    },
    // Shop registration needs the real server (documents, staff approval); the demo has no shops.
    async myShops() {
      return [];
    },
    registerShop: () => Promise.reject(new BookingError('not_configured')),
    updateShop: () => Promise.reject(new BookingError('not_configured')),
    addShopDocument: () => Promise.reject(new BookingError('not_configured')),
    submitShop: () => Promise.reject(new BookingError('not_configured')),
    async shopCatalogue() {
      return [];
    },
    setShopStock: () => Promise.reject(new BookingError('not_configured')),
    removeShopStock: () => Promise.reject(new BookingError('not_configured')),
    async shopProducts() {
      return [];
    },
    saveShopProduct: () => Promise.reject(new BookingError('not_configured')),
    setShopProductPhotos: () => Promise.reject(new BookingError('not_configured')),
    removeShopProduct: () => Promise.reject(new BookingError('not_configured')),
    async shopProductHistory() {
      return { prices: [], moves: [] };
    },
    productPhotoUrl: () => '',
    acceptOrder: () => Promise.reject(new BookingError('not_configured')),
    rejectOrder: () => Promise.reject(new BookingError('not_configured')),
    async shopStockHistory() {
      return { prices: [], moves: [] };
    },
    proposePart: () => Promise.reject(new BookingError('not_configured')),
    async shopProposals() {
      return [];
    },
    async shopsForMaterials() {
      return [];
    },
    requestMaterials: () => Promise.reject(new BookingError('not_configured')),
    chooseMaterialShop: () => Promise.reject(new BookingError('not_configured')),
    proposeMaterialShop: () => Promise.reject(new BookingError('not_configured')),
    requestMoreMaterial: () => Promise.reject(new BookingError('not_configured')),
    reportNoMaterialOption: () => Promise.reject(new BookingError('not_configured')),
    reportShopCannotSupply: () => Promise.reject(new BookingError('not_configured')),
    proposeLocalMaterial: () => Promise.reject(new BookingError('not_configured')),
    recordLocalPurchase: () => Promise.reject(new BookingError('not_configured')),
    materialReceiptUrl: async () => null,
    reportMaterialUse: () => Promise.reject(new BookingError('not_configured')),
    returnMaterial: () => Promise.reject(new BookingError('not_configured')),
    receiveMaterial: () => Promise.reject(new BookingError('not_configured')),
    cancelMaterialItem: () => Promise.reject(new BookingError('not_configured')),
    async caseMaterials() {
      return null;
    },
    suggestedMaterials: async () => [],
    shopLedger: () => Promise.reject(new BookingError('not_configured')),
    shopAvailability: () => Promise.reject(new BookingError('not_configured')),
    setShopAvailability: () => Promise.reject(new BookingError('not_configured')),
    notifications: async () => [],
    notificationCounts: async () => ({ unread: 0, offers: 0, shopOrders: {}, shopRepairs: {} }),
    markNotificationsRead: async () => 0,
    registerPushToken: async () => undefined,
    unregisterPushToken: async () => undefined,
    onNotification: () => () => undefined,
    shopRepairs: async () => [],
    async shopOrders() {
      return [];
    },
    confirmMaterialItem: () => Promise.reject(new BookingError('not_configured')),
    declineMaterialItem: () => Promise.reject(new BookingError('not_configured')),
    markOrderReady: () => Promise.reject(new BookingError('not_configured')),
    handOverMaterial: () => Promise.reject(new BookingError('not_configured')),
    receiveMaterialReturn: () => Promise.reject(new BookingError('not_configured')),
    // The workshop flow is not simulated in the demo: it needs the real server (codes, photos and shops).
    async workshopShops() {
      return [];
    },
    async workshop() {
      return null;
    },
    async proposeWorkshop() {
      throw new BookingError('not_found');
    },
    async workshopPickup() {
      throw new BookingError('not_found');
    },
    async workshopStage() {
      throw new BookingError('not_found');
    },
    async workshopDeliver() {
      throw new BookingError('not_found');
    },
    // Two demo shops, one close to the way and one a little further.
    async nearbyShops(jobId) {
      ownJob(await readJobs(), jobId);
      return [
        { id: 'dev-shop-1', name: 'Sri Sai Electricals (demo)', address: 'Road No. 36, Jubilee Hills', phone: '9876500001', hours: '9 am to 8 pm', abilities: ['parts'], distanceM: 1800, detourM: 300 },
        { id: 'dev-shop-2', name: 'Balaji Hardware (demo)', address: 'Kondapur main road', phone: '9876500002', hours: '10 am to 9 pm', abilities: ['parts', 'workshop'], distanceM: 2600, detourM: 900 },
      ];
    },
    // As submit_advice(): ends the visit with a note; only the visit fee is due.
    async submitAdvice(jobId, note) {
      const jobs = await settledJobs();
      const dev = ownJob(jobs, jobId);
      if (dev.job.status !== 'started' || dev.job.jobType !== 'diagnose_and_fix' || !['inspected', 'quoted'].includes(dev.job.caseStatus)) {
        throw new BookingError('invalid_step');
      }
      if (note.trim().length < 3 || note.trim().length > 500) throw new BookingError('invalid_items');
      dev.job.quote = null;
      dev.job.estimatePaise = 9900;
      dev.job.adviceOnly = true;
      await writeJobs(jobs.filter((d) => d !== dev));
      await rememberDone(dev.job);
    },
    // As job_bill(): what collectCash will record. The demo has no shop materials, so they are always zero.
    async jobBill(jobId) {
      const done = (await readDone()).find((d) => d.jobId === jobId);
      const live = (await readJobs()).find((d) => d.job.jobId === jobId && d.job.status === 'started');
      const existing = (await readPayments()).find((p) => p.jobId === jobId);
      if (!done && !live && !existing) throw new BookingError('not_found');
      const total = existing?.totalPaise ?? done?.totalPaise ?? live?.job.quote?.totalPaise ?? live?.job.estimatePaise ?? 0;
      const parts = existing?.partsPaise ?? done?.partsPaise ?? live?.job.quote?.partsTotalPaise ?? 0;
      return {
        status: existing ? 'paid' : 'due',
        method: existing ? 'cash' : null,
        labourPaise: total - parts,
        partsPaise: parts,
        priorityPaise: 0,
        materialsPaise: 0,
        localMaterialsPaise: 0,
        totalPaise: total,
        openMaterials: 0,
        proPaise: splitLabour(total - parts).pro + parts,
      } satisfies JobBill;
    },
    // As collect_cash(): the bill, the pro's share (80% of labour plus all parts) and Fixzeo's, once per job.
    async collectCash(jobId) {
      const done = (await readDone()).find((d) => d.jobId === jobId);
      const jobs = await readJobs();
      const live = jobs.find((d) => d.job.jobId === jobId && d.job.status === 'started');
      if (!done && !live) throw new BookingError('not_found');
      const existing = (await readPayments()).find((p) => p.jobId === jobId);
      const bill = existing
        ? { totalPaise: existing.totalPaise, partsPaise: existing.partsPaise }
        : done
          ? { totalPaise: done.totalPaise, partsPaise: done.partsPaise }
          : { totalPaise: live!.job.quote?.totalPaise ?? live!.job.estimatePaise ?? 0, partsPaise: live!.job.quote?.partsTotalPaise ?? 0 };
      if (bill.totalPaise <= 0) throw new BookingError('invalid_step');
      const labour = bill.totalPaise - bill.partsPaise;
      const proPaise = splitLabour(labour).pro + bill.partsPaise;
      if (!existing) {
        const payment: DevPayment = {
          jobId,
          title: done?.title ?? live?.job.items[0]?.name.en ?? 'Job',
          trade: done?.trade ?? live!.job.trade,
          totalPaise: bill.totalPaise,
          partsPaise: bill.partsPaise,
          proPaise,
          fixzeoPaise: bill.totalPaise - proPaise,
          at: new Date().toISOString(),
        };
        await storage.setItem(`${await key()}.payments`, JSON.stringify([payment, ...(await readPayments())]));
      }
      return { method: 'cash', totalPaise: bill.totalPaise, labourPaise: labour, partsPaise: bill.partsPaise, materialsPaise: 0, proPaise, fixzeoPaise: bill.totalPaise - proPaise } satisfies PaymentReceipt;
    },
    async earnings() {
      const payments = await readPayments();
      const paid = new Set(payments.map((p) => p.jobId));
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      return {
        weekPaise: payments.filter((p) => Date.parse(p.at) > weekAgo).reduce((s, p) => s + p.proPaise, 0),
        totalPaise: payments.reduce((s, p) => s + p.proPaise, 0),
        jobsPaid: payments.length,
        cashToSettlePaise: payments.reduce((s, p) => s + p.fixzeoPaise, 0),
        ratingAvg: null,
        ratingCount: 0,
        unpaid: (await readDone()).filter((d) => !paid.has(d.jobId)).map((d) => ({ jobId: d.jobId, title: d.title, trade: d.trade, totalPaise: d.totalPaise, doneAt: d.doneAt })),
        recent: payments.slice(0, 20).map((p) => ({ jobId: p.jobId, title: p.title, trade: p.trade, method: 'cash' as const, totalPaise: p.totalPaise, proPaise: p.proPaise, partsPaise: p.partsPaise, materialsPaise: 0, at: p.at })),
      } satisfies ProEarnings;
    },
    async raiseSos(jobId) {
      try {
        liveJob(await readJobs(), jobId, ['en_route', 'arrived', 'started']);
      } catch {
        throw new BookingError('sos_not_live');
      }
      return `sos-${jobId}`;
    },
    pingLocation: async () => undefined,
    // Same checks as request_extension(): a started job, both notes, a bookable slot within 7 days.
    async requestExtension(jobId, input) {
      const jobs = await settledJobs();
      const dev = liveJob(jobs, jobId, ['started']);
      if (dev.job.extension?.status === 'pending') throw new BookingError('invalid_step');
      const done = input.done.trim();
      const left = input.left.trim();
      if (done.length < 3 || done.length > 500 || left.length < 3 || left.length > 500) throw new BookingError('invalid_extension');
      // A Direct Service is one visit at a fixed price: no extra day, whatever the reason.
      if (dev.job.jobType === 'quick_fix') throw new BookingError('not_allowed_for_quick_fix');
      if (!isBookableSlot(input.slotStart) || Date.parse(input.slotStart) > Date.now() + MAX_VISIT_DAYS_AHEAD * 24 * 60 * 60 * 1000) {
        throw new BookingError('slot_unavailable');
      }
      const id = `ext-${jobId}-${dev.job.visitNo}`;
      dev.job.extension = { id, status: 'pending', slotStart: input.slotStart };
      dev.ext = { at: Date.now(), reason: input.reason, done, left };
      await writeJobs(jobs);
      return id;
    },
    verification: readChecks,
    async submitIdentity(document, last4, consent) {
      if (!consent) throw new BookingError('consent_required');
      if (!/^[0-9A-Z]{4}$/.test(last4)) throw new BookingError('invalid_last4');
      await saveCheck({ check: 'identity', status: 'submitted', note: null, idDocument: document, idLast4: last4 });
    },
    async submitSelfie() {
      await saveCheck({ ...notStarted('selfie'), status: 'submitted' });
    },

    async myCrew() {
      const team = await readTeam();
      const jobTrade = await trade();
      const jobs = await settledJobs();
      // Teammates going along on a job that has set off are busy.
      const busyIds = new Set(jobs.filter((d) => d.job.status !== 'accepted').flatMap((d) => d.job.partners.map((p) => p.proId)));
      const requestsForMe: CrewRequestForMe[] =
        team.member?.request.status === 'pending'
          ? [
              {
                id: team.member.request.id,
                kind: 'join',
                fromName: DEMO_TEAM.leaderName,
                crewName: DEMO_TEAM.name,
                trade: jobTrade,
                jobType: 'quick_fix',
                requestedNow: false,
                slotStart: tomorrowAt(15),
                area: 'Near City Hospital - 500081',
                estimatePaise: null,
                items: [{ name: { en: 'Diwali lights (demo)', hi: 'दिवाली लाइट (डेमो)' }, quantity: 1 }],
              },
            ]
          : [];
      return {
        led: team.led ? { id: 'dev-crew', name: team.led.name, invites: team.led.invites, members: matesOf(team).map((m) => ({
          proId: m.proId,
          name: m.name,
          photoUrl: null,
          trades: [jobTrade],
          level: 2,
          verified: true,
          busy: busyIds.has(m.proId),
        })) } : null,
        memberOf: team.member ? { crewId: DEMO_TEAM.crewId, name: DEMO_TEAM.name, leaderName: DEMO_TEAM.leaderName } : null,
        mates: matesOf(team).map((m) => ({
          proId: m.proId,
          name: m.name,
          photoUrl: null,
          trades: [jobTrade],
          level: m.proId === 'dev-lakshmi' ? 4 : 2,
          isLeader: m.proId === 'dev-lakshmi',
          verified: true,
          busy: busyIds.has(m.proId),
        })),
        jobsOut: jobs
          .filter((d) => d.transferredTo)
          .map((d) => ({
            jobId: d.job.jobId,
            status: d.job.status,
            trade: d.job.trade,
            memberName: DEMO_PEOPLE.find((m) => m.proId === d.transferredTo)?.name ?? '',
            slotStart: d.job.slotStart,
            requestedNow: d.job.requestedNow,
          })),
        invitesForMe:
          !team.led && !team.member && !team.inviteDeclined
            ? [{ id: 'dev-invite', crewName: DEMO_TEAM.name, leaderName: DEMO_TEAM.leaderName }]
            : [],
        requestsForMe,
      };
    },
    async createCrew(name) {
      const profile = await read();
      if (profile?.status !== 'active') throw new BookingError('not_active');
      const team = await readTeam();
      if (team.led) throw new BookingError('crew_exists');
      if (team.member) throw new BookingError('in_a_crew');
      if (name.trim().length < 2 || name.trim().length > 60) throw new BookingError('invalid_name');
      await writeTeam({ ...team, led: { name: name.trim(), invites: [], removed: [] } });
      const jobs = (await readJobs()).filter((d) => d.job.jobId !== 'dev-crew-job');
      await writeJobs([...jobs, { job: demoJob('dev-crew-job', profile.trades[0] ?? 'electrical', 'lead'), requests: [], transferredTo: null }]);
    },
    async inviteMember(phone) {
      const team = await readTeam();
      if (!team.led) throw new BookingError('not_a_leader');
      const digits = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
      if (!/^[6-9]\d{9}$/.test(digits)) throw new BookingError('invalid_phone');
      if (!team.led.invites.some((i) => i.phoneLast4 === digits.slice(-4))) team.led.invites.push({ id: newId(), phoneLast4: digits.slice(-4) });
      await writeTeam(team);
    },
    async cancelInvite(inviteId) {
      const team = await readTeam();
      if (!team.led) throw new BookingError('not_a_leader');
      team.led.invites = team.led.invites.filter((i) => i.id !== inviteId);
      await writeTeam(team);
    },
    async respondInvite(inviteId, accept) {
      const team = await readTeam();
      if (inviteId !== 'dev-invite' || team.led || team.member) throw new BookingError('not_found');
      if (!accept) {
        await writeTeam({ ...team, inviteDeclined: true });
        return;
      }
      await writeTeam({ ...team, member: { request: { id: newId(), status: 'pending' } } });
      // The member's own order, to try asking teammates.
      const jobs = (await readJobs()).filter((d) => d.job.jobId !== 'dev-own-job');
      await writeJobs([...jobs, { job: demoJob('dev-own-job', await trade(), 'lead'), requests: [], transferredTo: null }]);
    },
    async leaveCrew() {
      const team = await readTeam();
      if (!team.member) throw new BookingError('not_found');
      await writeTeam({ ...team, member: null, inviteDeclined: true });
      // Own jobs stay; jobs from the team and pending asks end.
      const jobs = (await readJobs())
        .filter((d) => d.job.role !== 'partner' && !d.transferredTo)
        .map((d) => ({ ...d, requests: [], job: { ...d.job, canAsk: false, canGive: false } }));
      await writeJobs(jobs);
    },
    async removeMember(proId) {
      const team = await readTeam();
      if (!team.led || !matesOf(team).some((m) => m.proId === proId)) throw new BookingError('not_found');
      team.led.removed.push(proId);
      await writeTeam(team);
      const jobs = await readJobs();
      for (const dev of jobs) {
        if (dev.job.status !== 'accepted') continue;
        dev.job.partners = dev.job.partners.filter((p) => p.proId !== proId);
        dev.requests = dev.requests.filter((r) => r.proId !== proId);
        if (dev.transferredTo === proId) dev.transferredTo = null;
      }
      await writeJobs(jobs);
    },
    async askMember(jobId, proId, kind) {
      const jobs = await readJobs();
      const dev = ownJob(jobs, jobId);
      const person = matesOf(await readTeam()).find((m) => m.proId === proId);
      if (!person) throw new BookingError('not_in_crew');
      if (kind === 'transfer' && dev.job.status !== 'accepted') throw new BookingError('invalid_step');
      if (kind === 'transfer' && !dev.job.canGive) throw new BookingError('job_was_given');
      if (dev.job.partners.some((p) => p.proId === proId)) throw new BookingError('already_on_job');
      if (kind === 'join' && dev.job.partners.length + dev.requests.filter((r) => r.kind === 'join' && r.status === 'pending').length >= 3) {
        throw new BookingError('too_many_partners');
      }
      dev.requests = dev.requests.filter((r) => r.proId !== proId && !(kind === 'transfer' && r.kind === 'transfer' && r.status === 'pending'));
      dev.requests.push({ id: newId(), proId, name: person.name, kind, status: 'pending', at: Date.now() });
      await writeJobs(jobs);
    },
    async cancelRequest(requestId) {
      const jobs = await readJobs();
      const dev = jobs.find((d) => d.requests.some((r) => r.id === requestId));
      if (!dev) throw new BookingError('not_found');
      dev.requests = dev.requests.filter((r) => r.id !== requestId);
      await writeJobs(jobs);
    },
    async answerRequest(requestId, accept) {
      const team = await readTeam();
      if (!team.member || team.member.request.id !== requestId || team.member.request.status !== 'pending') {
        throw new BookingError('not_found');
      }
      team.member.request.status = accept ? 'accepted' : 'declined';
      await writeTeam(team);
      if (accept) {
        const jobs = (await readJobs()).filter((d) => d.job.jobId !== 'dev-partner-job');
        await writeJobs([...jobs, { job: demoJob('dev-partner-job', await trade(), 'partner'), requests: [], transferredTo: null }]);
      }
    },
    async partnerOff(jobId, proId) {
      const jobs = await readJobs();
      const dev = jobs.find((d) => d.job.jobId === jobId);
      if (!dev) throw new BookingError('not_found');
      if (dev.job.role === 'partner') {
        await writeJobs(jobs.filter((d) => d !== dev));
        return;
      }
      dev.job.partners = dev.job.partners.filter((p) => p.proId !== proId);
      await writeJobs(jobs);
    },
    returnJob: () => Promise.reject(new BookingError('not_found')),
  };
}

/** Demo partner workshops an expert can link with. */
const DEV_WORKSHOPS: LinkableShop[] = [
  { id: 'dev-shop-w1', name: 'Sri Appliance Works (demo)', address: 'Main road, Madhapur', phone: '9876500011', hours: '10 am to 8 pm', appliances: ['grinder', 'mixer', 'microwave', 'geyser'] },
  { id: 'dev-shop-w2', name: 'Balaji Cooling Centre (demo)', address: 'Kondapur main road', phone: '9876500012', hours: '9 am to 9 pm', appliances: ['fridge', 'ac', 'washing_machine', 'tv', 'ro'] },
];

interface DevApplianceState {
  types: string[];
  links: { id: string; shopId: string; shopName: string; shopAddress: string; status: ShopLink['status']; appliances: string[]; at: number }[];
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
    quoteParts: fail,
    submitQuote: fail,
    submitAdvice: fail,
    setBringing: fail,
    nearbyShops: fail,
    applianceSetup: fail,
    setAppliances: fail,
    requestShopLink: fail,
    cancelShopLink: fail,
    myShops: fail,
    registerShop: fail,
    updateShop: fail,
    addShopDocument: fail,
    submitShop: fail,
    shopCatalogue: fail,
    setShopStock: fail,
    removeShopStock: fail,
    shopProducts: fail,
    saveShopProduct: fail,
    setShopProductPhotos: fail,
    removeShopProduct: fail,
    shopProductHistory: fail,
    productPhotoUrl: () => '',
    acceptOrder: fail,
    rejectOrder: fail,
    shopStockHistory: fail,
    proposePart: fail,
    shopProposals: fail,
    shopsForMaterials: fail,
    requestMaterials: fail,
    chooseMaterialShop: fail,
    proposeMaterialShop: fail,
    jobBill: fail,
    reportMaterialUse: fail,
    returnMaterial: fail,
    receiveMaterial: fail,
    cancelMaterialItem: fail,
    requestMoreMaterial: fail,
    reportNoMaterialOption: fail,
    reportShopCannotSupply: fail,
    proposeLocalMaterial: fail,
    recordLocalPurchase: fail,
    materialReceiptUrl: fail,
    caseMaterials: fail,
    suggestedMaterials: fail,
    shopLedger: fail,
    shopAvailability: fail,
    setShopAvailability: fail,
    notifications: fail,
    notificationCounts: fail,
    markNotificationsRead: fail,
    registerPushToken: fail,
    unregisterPushToken: fail,
    onNotification: () => () => undefined,
    shopRepairs: fail,
    shopOrders: fail,
    confirmMaterialItem: fail,
    declineMaterialItem: fail,
    markOrderReady: fail,
    handOverMaterial: fail,
    receiveMaterialReturn: fail,
    workshopShops: fail,
    proposeWorkshop: fail,
    workshop: fail,
    workshopPickup: fail,
    workshopStage: fail,
    workshopDeliver: fail,
    collectCash: fail,
    earnings: fail,
    raiseSos: fail,
    pingLocation: fail,
    requestExtension: fail,
    verification: fail,
    submitIdentity: fail,
    submitSelfie: fail,
    myCrew: fail,
    createCrew: fail,
    inviteMember: fail,
    cancelInvite: fail,
    respondInvite: fail,
    leaveCrew: fail,
    removeMember: fail,
    askMember: fail,
    cancelRequest: fail,
    answerRequest: fail,
    partnerOff: fail,
    returnJob: fail,
  };
}
