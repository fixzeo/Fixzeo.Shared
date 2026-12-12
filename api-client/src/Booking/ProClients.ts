import type { SupabaseClient } from '@supabase/supabase-js';
import type { CaseStatus, JobType, Trade } from '@fixzeo/shared';

import type { KeyValueStorage, Session } from '../Auth/AuthTypes';
import { runSupabaseQuery as run } from './SupabaseBookingClient';
import {
  BookingError,
  type CrewMember,
  type CrewRequestForMe,
  type CrewRequestKind,
  type JobOffer,
  type MyCrew,
  type OfferItem,
  type ProClient,
  type ProJob,
  type PhotoFile,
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
  async function photoUrl(path: string | null): Promise<string | null> {
    if (!path) return null;
    const cached = photoLinks.get(path);
    if (cached && cached.until > Date.now()) return cached.url;
    const { data, error } = await supabase.storage.from('pro-photos').createSignedUrl(path, 3600);
    if (error || !data) return null;
    photoLinks.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60 * 1000 });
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
        role: ProJob['role'];
        lead_name: string;
        can_ask: boolean;
        sent_by: { crew_name: string; leader_name: string } | null;
        partners: { pro_id: string; name: string; photo_path: string | null }[] | null;
        requests: { id: string; kind: CrewRequestKind; status: 'pending' | 'declined'; pro_id: string; name: string }[] | null;
      }[];
      return Promise.all((raw ?? []).map<Promise<ProJob>>(async (j) => ({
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
        role: j.role ?? 'lead',
        leadName: j.lead_name,
        canAsk: !!j.can_ask,
        sentBy: j.sent_by ? { crewName: j.sent_by.crew_name, leaderName: j.sent_by.leader_name } : null,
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
          jobs_out: { job_id: string; status: ProJob['status']; trade: Trade; member_name: string; slot_start: string | null; requested_now: boolean }[];
        } | null;
        member_of: { crew_id: string; name: string; leader_name: string } | null;
        invites_for_me: { id: string; crew_name: string; leader_name: string }[];
        requests_for_me: {
          id: string;
          kind: CrewRequestKind;
          leader_name: string;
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
              jobsOut: led.jobs_out.map((j) => ({
                jobId: j.job_id,
                status: j.status,
                trade: j.trade,
                memberName: j.member_name,
                slotStart: j.slot_start,
                requestedNow: j.requested_now,
              })),
            }
          : null,
        memberOf: raw.member_of ? { crewId: raw.member_of.crew_id, name: raw.member_of.name, leaderName: raw.member_of.leader_name } : null,
        invitesForMe: (raw.invites_for_me ?? []).map((i) => ({ id: i.id, crewName: i.crew_name, leaderName: i.leader_name })),
        requestsForMe: (raw.requests_for_me ?? []).map<CrewRequestForMe>((r) => ({
          id: r.id,
          kind: r.kind,
          leaderName: r.leader_name,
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
 * Development-only pro side without a backend: the pro is active and can go online, but no
 * customer exists to send alerts. Use local Supabase to try live matching end to end.
 *
 * Verification works like the real flow: after applying, the pro sends ID details and a selfie.
 * No staff exist in demo mode, so once both are sent the demo passes all four checks and makes
 * the pro active (reload to go online).
 *
 * Teams (no other demo users exist, so the other side is played by the demo):
 *  - Leader: starting a team adds two demo members and one booked demo job. When the leader asks
 *    a member to come along or take the job, Suresh accepts and Imran declines, 4 seconds later.
 *  - Member: a pro without a team sees an invite from a demo team. After joining, the demo leader
 *    asks him to come along on a job, which he can accept or decline.
 */
const DEMO_MEMBERS: { proId: string; name: string; accepts: boolean }[] = [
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
/** The demo job, plus who the leader has asked and who goes. */
interface DevJob {
  job: ProJob;
  requests: DevRequest[];
  /** Member who took the job (it left the leader). */
  transferredTo: string | null;
}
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

  async function readTeam(): Promise<DevTeam> {
    const raw = await storage.getItem(`${await key()}.team`);
    return raw ? (JSON.parse(raw) as DevTeam) : { led: null, member: null, inviteDeclined: false };
  }
  async function writeTeam(team: DevTeam) {
    await storage.setItem(`${await key()}.team`, JSON.stringify(team));
  }
  async function readJob(): Promise<DevJob | null> {
    const raw = await storage.getItem(`${await key()}.demoJob`);
    return raw ? (JSON.parse(raw) as DevJob) : null;
  }
  async function writeJob(job: DevJob | null) {
    if (job) await storage.setItem(`${await key()}.demoJob`, JSON.stringify(job));
    else await storage.removeItem(`${await key()}.demoJob`);
  }
  async function trade(): Promise<Trade> {
    return (await read())?.trades[0] ?? 'electrical';
  }
  function tomorrowAt10() {
    const slot = new Date();
    slot.setDate(slot.getDate() + 1);
    slot.setHours(10, 0, 0, 0);
    return slot.toISOString();
  }
  function demoJob(jobTrade: Trade, role: ProJob['role']): ProJob {
    return {
      jobId: role === 'lead' ? 'dev-crew-job' : 'dev-partner-job',
      status: 'accepted',
      trade: jobTrade,
      jobType: 'quick_fix',
      caseStatus: 'scheduled',
      requestedNow: false,
      slotStart: tomorrowAt10(),
      estimatePaise: role === 'lead' ? 39900 : null,
      description: null,
      customerName: 'Ravi',
      address: 'B-204, Patrika Nagar, Hitech City - 500081',
      items: [{ name: { en: 'Fan repair (demo)', hi: 'पंखा ठीक करना (डेमो)' }, quantity: 1 }],
      quote: null,
      visitNo: 1,
      extension: null,
      handover: null,
      role,
      leadName: role === 'lead' ? 'You' : DEMO_TEAM.leaderName,
      canAsk: role === 'lead',
      sentBy: null,
      partners: [],
      requests: [],
    };
  }
  const newId = () => `dev-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  /** Demo members answer a few seconds after being asked. */
  async function settle(dev: DevJob): Promise<DevJob> {
    let changed = false;
    for (const r of dev.requests) {
      if (r.status !== 'pending' || Date.now() - r.at < ANSWER_AFTER_MS) continue;
      const member = DEMO_MEMBERS.find((m) => m.proId === r.proId);
      changed = true;
      if (!member?.accepts || (r.kind === 'transfer' && dev.job.status !== 'accepted')) {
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
    if (changed) await writeJob(dev);
    return dev;
  }
  async function leaderJob(jobId: string): Promise<DevJob> {
    const dev = await readJob();
    if (!dev || dev.job.jobId !== jobId || dev.job.role !== 'lead' || dev.transferredTo) throw new BookingError('not_found');
    return dev;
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
    async jobs() {
      const stored = await readJob();
      if (!stored) return [];
      const dev = await settle(stored);
      // A job a member took is no longer the leader's.
      if (dev.transferredTo) return [];
      const visible = dev.requests.filter((r) => r.status === 'pending' || r.status === 'declined');
      return [{ ...dev.job, requests: visible.map((r) => ({ id: r.id, kind: r.kind, status: r.status as 'pending' | 'declined', proId: r.proId, name: r.name })) }];
    },
    async advance(jobId, to) {
      const dev = await readJob();
      if (!dev || dev.job.jobId !== jobId || dev.job.role !== 'lead' || dev.transferredTo) throw new BookingError('not_found');
      const steps: Record<string, string> = { accepted: 'en_route', en_route: 'arrived', arrived: 'started', started: 'work_done' };
      if (steps[dev.job.status] !== to) throw new BookingError('invalid_step');
      if (to === 'work_done') {
        await writeJob(null);
        return;
      }
      dev.job.status = to;
      if (to === 'started') dev.job.caseStatus = 'in_progress';
      await writeJob(dev);
    },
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

    async myCrew() {
      const team = await readTeam();
      const jobTrade = await trade();
      const stored = await readJob();
      const dev = stored ? await settle(stored) : null;
      const busyIds = new Set(dev && dev.job.status !== 'accepted' ? dev.job.partners.map((p) => p.proId) : []);
      const requestsForMe: CrewRequestForMe[] =
        team.member?.request.status === 'pending'
          ? [
              {
                id: team.member.request.id,
                kind: 'join',
                leaderName: DEMO_TEAM.leaderName,
                crewName: DEMO_TEAM.name,
                trade: jobTrade,
                jobType: 'quick_fix',
                requestedNow: false,
                slotStart: tomorrowAt10(),
                area: 'Near City Hospital - 500081',
                estimatePaise: null,
                items: [{ name: { en: 'Diwali lights (demo)', hi: 'दिवाली लाइट (डेमो)' }, quantity: 1 }],
              },
            ]
          : [];
      return {
        led: team.led
          ? {
              id: 'dev-crew',
              name: team.led.name,
              members: DEMO_MEMBERS.filter((m) => !team.led?.removed.includes(m.proId)).map((m) => ({
                proId: m.proId,
                name: m.name,
                photoUrl: null,
                trades: [jobTrade],
                level: 2,
                verified: true,
                busy: busyIds.has(m.proId),
              })),
              invites: team.led.invites,
              jobsOut:
                dev?.transferredTo && dev.job.role === 'lead'
                  ? [
                      {
                        jobId: dev.job.jobId,
                        status: dev.job.status,
                        trade: dev.job.trade,
                        memberName: DEMO_MEMBERS.find((m) => m.proId === dev.transferredTo)?.name ?? '',
                        slotStart: dev.job.slotStart,
                        requestedNow: dev.job.requestedNow,
                      },
                    ]
                  : [],
            }
          : null,
        memberOf: team.member ? { crewId: DEMO_TEAM.crewId, name: DEMO_TEAM.name, leaderName: DEMO_TEAM.leaderName } : null,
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
      await writeJob({ job: demoJob(profile.trades[0] ?? 'electrical', 'lead'), requests: [], transferredTo: null });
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
    },
    async leaveCrew() {
      const team = await readTeam();
      if (!team.member) throw new BookingError('not_found');
      await writeTeam({ ...team, member: null, inviteDeclined: true });
      const dev = await readJob();
      if (dev?.job.role === 'partner') await writeJob(null);
    },
    async removeMember(proId) {
      const team = await readTeam();
      if (!team.led || !DEMO_MEMBERS.some((m) => m.proId === proId)) throw new BookingError('not_found');
      team.led.removed.push(proId);
      await writeTeam(team);
      const dev = await readJob();
      if (dev && dev.job.status === 'accepted') {
        dev.job.partners = dev.job.partners.filter((p) => p.proId !== proId);
        dev.requests = dev.requests.filter((r) => r.proId !== proId);
        if (dev.transferredTo === proId) dev.transferredTo = null;
        await writeJob(dev);
      }
    },
    async askMember(jobId, proId, kind) {
      const dev = await leaderJob(jobId);
      const team = await readTeam();
      const member = DEMO_MEMBERS.find((m) => m.proId === proId && !team.led?.removed.includes(m.proId));
      if (!member) throw new BookingError('not_in_crew');
      if (kind === 'transfer' && dev.job.status !== 'accepted') throw new BookingError('invalid_step');
      if (dev.job.partners.some((p) => p.proId === proId)) throw new BookingError('already_on_job');
      if (kind === 'join' && dev.job.partners.length + dev.requests.filter((r) => r.kind === 'join' && r.status === 'pending').length >= 3) {
        throw new BookingError('too_many_partners');
      }
      dev.requests = dev.requests.filter((r) => r.proId !== proId && !(kind === 'transfer' && r.kind === 'transfer' && r.status === 'pending'));
      dev.requests.push({ id: newId(), proId, name: member.name, kind, status: 'pending', at: Date.now() });
      await writeJob(dev);
    },
    async cancelRequest(requestId) {
      const dev = await readJob();
      if (!dev) throw new BookingError('not_found');
      dev.requests = dev.requests.filter((r) => r.id !== requestId);
      await writeJob(dev);
    },
    async answerRequest(requestId, accept) {
      const team = await readTeam();
      if (!team.member || team.member.request.id !== requestId || team.member.request.status !== 'pending') {
        throw new BookingError('not_found');
      }
      team.member.request.status = accept ? 'accepted' : 'declined';
      await writeTeam(team);
      if (accept) {
        const job = demoJob(await trade(), 'partner');
        job.items = [{ name: { en: 'Diwali lights (demo)', hi: 'दिवाली लाइट (डेमो)' }, quantity: 1 }];
        await writeJob({ job, requests: [], transferredTo: null });
      }
    },
    async partnerOff(jobId, proId) {
      const dev = await readJob();
      if (!dev || dev.job.jobId !== jobId) throw new BookingError('not_found');
      if (dev.job.role === 'partner') {
        await writeJob(null);
        return;
      }
      dev.job.partners = dev.job.partners.filter((p) => p.proId !== proId);
      await writeJob(dev);
    },
    returnJob: () => Promise.reject(new BookingError('not_found')),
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
