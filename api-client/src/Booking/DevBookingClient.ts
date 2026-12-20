import { CUSTOMER_SLOT_DAYS_AHEAD, getBookableSlotDays, isBookableSlot, MAX_PRIORITY_PAISE, MIN_BOOKING_PAISE, type CaseStatus, type Trade } from '@fixzeo/shared';

import type { KeyValueStorage, NewHome, Session } from '../Auth/AuthTypes';
import { BookingError, type Booking, type BookingClient, type HomeSummary, type JobStatus, type LiveStatus } from './BookingTypes';
import { DEV_APPLIANCE_FAULTS } from './DevApplianceFaults';
import { checkApplianceInput, DEV_APPLIANCE_TYPES, getDevCatalog } from './DevCatalog';

const OPEN: CaseStatus[] = ['new', 'triaged', 'inspection_booked', 'scheduled'];

/**
 * Development-only bookings, kept in local storage next to the dev auth account.
 * Applies the same rules as book_case() on the server so screens behave the same.
 */
/**
 * Instant ("now") bookings play a whole demo job, seconds after booking:
 *  - searching 0-8 s, accepted 8-20 s, on the way 20-40 s (the expert moves on the map),
 *    arrived 40-55 s, work started 55-75 s, work done from 75 s (the booking is then completed);
 *  - plumbing: a team member comes along, and 10 s after work starts the expert asks for another
 *    day. Approving books visit 2 for that day; declining lets the work finish 10 s later;
 *  - carpentry: nobody accepts. After 8 s the search runs out; "Search again" finds nobody and
 *    "Move to a time slot" books the same job for a slot;
 *  - furniture assembly: "now" is not offered (no expert nearby).
 */
const AT = { accepted: 8, en_route: 20, arrived: 40, started: 55, extension: 65, work_done: 75 } as const;
const AFTER_DECLINE_S = 10;
const DEMO_START_CODE = '4821';
const NO_EXPERT_TRADE: Trade = 'carpentry';
const NOT_NOW_TRADE: Trade = 'furniture_assembly';
/** Demo home in Madhapur, Hyderabad, and where the expert sets off from (about 3 km away). */
const DEMO_HOME = { lat: 17.4483, lng: 78.3915 };
const DEMO_START = { lat: 17.4691, lng: 78.3712 };

/** A stored demo booking: the booking plus the customer's answer to a request for another day. */
type DevBooking = Booking & { demoExtension?: { approved: boolean; at: string; slotStart: string } };

/** Demo team: on "now" plumbing bookings the expert brings a team member along. */
const DEMO_CREW = { name: 'Ramesh Repairs (demo)', leaderName: 'Ramesh Kumar' };
// A simple drawn face (base64: React Native Web's Image does not show plain-text SVG data URLs).
const DEMO_PARTNER_FACE =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjZGZlN2YzIi8+PGNpcmNsZSBjeD0iMzIiIGN5PSIyNSIgcj0iMTIiIGZpbGw9IiNiOThhNmEiLz48cGF0aCBkPSJNMTAgNjRjMi0xNCAxMS0yMSAyMi0yMXMyMCA3IDIyIDIxeiIgZmlsbD0iIzJmNWZhOCIvPjwvc3ZnPg==';

export function createDevBookingClient({
  storage,
  latencyMs = 400,
}: {
  storage: KeyValueStorage;
  latencyMs?: number;
}): BookingClient {
  const wait = () => new Promise<void>((r) => setTimeout(r, latencyMs));

  async function userId() {
    const raw = await storage.getItem('fixzeo.session');
    const session = raw ? (JSON.parse(raw) as Session) : null;
    if (!session) throw new BookingError('unknown', 'Not signed in');
    return session.userId;
  }
  async function homes(): Promise<HomeSummary[]> {
    const raw = await storage.getItem(`fixzeo.devAccount.${await userId()}`);
    const list = raw ? ((JSON.parse(raw) as { homes?: NewHome[] }).homes ?? []) : [];
    return list.map((h, i) => ({
      id: `dev-home-${i}`,
      label: h.label,
      addressLine: h.addressLine,
      landmark: h.landmark ?? null,
      pincode: h.pincode,
      cityTier: 2,
    }));
  }
  /** Stored bookings, with "now" bookings moved along their demo job (as advance_job does on the server). */
  async function readBookings(): Promise<DevBooking[]> {
    const raw = await storage.getItem(`fixzeo.devBookings.${await userId()}`);
    const list = raw ? (JSON.parse(raw) as DevBooking[]) : [];
    let changed = false;
    for (const b of list) {
      const next = caseStatusFor(b);
      if (next && next !== b.status) {
        b.status = next;
        changed = true;
      }
    }
    if (changed) await writeBookings(list);
    return list;
  }
  async function writeBookings(list: DevBooking[]) {
    await storage.setItem(`fixzeo.devBookings.${await userId()}`, JSON.stringify(list));
  }
  const strip = ({ demoExtension: _, ...b }: DevBooking): Booking => b;

  return {
    async getHomes() {
      await wait();
      return homes();
    },
    async getCatalog(cityTier) {
      await wait();
      return getDevCatalog(cityTier);
    },
    async listBookings() {
      await wait();
      return (await readBookings()).map(strip);
    },
    async getBooking(id) {
      await wait();
      const found = (await readBookings()).find((b) => b.id === id);
      if (!found) throw new BookingError('not_found');
      return strip(found);
    },
    async book(b) {
      await wait();
      const list = await readBookings();
      if (list.some((x) => x.id === b.id)) return b.id;
      const home = (await homes()).find((h) => h.id === b.homeId);
      if (!home) throw new BookingError('home_not_found');
      if (list.filter((x) => OPEN.includes(x.status)).length >= 5) throw new BookingError('too_many_open');

      if (b.appliances?.length) {
        if (b.trade !== 'appliances' || b.items.length > 0 || !checkApplianceInput(b.appliances)) throw new BookingError('invalid_appliances');
        if (b.slotStart === null) throw new BookingError('now_unavailable');
        if (!isBookableSlot(b.slotStart, new Date(), CUSTOMER_SLOT_DAYS_AHEAD)) throw new BookingError('slot_unavailable');
        const named = b.appliances.map((a) => {
          const faultName = DEV_APPLIANCE_FAULTS.find((f) => f[1] === a.fault)![2];
          const note = a.problem.trim();
          return { ...a, name: DEV_APPLIANCE_TYPES.find((t) => t.code === a.type)!.name, problem: `${faultName}${note ? ` - ${note}` : ''}`.slice(0, 300) };
        });
        const booking: Booking = {
          id: b.id,
          trade: 'appliances',
          jobType: 'diagnose_and_fix',
          status: 'new',
          description: named
            .map((a) => `${a.name.en}${a.brand || a.ageYears !== null ? ` (${[a.brand, a.ageYears !== null ? `${a.ageYears} yrs` : null].filter(Boolean).join(', ')})` : ''}: ${a.problem}`)
            .join('\n'),
          slotStart: b.slotStart,
          slotEnd: new Date(Date.parse(b.slotStart) + 2 * 60 * 60 * 1000).toISOString(),
          requestedNow: false,
          estimatePaise: 9900,
          priorityPaise: 0,
          createdAt: new Date().toISOString(),
          home: { label: home.label, addressLine: home.addressLine },
          items: [{ serviceId: 'dev-ap-inspection', name: { en: 'Appliance inspection visit', hi: 'उपकरण जांच विज़िट' }, quantity: 1, unitPricePaise: 9900 }],
          quote: null,
          adviceOnly: false,
          adviceNote: null,
          payment: null,
          rating: null,
          claims: [],
          photos: [],
          appliances: named.map((a) => ({ type: a.type, name: a.name, brand: a.brand, ageYears: a.ageYears, problem: a.problem })),
        };
        await writeBookings([booking, ...list]);
        return b.id;
      }

      const lines = b.items.map((i) => ({ input: i, service: getDevCatalog(2).find((s) => s.id === i.serviceId) }));
      const ids = new Set(b.items.map((i) => i.serviceId));
      if (
        b.items.length > 10 ||
        ids.size !== b.items.length ||
        lines.some((l) => !l.service || l.service.trade !== b.trade || l.input.quantity < 1 || l.input.quantity > 10)
      ) {
        throw new BookingError('invalid_items');
      }
      const total = lines.reduce((sum, l) => sum + l.service!.pricePaise * l.input.quantity, 0);
      const allQuick = lines.length > 0 && lines.every((l) => l.service!.jobType === 'quick_fix');
      const diagnosis =
        lines.length === 0 ||
        (lines.length === 1 && lines[0]!.service!.jobType === 'diagnose_and_fix' && lines[0]!.input.quantity === 1);
      if (!allQuick && !diagnosis) throw new BookingError('invalid_items');
      if (allQuick && total < MIN_BOOKING_PAISE) throw new BookingError('below_minimum');
      const description = b.description?.trim() || null;
      if (diagnosis && (!description || description.length < 10)) throw new BookingError('description_required');
      if (b.slotStart !== null && !isBookableSlot(b.slotStart, new Date(), CUSTOMER_SLOT_DAYS_AHEAD)) {
        throw new BookingError('slot_unavailable');
      }

      const booking: Booking = {
        id: b.id,
        trade: b.trade,
        jobType: allQuick ? 'quick_fix' : 'diagnose_and_fix',
        status: 'new',
        description,
        slotStart: b.slotStart,
        slotEnd: b.slotStart ? new Date(Date.parse(b.slotStart) + 2 * 60 * 60 * 1000).toISOString() : null,
        requestedNow: b.slotStart === null,
        estimatePaise: lines.length ? total : null,
        priorityPaise: 0,
        createdAt: new Date().toISOString(),
        home: { label: home.label, addressLine: home.addressLine },
        items: lines.map((l) => ({
          serviceId: l.service!.id,
          name: l.service!.name,
          quantity: l.input.quantity,
          unitPricePaise: l.service!.pricePaise,
        })),
        quote: null,
        adviceOnly: false,
        adviceNote: null,
        payment: null,
        rating: null,
        claims: [],
        photos: [],
        appliances: [],
      };
      await writeBookings([booking, ...list]);
      return b.id;
    },
    async applianceTypes() {
      await wait();
      return DEV_APPLIANCE_TYPES;
    },
    async applianceCoverage() {
      await wait();
      return DEV_APPLIANCE_TYPES.map((t) => t.code);
    },
    // The workshop flow is not simulated in the demo: it needs the real server (codes, photos and shops).
    async workshop() {
      await wait();
      return null;
    },
    async respondWorkshop() {
      await wait();
      throw new BookingError('not_found');
    },
    async cancel(id) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === id);
      if (!found || !OPEN.includes(found.status)) throw new BookingError('cannot_cancel');
      found.status = 'cancelled';
      await writeBookings(list);
    },
    // Materials from partner shops need the real server.
    async caseMaterials() {
      return null;
    },
    async materialEstimate() {
      return { basis: 'estimated' as const, materials: [], estimatedPaise: 0, complete: true };
    },
    decideMaterial: () => Promise.reject(new BookingError('not_configured')),
    // Direct Service materials and the shared bill need the real server.
    materialOptions: async () => [],
    approveMaterials: () => Promise.reject(new BookingError('not_configured')),
    approveLocalMaterial: () => Promise.reject(new BookingError('not_configured')),
    flagLocalPurchase: () => Promise.reject(new BookingError('not_configured')),
    materialReceiptUrl: async () => null,
    productPhotoUrl: () => '',
    registerPushToken: async () => undefined,
    unregisterPushToken: async () => undefined,
    // The in-memory client has no server to raise alerts, so the inbox is always empty.
    notifications: async () => [],
    notificationCounts: async () => ({ unread: 0, offers: 0, shopOrders: {}, shopRepairs: {} }),
    markNotificationsRead: async () => 0,
    onNotification: () => () => undefined,
    pendingApprovals: async () => [],
    jobBill: () => Promise.reject(new BookingError('not_configured')),
    // Same rules as respond_quote(): only a waiting quote can be decided.
    async respondQuote(caseId, approve) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === caseId);
      if (!found) throw new BookingError('not_found');
      if (found.status !== 'quoted' || !found.quote) throw new BookingError('invalid_step');
      const decidedAt = new Date().toISOString();
      found.quote = { ...found.quote, decidedAt };
      if (approve) {
        found.status = 'approved';
        found.estimatePaise = found.quote.totalPaise;
      } else {
        found.status = 'closed';
        found.estimatePaise = found.items.reduce((sum, i) => sum + i.unitPricePaise * i.quantity, 0);
      }
      await writeBookings(list);
    },
    // No safety team without a backend: the demo booking accepts the press so the screens can be tried.
    async raiseSos(jobId) {
      await wait();
      if (!(await readBookings()).some((b) => b.id === jobId)) throw new BookingError('sos_not_live');
      return `sos-${jobId}`;
    },
    async respondExtension(extensionId, approve) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => `ext-${b.id}` === extensionId);
      const stage = found ? demoJob(found) : null;
      if (!found || !stage?.extension) throw new BookingError('not_found');
      found.demoExtension = { approved: approve, at: new Date().toISOString(), slotStart: stage.extension.slotStart };
      await writeBookings(list);
    },
    // One demo customer is too few to rank: Home shows its hand-picked list instead.
    mostBookedServices: async () => [],
    nowAvailability: async (_homeId, trade) => (trade === NOT_NOW_TRADE ? 'no_expert_nearby' : 'available'),
    // Today only, as on the server; the demo treats every slot as covered.
    slotAvailability: async () => {
      const today = getBookableSlotDays(new Date(), 0)[0];
      return (today?.slots ?? []).map((s) => ({ start: s.start, date: today!.date, hour: s.startHour, available: s.available }));
    },
    async retryNowSearch(caseId) {
      await wait();
      const found = (await readBookings()).find((b) => b.id === caseId);
      if (!found || !found.requestedNow || found.status === 'cancelled') throw new BookingError('not_found');
      throw new BookingError('no_expert_nearby');
    },
    async addPriority(caseId, paise) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === caseId);
      if (!found || !found.requestedNow || !OPEN.includes(found.status)) throw new BookingError('not_found');
      if (paise <= found.priorityPaise || paise > MAX_PRIORITY_PAISE || paise % 100 !== 0) throw new BookingError('invalid_amount');
      // As add_priority(): nobody is free in the demo's no-expert trade, so the search cannot be raised.
      if (found.trade === NOT_NOW_TRADE) throw new BookingError('no_expert_nearby');
      found.priorityPaise = paise;
      await writeBookings(list);
    },
    async moveNowToSlot(caseId, slotStart) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === caseId);
      if (!found || !found.requestedNow || !OPEN.includes(found.status)) throw new BookingError('not_found');
      if (!isBookableSlot(slotStart, new Date(), CUSTOMER_SLOT_DAYS_AHEAD)) throw new BookingError('slot_unavailable');
      found.requestedNow = false;
      found.slotStart = slotStart;
      found.slotEnd = new Date(Date.parse(slotStart) + 2 * 60 * 60 * 1000).toISOString();
      // As move_now_to_slot(): the case stays open (status unchanged) until an expert takes the new time.
      await writeBookings(list);
    },
    async liveLocation(jobId) {
      const found = (await readBookings()).find((b) => b.id === jobId);
      const stage = found ? demoJob(found) : null;
      if (!stage) return null;
      // The expert moves from the start point to the home while on the way.
      const t = Math.min(1, Math.max(0, (elapsedS(found!) - AT.en_route) / (AT.arrived - AT.en_route)));
      const expert =
        stage.status === 'en_route'
          ? {
              lat: DEMO_START.lat + (DEMO_HOME.lat - DEMO_START.lat) * t,
              lng: DEMO_START.lng + (DEMO_HOME.lng - DEMO_START.lng) * t,
              at: new Date().toISOString(),
            }
          : null;
      return { jobStatus: stage.status, homeId: 'dev-home-0', home: DEMO_HOME, expert };
    },
    pinHome: async () => undefined,
    // Same rules as rate_job(): finished work only, one rating, known tags.
    async rateJob(caseId, stars, tags, comment) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === caseId);
      if (!found) throw new BookingError('not_found');
      if (found.status !== 'completed' && found.status !== 'closed') throw new BookingError('invalid_step');
      if (!Number.isInteger(stars) || stars < 1 || stars > 5 || tags.length > 4) throw new BookingError('invalid_rating');
      if (found.rating) throw new BookingError('already_rated');
      found.rating = { stars, tags, comment: comment?.trim() || null };
      await writeBookings(list);
    },
    // Same rules as report_problem(): finished work (not advice only), a real description, one open claim.
    async reportProblem(caseId, description) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === caseId);
      if (!found) throw new BookingError('not_found');
      if (found.status !== 'completed' || found.adviceOnly) throw new BookingError('invalid_step');
      const text = description.trim();
      if (text.length < 10 || text.length > 500) throw new BookingError('invalid_claim');
      if (found.claims.some((c) => c.status === 'open' || c.status === 'in_progress')) throw new BookingError('claim_open');
      const claim = { id: `claim-${found.id}-${found.claims.length + 1}`, status: 'open' as const, description: text, resolutionNote: null, createdAt: new Date().toISOString() };
      found.claims = [claim, ...found.claims];
      await writeBookings(list);
      return claim.id;
    },
    // The demo keeps the picked photos as they are (no storage), up to 4, so the screens can be tried.
    async attachPhotos(caseId, photos) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === caseId);
      if (!found) throw new BookingError('not_found');
      if (found.photos.length + photos.length > 4) throw new BookingError('invalid_photos');
      found.photos = [...found.photos, ...photos.map((p) => ({ url: p.photo.uri, kind: p.kind }))];
      await writeBookings(list);
    },
    // No other experts exist in the demo: nobody can be asked first.
    offerToPreferredPro: async () => false,
    async liveStatus(caseId) {
      const found = (await readBookings()).find((b) => b.id === caseId);
      return found ? demoJob(found) : null;
    },
  };
}

function elapsedS(b: Booking): number {
  return (Date.now() - Date.parse(b.createdAt)) / 1000;
}

/** First bookable slot tomorrow or later, for the demo request for another day. */
function nextDaySlot(): string {
  const today = new Date().toDateString();
  for (const day of getBookableSlotDays(new Date(), CUSTOMER_SLOT_DAYS_AHEAD)) {
    const slot = day.slots.find((s) => s.available && new Date(s.start).toDateString() !== today);
    if (slot) return slot.start;
  }
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
}

/** Where the demo job of a "now" booking is, or null for other bookings. */
function demoJob(b: DevBooking): LiveStatus | null {
  if (!b.requestedNow) return null;
  const t0 = Date.parse(b.createdAt);
  const at = (s: number) => new Date(t0 + s * 1000).toISOString();
  const elapsed = elapsedS(b);
  const base = {
    jobId: b.id,
    searchStartedAt: at(0),
    prosAlerted: 3,
    visitNo: 1,
    nextVisit: null,
    late: false,
    extension: null,
    searchExpired: false,
    crew: null,
    partners: [],
    bringing: [],
  };
  if (b.status === 'cancelled') return { ...base, status: 'cancelled', startCode: null, pro: null, times: {} };
  if (b.trade === NO_EXPERT_TRADE || elapsed < AT.accepted) {
    return { ...base, status: 'requested', startCode: null, pro: null, times: {}, searchExpired: elapsed >= AT.accepted };
  }

  const ext = b.trade === 'plumbing' ? b.demoExtension : undefined;
  const doneAt = ext && !ext.approved ? (Date.parse(ext.at) - t0) / 1000 + AFTER_DECLINE_S : AT.work_done;
  const asking = b.trade === 'plumbing' && !ext;
  const steps: [keyof LiveStatus['times'], number][] = [
    ['accepted', AT.accepted],
    ['en_route', AT.en_route],
    ['arrived', AT.arrived],
    ['started', AT.started],
  ];
  if (!asking) steps.push(['work_done', doneAt]);
  const reached = steps.filter(([, s]) => elapsed >= s);
  let status: JobStatus = reached[reached.length - 1]![0];
  const times: LiveStatus['times'] = {};
  for (const [step, s] of reached) times[step] = at(s);

  const job: LiveStatus = {
    ...base,
    status,
    // The demo electrician brings a capacitor, shown until he arrives.
    bringing:
      (status === 'accepted' || status === 'en_route') && b.trade === 'electrical'
        ? [{ partId: 'dev-p-capacitor', name: { en: 'Fan capacitor', hi: 'पंखे का कैपेसिटर' }, quantity: 1, pricePaise: 6000 }]
        : [],
    startCode: status === 'started' || status === 'work_done' ? null : DEMO_START_CODE,
    pro: { id: 'dev-ramesh', name: 'Ramesh Kumar (demo)', level: 3, jobsDone: 128, photoUrl: null, verified: true, ratingAvg: 4.8, ratingCount: 56 },
    times,
    crew: DEMO_CREW,
    partners: b.trade === 'plumbing' ? [{ name: 'Suresh Yadav (demo)', level: 2, photoUrl: DEMO_PARTNER_FACE, verified: true }] : [],
  };
  if (asking && status === 'started' && elapsed >= AT.extension) {
    const slotStart = nextDaySlot();
    job.extension = {
      id: `ext-${b.id}`,
      reason: 'waiting_for_material',
      done: 'Old pipe under the basin removed; leak stopped for now.',
      left: 'Fit the new pipe and trap once the part arrives.',
      slotStart,
      slotEnd: new Date(Date.parse(slotStart) + 2 * 60 * 60 * 1000).toISOString(),
    };
  }
  if (ext?.approved) {
    // Visit 2 is booked for the agreed day: the expert comes again then.
    status = 'accepted';
    return {
      ...job,
      status,
      startCode: DEMO_START_CODE,
      times: {},
      visitNo: 2,
      nextVisit: { start: ext.slotStart, end: new Date(Date.parse(ext.slotStart) + 2 * 60 * 60 * 1000).toISOString() },
    };
  }
  return job;
}

/** The case status the server would show for a booking's demo job (started -> in progress, done -> completed). */
function caseStatusFor(b: DevBooking): CaseStatus | null {
  const job = demoJob(b);
  if (!job) return null;
  if (job.status === 'work_done') return 'completed';
  if (job.status === 'started' || job.visitNo > 1) return 'in_progress';
  // accept_offer() moves the case to "scheduled" (Expert assigned) once an expert takes it.
  if (job.status !== 'requested' && (b.status === 'new' || b.status === 'triaged')) return 'scheduled';
  return null;
}
