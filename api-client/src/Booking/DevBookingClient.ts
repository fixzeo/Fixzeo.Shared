import { isBookableSlot, MIN_BOOKING_PAISE, type CaseStatus, type Trade } from '@fixzeo/shared';

import type { KeyValueStorage, NewHome, Session } from '../Auth/AuthTypes';
import { BookingError, type Booking, type BookingClient, type CatalogService, type HomeSummary } from './BookingTypes';

/** A small slice of the seed rate card (tier-2 prices), enough to try every screen offline. */
const DEV_CATALOG: CatalogService[] = [
  ['tap_repair', 'plumbing', 'quick_fix', 'Tap repair / replace', 'नल रिपेयर / बदलना', 99],
  ['basin_blockage', 'plumbing', 'quick_fix', 'Basin / sink blockage', 'बेसिन / सिंक जाम', 199],
  ['toilet_blockage', 'plumbing', 'quick_fix', 'Toilet blockage', 'टॉयलेट जाम', 299],
  ['plumbing_diagnosis', 'plumbing', 'diagnose_and_fix', 'Plumbing / pressure diagnosis', 'प्लंबिंग / प्रेशर जांच', 249],
  ['ceiling_fan_repair', 'electrical', 'quick_fix', 'Ceiling fan repair', 'छत का पंखा रिपेयर', 149],
  ['switch_socket_replace', 'electrical', 'quick_fix', 'Switch / socket replace', 'स्विच / सॉकेट बदलना', 79],
  ['electrical_health_check', 'electrical', 'diagnose_and_fix', 'Electrical Health Check', 'बिजली हेल्थ चेक', 249],
  ['door_lock_install', 'carpentry', 'quick_fix', 'Door lock install', 'दरवाज़े का ताला लगाना', 199],
  ['shelf_install', 'carpentry', 'quick_fix', 'Shelf install', 'शेल्फ़ लगाना', 149],
  ['grout_refill', 'waterproofing', 'quick_fix', 'Grout re-fill', 'टाइल के जोड़ भरना', 299],
  ['leak_detective_visit', 'waterproofing', 'diagnose_and_fix', 'Leak Detective visit', 'लीक डिटेक्टिव विज़िट', 299],
].map(([code, trade, jobType, en, hi, rupees]) => ({
  id: `dev-${code}`,
  code: code as string,
  trade: trade as Trade,
  jobType: jobType as CatalogService['jobType'],
  name: { en: en as string, hi: hi as string },
  unit: null,
  pricePaise: (rupees as number) * 100,
}));

const OPEN: CaseStatus[] = ['new', 'triaged', 'inspection_booked', 'scheduled'];

/**
 * Development-only bookings, kept in local storage next to the dev auth account.
 * Applies the same rules as book_case() on the server so screens behave the same.
 */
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
    async getCatalog() {
      await wait();
      return DEV_CATALOG;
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

      const lines = b.items.map((i) => ({ input: i, service: DEV_CATALOG.find((s) => s.id === i.serviceId) }));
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
    // Simulated matching for "now" bookings: searching for 8 s, then a demo pro moves along.
    async liveStatus(caseId) {
      const found = (await readBookings()).find((b) => b.id === caseId);
      if (!found || !found.requestedNow) return null;
      const t0 = Date.parse(found.createdAt);
      const elapsed = (Date.now() - t0) / 1000;
      const at = (s: number) => new Date(t0 + s * 1000).toISOString();
      if (found.status === 'cancelled') {
        return { jobId: caseId, status: 'cancelled', searchStartedAt: at(0), prosAlerted: 3, startCode: null, pro: null, times: {} };
      }
      const status = elapsed < 8 ? 'requested' : elapsed < 20 ? 'accepted' : 'en_route';
      return {
        jobId: caseId,
        status,
        searchStartedAt: at(0),
        prosAlerted: elapsed < 8 ? 3 : 3,
        startCode: status === 'requested' ? null : '4821',
        pro: status === 'requested' ? null : { name: 'Ramesh Kumar (demo)', level: 3, jobsDone: 128 },
        times: status === 'requested' ? {} : status === 'accepted' ? { accepted: at(8) } : { accepted: at(8), en_route: at(20) },
      };
    },
  };
}
