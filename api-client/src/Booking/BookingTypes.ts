import type { CaseStatus, CityTier, JobType, Trade } from '@fixzeo/shared';

/** Text in both app languages, as stored in the catalogue. */
export interface LocalText {
  en: string;
  hi: string;
}

export interface CatalogService {
  id: string;
  code: string;
  trade: Trade;
  jobType: JobType;
  name: LocalText;
  unit: LocalText | null;
  /** Labour price for the customer's city tier, integer paise. */
  pricePaise: number;
}

export interface HomeSummary {
  id: string;
  label: string;
  addressLine: string;
  landmark: string | null;
  pincode: string;
  /** Tier used for prices: the home's zone, or the launch zone until zones are matched. */
  cityTier: CityTier;
}

export interface BookingItemInput {
  serviceId: string;
  quantity: number;
}

export interface NewBooking {
  /** Random UUID made by the app, so a retry never books twice. */
  id: string;
  homeId: string;
  trade: Trade;
  items: BookingItemInput[];
  /** ISO instant of the slot start (see @fixzeo/shared slots), or null to book for now. */
  slotStart: string | null;
  description?: string;
}

export interface BookingItem {
  serviceId: string;
  name: LocalText;
  quantity: number;
  unitPricePaise: number;
}

export interface Booking {
  id: string;
  trade: Trade;
  jobType: JobType;
  status: CaseStatus;
  description: string | null;
  slotStart: string | null;
  slotEnd: string | null;
  /** Booked for now: an expert is matched live. */
  requestedNow: boolean;
  /** Null for a diagnosis without a fixed fee: price after the visit. */
  estimatePaise: number | null;
  createdAt: string;
  home: { label: string; addressLine: string } | null;
  items: BookingItem[];
}

export type BookingErrorCode =
  | 'below_minimum'
  | 'invalid_items'
  | 'description_required'
  | 'invalid_slot'
  | 'slot_unavailable'
  | 'home_not_found'
  | 'no_service_area'
  | 'too_many_open'
  | 'cannot_cancel'
  | 'now_unavailable'
  | 'offer_taken'
  | 'invalid_step'
  | 'wrong_code'
  | 'not_found'
  | 'network'
  | 'not_configured'
  | 'unknown';

const SERVER_CODES: readonly BookingErrorCode[] = [
  'below_minimum',
  'invalid_items',
  'description_required',
  'invalid_slot',
  'slot_unavailable',
  'home_not_found',
  'no_service_area',
  'too_many_open',
  'cannot_cancel',
  'now_unavailable',
  'offer_taken',
  'invalid_step',
  'wrong_code',
  'not_found',
];

export class BookingError extends Error {
  readonly code: BookingErrorCode;
  constructor(code: BookingErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'BookingError';
    this.code = code;
  }

  /** Map a server error message (raised by book_case / cancel_case) to a code. */
  static fromServerMessage(message: string): BookingError {
    const code = SERVER_CODES.find((c) => c === message.trim());
    return new BookingError(code ?? 'unknown', message);
  }
}

export function isBookingError(value: unknown): value is BookingError {
  return value instanceof BookingError;
}

/** Bookings of the signed-in customer. Prices are always decided by the server. */
export interface BookingClient {
  getHomes(): Promise<HomeSummary[]>;
  /** Active services with their price for a city tier, in display order. */
  getCatalog(cityTier: CityTier): Promise<CatalogService[]>;
  listBookings(): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking>;
  /** Creates the booking and returns its id. */
  book(booking: NewBooking): Promise<string>;
  cancel(id: string): Promise<void>;
  /** Live job of a booking (matching and the pro's progress), or null if no job yet. Poll it. */
  liveStatus(caseId: string): Promise<LiveStatus | null>;
}

export type JobStatus = 'requested' | 'accepted' | 'en_route' | 'arrived' | 'started' | 'work_done' | 'paid' | 'closed' | 'cancelled' | 'matched';

export interface LiveStatus {
  jobId: string;
  status: JobStatus;
  searchStartedAt: string;
  prosAlerted: number;
  /** 4-digit code the customer gives the pro at the door; shown until work starts. */
  startCode: string | null;
  pro: { name: string; level: number; jobsDone: number } | null;
  times: Partial<Record<'accepted' | 'en_route' | 'arrived' | 'started' | 'work_done', string>>;
}

// ---------------------------------------------------------------------------
// Pro side
// ---------------------------------------------------------------------------

export type ProStatus = 'applied' | 'verifying' | 'training' | 'active' | 'paused' | 'suspended' | 'rejected';

export interface ProProfile {
  status: ProStatus;
  level: number;
  trades: Trade[];
  isOnline: boolean;
}

export interface OfferItem {
  name: LocalText;
  quantity: number;
}

/** An alert: a job a pro can accept until expiresAt. The full address is shown only after accepting. */
export interface JobOffer {
  jobId: string;
  expiresAt: string;
  trade: Trade;
  requestedNow: boolean;
  slotStart: string | null;
  estimatePaise: number | null;
  area: string;
  items: OfferItem[];
}

export interface ProJob {
  jobId: string;
  status: JobStatus;
  trade: Trade;
  requestedNow: boolean;
  slotStart: string | null;
  estimatePaise: number | null;
  description: string | null;
  customerName: string;
  address: string;
  items: OfferItem[];
}

export interface ProClient {
  /** Null when the person has not applied as a pro. */
  getProfile(): Promise<ProProfile | null>;
  apply(fullName: string, trades: Trade[]): Promise<void>;
  setOnline(online: boolean): Promise<void>;
  /** Pending alerts. Poll while online; polling also moves matching along. */
  offers(): Promise<JobOffer[]>;
  accept(jobId: string): Promise<void>;
  decline(jobId: string): Promise<void>;
  jobs(): Promise<ProJob[]>;
  advance(jobId: string, to: 'en_route' | 'arrived' | 'started' | 'work_done', code?: string): Promise<void>;
}

/** Random UUID v4. Uses the platform's crypto when present. */
export function createRandomUuid(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
