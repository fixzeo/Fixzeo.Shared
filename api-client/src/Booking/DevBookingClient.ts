import { isBookableSlot, MIN_BOOKING_PAISE, type CaseStatus, type Trade } from '@fixzeo/shared';

import type { KeyValueStorage, NewHome, Session } from '../Auth/AuthTypes';
import { BookingError, type Booking, type BookingClient, type HomeSummary } from './BookingTypes';
import { getDevCatalog } from './DevCatalog';

const OPEN: CaseStatus[] = ['new', 'triaged', 'inspection_booked', 'scheduled'];

/**
 * Development-only bookings, kept in local storage next to the dev auth account.
 * Applies the same rules as book_case() on the server so screens behave the same.
 */
/** The demo jobs are always one visit with no request for another day. */
const SINGLE_VISIT = { visitNo: 1, nextVisit: null, late: false, extension: null, searchExpired: false } as const;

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
  async function readBookings(): Promise<Booking[]> {
    const raw = await storage.getItem(`fixzeo.devBookings.${await userId()}`);
    return raw ? (JSON.parse(raw) as Booking[]) : [];
  }
  async function writeBookings(list: Booking[]) {
    await storage.setItem(`fixzeo.devBookings.${await userId()}`, JSON.stringify(list));
  }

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
      return readBookings();
    },
    async getBooking(id) {
      await wait();
      const found = (await readBookings()).find((b) => b.id === id);
      if (!found) throw new BookingError('not_found');
      return found;
    },
    async book(b) {
      await wait();
      const list = await readBookings();
      if (list.some((x) => x.id === b.id)) return b.id;
      const home = (await homes()).find((h) => h.id === b.homeId);
      if (!home) throw new BookingError('home_not_found');
      if (list.filter((x) => OPEN.includes(x.status)).length >= 5) throw new BookingError('too_many_open');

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
      if (b.slotStart === null) {
        if (!allQuick) throw new BookingError('now_unavailable');
      } else if (!isBookableSlot(b.slotStart)) {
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
        createdAt: new Date().toISOString(),
        home: { label: home.label, addressLine: home.addressLine },
        items: lines.map((l) => ({
          serviceId: l.service!.id,
          name: l.service!.name,
          quantity: l.input.quantity,
          unitPricePaise: l.service!.pricePaise,
        })),
        quote: null,
      };
      await writeBookings([booking, ...list]);
      return b.id;
    },
    async cancel(id) {
      await wait();
      const list = await readBookings();
      const found = list.find((b) => b.id === id);
      if (!found || !OPEN.includes(found.status)) throw new BookingError('cannot_cancel');
      found.status = 'cancelled';
      await writeBookings(list);
    },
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
    // The demo has no map positions: the tracking card shows its "waiting for location" state.
    respondExtension: () => Promise.reject(new BookingError('not_found')),
    // One demo customer is too few to rank: Home shows its hand-picked list instead.
    mostBookedServices: async () => [],
    nowAvailability: async () => 'available',
    retryNowSearch: async () => undefined,
    moveNowToSlot: () => Promise.reject(new BookingError('not_found')),
    liveLocation: async () => null,
    pinHome: async () => undefined,
    // Simulated matching for "now" bookings: searching for 8 s, then a demo pro moves along.
    async liveStatus(caseId) {
      const found = (await readBookings()).find((b) => b.id === caseId);
      if (!found || !found.requestedNow) return null;
      const t0 = Date.parse(found.createdAt);
      const elapsed = (Date.now() - t0) / 1000;
      const at = (s: number) => new Date(t0 + s * 1000).toISOString();
      if (found.status === 'cancelled') {
        return { jobId: caseId, status: 'cancelled', searchStartedAt: at(0), prosAlerted: 3, startCode: null, pro: null, times: {}, ...SINGLE_VISIT, crew: null, partners: [] };
      }
      const status = elapsed < 8 ? 'requested' : elapsed < 20 ? 'accepted' : 'en_route';
      return {
        jobId: caseId,
        status,
        searchStartedAt: at(0),
        prosAlerted: elapsed < 8 ? 3 : 3,
        startCode: status === 'requested' ? null : '4821',
        pro: status === 'requested' ? null : { name: 'Ramesh Kumar (demo)', level: 3, jobsDone: 128, photoUrl: null, verified: true },
        times: status === 'requested' ? {} : status === 'accepted' ? { accepted: at(8) } : { accepted: at(8), en_route: at(20) },
        ...SINGLE_VISIT,
        crew: status === 'requested' ? null : DEMO_CREW,
        partners:
          status !== 'requested' && found.trade === 'plumbing'
            ? [{ name: 'Suresh Yadav (demo)', level: 2, photoUrl: DEMO_PARTNER_FACE, verified: true }]
            : [],
      };
    },
  };
}
