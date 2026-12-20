import type { CaseStatus, CityTier, JobType, Trade } from '@fixzeo/shared';

import type { GeoPoint } from './Geo';

/** Catalogue text by app language. Languages without their own text (Telugu, for now) show English. */
export interface LocalText {
  en: string;
  hi: string;
  te?: string;
}

export interface CatalogService {
  id: string;
  code: string;
  trade: Trade;
  jobType: JobType;
  name: LocalText;
  unit: LocalText | null;
  /** What the expert does (after-inspection services and inspection visits). */
  description: LocalText | null;
  /** The group inside the trade ("Fans", "After inspection", ...), or null for older services. */
  category: ServiceCategory | null;
  /** Labour price for the customer's city tier, integer paise. */
  pricePaise: number;
  /** A long job: the customer books a survey visit and the price comes from the expert's quote. */
  surveyFirst: boolean;
  /** For an appliance fault: the appliance type it belongs to, otherwise null. */
  applianceType: string | null;
}

export interface ServiceCategory {
  code: string;
  name: LocalText;
  sortOrder: number;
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

/** One appliance on a booking: what it is, its brand and age, and what is wrong. */
export interface ApplianceInput {
  /** An appliance type code (see BookingClient.applianceTypes). */
  type: string;
  brand: string | null;
  ageYears: number | null;
  /** The code of the fault chosen for this appliance (a catalogue service with this applianceType). */
  fault: string;
  /** An optional note on top of the fault; may be empty. */
  problem: string;
}

export interface BookingAppliance {
  type: string;
  name: LocalText;
  brand: string | null;
  ageYears: number | null;
  problem: string;
}

export interface ApplianceType {
  code: string;
  name: LocalText;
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
  /** Appliance bookings (trade 'appliances'): one to five appliances; items stay empty and the visit is an inspection. */
  appliances?: ApplianceInput[];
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
  /** Extra the customer added to get an instant expert faster (0 if none). All of it goes to the expert, and it is billed with the job. */
  priorityPaise: number;
  createdAt: string;
  home: { label: string; addressLine: string } | null;
  items: BookingItem[];
  /** The expert's quote after an inspection visit, or null before one is sent. */
  quote: Quote | null;
  /** The visit ended with advice only: no work, only the visit fee. The expert's words are in adviceNote. */
  adviceOnly: boolean;
  adviceNote: string | null;
  /** The bill as paid (cash for now), or null while it is unpaid. */
  payment: BookingPayment | null;
  /** The customer's rating of the expert, or null before one. */
  rating: JobRating | null;
  /** "Report a problem" claims on this booking, newest first. */
  claims: WarrantyClaim[];
  /** Photos the customer added (short-lived links). Only filled by getBooking, not by listBookings. */
  photos: CasePhoto[];
  /** The appliances on an appliance booking (empty for other trades). */
  appliances: BookingAppliance[];
}

export type CasePhotoKind = 'problem' | 'model_sticker';

export interface CasePhoto {
  url: string;
  kind: CasePhotoKind;
}

/** A photo just taken or picked on the device, with what it shows. */
export interface CasePhotoInput {
  photo: PhotoFile;
  kind: CasePhotoKind;
}

/** A part the expert says he is bringing: a hint at the list price, never a bill. */
export interface BringingLine {
  partId: string;
  name: LocalText;
  quantity: number;
  pricePaise: number | null;
}

/** Priced work the expert proposes after inspecting. Approving it waives the visit fee. */
export interface Quote {
  items: BookingItem[];
  /** Parts on the quote, priced from the parts list. */
  parts: QuotePartLine[];
  /** The part of totalPaise that is parts (the rest is labour). */
  partsTotalPaise: number;
  totalPaise: number;
  note: string | null;
  quotedAt: string;
  /** When the customer approved or declined; null while waiting. */
  decidedAt: string | null;
}

export interface QuotePartLine {
  partId: string;
  name: LocalText;
  quantity: number;
  unitPricePaise: number;
}

export interface BookingPayment {
  status: 'created' | 'captured' | 'held' | 'released' | 'refunded' | 'disputed';
  method: 'cash' | 'online';
  totalPaise: number;
  collectedAt: string | null;
}

/** What a customer can say about an expert; the first five go with 4-5 stars, the rest with fewer. */
export const GOOD_RATING_TAGS = ['on_time', 'polite', 'clean_work', 'explained_well', 'fair_price'] as const;
export const BAD_RATING_TAGS = ['late', 'rude', 'messy', 'overcharged'] as const;
export type RatingTag = (typeof GOOD_RATING_TAGS)[number] | (typeof BAD_RATING_TAGS)[number];

export interface JobRating {
  stars: number;
  tags: string[];
  comment: string | null;
}

export type ClaimStatus = 'open' | 'in_progress' | 'resolved' | 'rejected';

/** "Report a problem": the customer says finished work failed inside its guarantee. */
export interface WarrantyClaim {
  id: string;
  status: ClaimStatus;
  description: string;
  resolutionNote: string | null;
  createdAt: string;
}

/** Where an appliance taken to a workshop is: proposed and approved by the customer, then the steps at the shop. */
export type WorkshopStatus = 'proposed' | 'approved' | 'picked_up' | 'at_shop' | 'diagnosed' | 'repairing' | 'ready' | 'delivered';

export interface WorkshopShop {
  name: string;
  address: string;
  phone: string;
  hours: string | null;
}

/** One recorded step with its photos (links that expire, made when the order is read). */
export interface WorkshopEvent {
  stage: WorkshopStatus;
  photoUrls: string[];
  note: string | null;
  at: string;
}

export interface WorkshopOrder {
  id: string;
  caseId: string;
  status: WorkshopStatus;
  declaredValuePaise: number;
  promisedDays: number;
  /** The time limit at the shop, in hours (6 for small appliances, 24 for large ones). */
  promisedHours: number;
  /** The promised date, once the customer has approved. */
  dueAt: string | null;
  overdue: boolean;
  /** Only the customer sees the codes: the handover code once approved, the delivery code once ready. */
  pickupCode: string | null;
  deliveryCode: string | null;
  shop: WorkshopShop;
  events: WorkshopEvent[];
}

/** A shop the expert may take a job to. */
export interface WorkshopShopOption {
  id: string;
  name: string;
  address: string;
  phone: string;
  hours: string | null;
  valueCapPaise: number;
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
  | 'invalid_amount'
  | 'wrong_code'
  | 'not_found'
  | 'price_out_of_range'
  | 'quote_not_approved'
  | 'job_on_hold'
  | 'sos_open'
  | 'sos_not_live'
  | 'invalid_location'
  | 'invalid_extension'
  | 'pro_busy_in_slot'
  | 'multi_day_limit'
  | 'too_many_visits'
  | 'extension_expired'
  | 'too_early'
  | 'no_expert_nearby'
  | 'consent_required'
  | 'invalid_document'
  | 'invalid_last4'
  | 'check_already_passed'
  | 'photo_not_found'
  | 'not_active'
  | 'crew_exists'
  | 'in_a_crew'
  | 'not_a_leader'
  | 'invalid_name'
  | 'invalid_phone'
  | 'own_phone'
  | 'already_member'
  | 'too_many_invites'
  | 'not_a_pro'
  | 'not_in_crew'
  | 'not_verified'
  | 'person_busy'
  | 'too_many_partners'
  | 'job_was_given'
  | 'already_on_job'
  | 'wrong_trade'
  | 'invalid_photos'
  | 'invalid_shop'
  | 'invalid_appliances'
  | 'link_exists'
  | 'too_many_shops'
  | 'duplicate_shop'
  | 'workshop_needs_appliances'
  | 'documents_missing'
  | 'details_missing'
  | 'owner_pending'
  | 'not_owner'
  | 'materials_open'
  | 'materials_pending'
  | 'material_declined'
  | 'confirm_product'
  | 'product_not_suitable'
  | 'product_exists'
  | 'invalid_product'
  | 'registered_shop_available'
  | 'invalid_receipt'
  | 'shop_closed'
  | 'shop_not_eligible'
  | 'own_shop_not_allowed'
  | 'invalid_token'
  | 'invalid_price'
  | 'invalid_stock'
  | 'invalid_part'
  | 'part_exists'
  | 'too_many_proposals'
  | 'invalid_qty'
  | 'out_of_stock'
  | 'approval_needed'
  | 'price_changed'
  | 'duplicate_part'
  | 'slot_full'
  | 'count_mismatch'
  | 'shop_not_ok'
  | 'value_too_high'
  | 'invalid_order'
  | 'photos_needed'
  | 'workshop_open'
  | 'invalid_rating'
  | 'already_rated'
  | 'invalid_claim'
  | 'guarantee_expired'
  | 'claim_open'
  | 'not_allowed_for_quick_fix'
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
  'invalid_amount',
  'wrong_code',
  'not_found',
  'price_out_of_range',
  'quote_not_approved',
  'job_on_hold',
  'sos_open',
  'sos_not_live',
  'invalid_location',
  'invalid_extension',
  'pro_busy_in_slot',
  'multi_day_limit',
  'too_many_visits',
  'extension_expired',
  'too_early',
  'no_expert_nearby',
  'consent_required',
  'invalid_document',
  'invalid_last4',
  'check_already_passed',
  'photo_not_found',
  'not_active',
  'crew_exists',
  'in_a_crew',
  'not_a_leader',
  'invalid_name',
  'invalid_phone',
  'own_phone',
  'already_member',
  'too_many_invites',
  'not_a_pro',
  'not_in_crew',
  'not_verified',
  'person_busy',
  'too_many_partners',
  'job_was_given',
  'already_on_job',
  'wrong_trade',
  'invalid_photos',
  'invalid_shop',
  'invalid_appliances',
  'link_exists',
  'too_many_shops',
  'duplicate_shop',
  'workshop_needs_appliances',
  'documents_missing',
  'details_missing',
  'owner_pending',
  'not_owner',
  'materials_open',
  'materials_pending',
  'material_declined',
  'confirm_product',
  'product_not_suitable',
  'product_exists',
  'invalid_product',
  'registered_shop_available',
  'invalid_receipt',
  'shop_closed',
  'shop_not_eligible',
  'own_shop_not_allowed',
  'invalid_token',
  'invalid_price',
  'invalid_stock',
  'invalid_part',
  'part_exists',
  'too_many_proposals',
  'invalid_qty',
  'out_of_stock',
  'approval_needed',
  'price_changed',
  'duplicate_part',
  'slot_full',
  'count_mismatch',
  'shop_not_ok',
  'value_too_high',
  'invalid_order',
  'photos_needed',
  'workshop_open',
  'invalid_rating',
  'already_rated',
  'invalid_claim',
  'guarantee_expired',
  'claim_open',
  'not_allowed_for_quick_fix',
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
  /** Ids of the services booked most in the last 30 days, most booked first (at most 8). */
  mostBookedServices(): Promise<string[]>;
  /** Can an expert come now to this home? (Instant Quick Fix only.) */
  nowAvailability(homeId: string, trade: Trade): Promise<NowAvailability>;
  /** The slots a Direct Service can be booked for (today only), each marked available only where experts really cover it. */
  slotAvailability(homeId: string, trade: Trade): Promise<SlotAvailability[]>;
  /** After the search ran out: look again. Fails with no_expert_nearby when nobody is free. */
  retryNowSearch(caseId: string): Promise<void>;
  /** After the search ran out (or while it runs): book the same job for a time slot instead. */
  moveNowToSlot(caseId: string, slotStart: string): Promise<void>;
  /**
   * While an instant booking is still searching: add (or raise) the priority fee. `paise` is the whole fee,
   * whole rupees up to Rs 100, only upwards. Alerts the nearest free experts again.
   * Fails with invalid_amount, invalid_step or no_expert_nearby.
   */
  addPriority(caseId: string, paise: number): Promise<void>;
  /** Approve (visit fee waived, the quote is the bill) or decline (only the visit fee is due) a quote. */
  respondQuote(caseId: string, approve: boolean): Promise<void>;
  /** The materials of a booking, or null if the expert asked for none. Only what is used is charged. */
  caseMaterials(caseId: string): Promise<CaseMaterials | null>;
  /** The materials the chosen services normally need, priced from shops near the home. */
  materialEstimate(homeId: string, items: { serviceId: string; quantity: number }[]): Promise<MaterialEstimate>;
  /** Approve or decline a material that waits for the customer (an extra, or a price above what he approved). */
  decideMaterial(itemId: string, approve: boolean): Promise<void>;
  /** Direct Service: eligible shops around the home for the materials waiting for approval, with the recommendation. */
  materialOptions(caseId: string): Promise<CustomerShopOption[]>;
  /**
   * Direct Service: approve what the expert proposed (optionally another shop, or delivery). Only now is the order
   * sent to the shop. `expectedPaise` is the total the customer saw: if the price moved the call fails with price_changed.
   */
  approveMaterials(caseId: string, input?: { shopId?: string; fulfilment?: MaterialFulfilment; expectedPaise?: number }): Promise<{ items: number; totalPaise: number }>;
  /** Direct Service: approve a purchase at a local (non-partner) shop before the expert buys it. Declining uses decideMaterial. */
  approveLocalMaterial(itemId: string, expectedPaise?: number): Promise<{ totalPaise: number }>;
  /** Dispute a local purchase before it is billed. Staff decide; nothing is charged meanwhile. */
  flagLocalPurchase(itemId: string, detail: string): Promise<void>;
  /** A short-lived link to a purchase receipt (private file), or null when it cannot be opened. */
  materialReceiptUrl(path: string): Promise<string | null>;
  /** The public link of a shop product photo. */
  productPhotoUrl(path: string): string;
  /** Receive alerts on this device (the customer app registers once signed in). */
  registerPushToken(token: string, platform: 'ios' | 'android'): Promise<void>;
  unregisterPushToken(token: string): Promise<void>;
  /** The in-app inbox, newest first. `before` is the createdAt of the last row already shown. */
  notifications(limit?: number, before?: string): Promise<AppNotification[]>;
  /** The unread count for the badge. (The offer and shop counts are for the expert app and are zero here.) */
  notificationCounts(): Promise<NotificationCounts>;
  /** With no ids, marks everything read. Returns how many changed. */
  markNotificationsRead(ids?: string[]): Promise<number>;
  /** Calls back when a new notification arrives for this user (realtime). Returns a function that stops listening. */
  onNotification(listener: () => void): () => void;
  /**
   * The customer's bookings that wait for his approval of a material, from the live state of the material lines (the same rule as
   * the booking's materials card). It does not depend on notifications: reading or marking one read never changes it.
   */
  pendingApprovals(): Promise<PendingApproval[]>;
  /** The bill of a booking: due now or paid, split into labour, parts, priority and materials. */
  jobBill(caseId: string): Promise<JobBill>;
  /** Ask the Fixzeo safety team for help on a live job. Returns the SOS id; pressing again soon returns the same one. */
  raiseSos(jobId: string, where: DeviceLocation | null): Promise<string>;
  /** Approve or decline the expert's request for another day. */
  respondExtension(extensionId: string, approve: boolean): Promise<void>;
  /** Where the expert is (while on the way) and where the home is pinned, for the tracking map. Null if the job is not this customer's. */
  liveLocation(jobId: string): Promise<LiveLocation | null>;
  /** Pin one of the customer's homes on the map (used when an older address has no pin). */
  pinHome(homeId: string, where: GeoPoint): Promise<void>;
  /** Rate the expert after the work: 1-5 stars, up to 4 tags, a short comment. One rating per booking. */
  rateJob(caseId: string, stars: number, tags: string[], comment: string | null): Promise<void>;
  /** Report a problem with finished work inside its guarantee. Returns the claim id. */
  reportProblem(caseId: string, description: string): Promise<string>;
  /** Add photos to a booking just made (up to 4 in all). They are uploaded to a private folder and shown to the expert on the job. */
  attachPhotos(caseId: string, photos: CasePhotoInput[]): Promise<void>;
  /** The appliances Fixzeo repairs, in display order. */
  applianceTypes(): Promise<ApplianceType[]>;
  /** Codes of the appliances that have at least one expert who can repair them now (the rest cannot be booked yet). */
  applianceCoverage(): Promise<string[]>;
  /** The appliance taken to a workshop for this booking, with its steps and photos. Null when there is none. */
  workshop(caseId: string): Promise<WorkshopOrder | null>;
  /** Approve or decline the shop the expert proposed. */
  respondWorkshop(caseId: string, approve: boolean): Promise<void>;
  /** Alert an expert who worked for this customer before, first and alone for a short window. False when he cannot be asked: normal matching goes on. */
  offerToPreferredPro(caseId: string, proId: string): Promise<boolean>;
}

export interface LiveLocation {
  jobStatus: JobStatus;
  homeId: string;
  home: GeoPoint | null;
  /** Only while the expert is on the way and the position is under 10 minutes old. `at` is ISO time. */
  expert: (GeoPoint & { at: string }) | null;
}

export type JobStatus = 'requested' | 'accepted' | 'en_route' | 'arrived' | 'started' | 'work_done' | 'paid' | 'closed' | 'cancelled' | 'matched';

/** The phone's position when it could be read; the server always records the job's address too. */
export interface DeviceLocation {
  lat: number;
  lng: number;
  accuracyM: number | null;
}

export interface LiveStatus {
  jobId: string;
  status: JobStatus;
  searchStartedAt: string;
  prosAlerted: number;
  /** 4-digit code the customer gives the pro at the door; shown until work starts. */
  startCode: string | null;
  /** photoUrl: the pro's approved photo (short-lived link), or null. verified: every check passed. */
  pro: { id: string; name: string; level: number; jobsDone: number; photoUrl: string | null; verified: boolean; ratingAvg: number | null; ratingCount: number } | null;
  times: Partial<Record<'accepted' | 'en_route' | 'arrived' | 'started' | 'work_done', string>>;
  /** 1 for the first visit; 2+ when the job runs over more days. Times above are for this visit. */
  visitNo: number;
  /** The booked time of this visit when it is a later day (or a handed-over job). */
  nextVisit: { start: string; end: string | null } | null;
  /** The expert has not left 30 minutes after the visit's slot started. */
  late: boolean;
  /** The expert asked for another day and is waiting for the customer's answer. */
  extension: ExtensionRequest | null;
  /** An instant booking nobody accepted in time: no more experts are alerted until the customer chooses. */
  searchExpired: boolean;
  /** The team the expert works for (or leads). */
  crew: { name: string; leaderName: string } | null;
  /** Team members coming along with the expert, each a verified Fixzeo pro. */
  partners: JobPartner[];
  /** Parts the expert says he is bringing (while he is on his way). A hint: only parts on the approved quote are billed. */
  bringing: BringingLine[];
}

/** Whether "now" can work for a home and trade, checked before booking. */
export type NowAvailability = 'available' | 'closed' | 'no_service_area' | 'no_expert_nearby';

/** One bookable Direct Service slot. */
export interface SlotAvailability {
  /** ISO start time. */
  start: string;
  /** Local (India) date, yyyy-mm-dd. */
  date: string;
  hour: number;
  /** False when no expert could realistically take it. */
  available: boolean;
}

export type MaterialFulfilment = 'pickup' | 'delivery';

/** What the customer owes (or paid) for a booking. Same numbers the expert is asked to collect. */
export interface JobBill {
  status: 'due' | 'paid';
  method: 'cash' | 'online' | null;
  labourPaise: number;
  partsPaise: number;
  priorityPaise: number;
  /** Used partner-shop materials only. */
  materialsPaise: number;
  /** Used material bought at a local shop that is not a Fixzeo partner (its own bill line). */
  localMaterialsPaise: number;
  totalPaise: number;
  /** Materials still with the expert or on their way back: the bill is not final while this is above zero. */
  openMaterials: number;
  /** Only for the expert on the job. */
  proPaise: number | null;
}

export type ExtensionReason = 'more_work_found' | 'waiting_for_material' | 'bigger_than_quoted' | 'drying_time' | 'other';

export const EXTENSION_REASONS: readonly ExtensionReason[] = [
  'more_work_found',
  'waiting_for_material',
  'bigger_than_quoted',
  'drying_time',
  'other',
];

/** A pro's request for another visit, as the customer sees it. */
export interface ExtensionRequest {
  id: string;
  reason: ExtensionReason;
  /** What was done so far, and what is left, in the pro's words. */
  done: string;
  left: string;
  slotStart: string;
  slotEnd: string;
}

export interface ExtensionInput {
  reason: ExtensionReason;
  done: string;
  left: string;
  slotStart: string;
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

export type VerificationCheckType = 'identity' | 'selfie' | 'background' | 'skill';
export type VerificationStatus = 'not_started' | 'submitted' | 'passed' | 'failed';
export type IdDocument = 'aadhaar' | 'pan' | 'driving_licence' | 'voter_id' | 'passport';

/** One of the four checks a pro must pass before staff can make them active. */
export interface VerificationCheck {
  check: VerificationCheckType;
  status: VerificationStatus;
  /** Staff's reason when the check failed. */
  note: string | null;
  /** Identity only: what the pro sent (never the full number). */
  idDocument: IdDocument | null;
  idLast4: string | null;
}

/** A photo just taken on the device, ready to upload. */
export interface PhotoFile {
  uri: string;
  mimeType: string | null;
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
  /** Extra the customer added for a faster expert: the expert who accepts earns all of it. */
  priorityPaise: number;
  area: string;
  items: OfferItem[];
  /** The appliances to repair (appliance jobs only). */
  appliances: LocalText[];
}

export interface ProJob {
  jobId: string;
  /** The booking this job belongs to (its workshop order is found by it). */
  caseId: string;
  status: JobStatus;
  trade: Trade;
  jobType: JobType;
  /** The case's status: for an inspection visit, inspected -> quoted -> approved tells the pro what to do next. */
  caseStatus: CaseStatus;
  requestedNow: boolean;
  slotStart: string | null;
  estimatePaise: number | null;
  /** The customer's priority fee, added to the bill and paid in full to the lead expert (0 if none). */
  priorityPaise: number;
  description: string | null;
  customerName: string;
  address: string;
  items: OfferItem[];
  /** The quote sent for this job, or null. totalPaise is labour plus parts. */
  quote: { items: QuoteLine[]; parts: QuotePartLine[]; partsTotalPaise: number; totalPaise: number; note: string | null } | null;
  /** The visit ended with advice only. */
  adviceOnly: boolean;
  /** Photos the customer added to the booking (short-lived links). */
  photos: CasePhoto[];
  /** Parts this pro said he is bringing. */
  bringing: BringingLine[];
  /** The appliances to repair, with brand, age and the problem (appliance jobs only). */
  appliances: BookingAppliance[];
  /** 1 for the first visit; 2+ on later days. For a later day, slotStart is that visit's slot. */
  visitNo: number;
  /** The latest request for another day on this visit, if it is waiting or was declined. */
  extension: { id: string; status: 'pending' | 'declined'; slotStart: string } | null;
  /** Notes from the last approved request: what was done and what is left. */
  handover: { done: string; left: string } | null;
  /** 'lead': this pro's own job. 'partner': he goes along with the job's expert (leadName). */
  role: 'lead' | 'partner';
  /** The job's expert (this pro, or the one a partner goes with). */
  leadName: string;
  /** This pro is in a team and holds the job: he can ask teammates to come along. */
  canAsk: boolean;
  /** He can also give the job to a teammate (not for a job a teammate gave him). */
  canGive: boolean;
  /** Set when a teammate gave this job to this pro. "Can't go" hands it back to them. */
  sentBy: { crewName: string; giverName: string } | null;
  /** Team members going along. */
  partners: { proId: string; name: string; photoUrl: string | null }[];
  /** This pro's requests to teammates about this job: waiting, or declined in the last day. */
  requests: CrewRequestSent[];
}

/** A team member coming along on a job, as the customer sees them. */
export interface JobPartner {
  name: string;
  level: number;
  photoUrl: string | null;
  verified: boolean;
}

/** 'join': come along with me. 'transfer': take this job. */
export type CrewRequestKind = 'join' | 'transfer';

export interface CrewRequestSent {
  id: string;
  kind: CrewRequestKind;
  status: 'pending' | 'declined';
  proId: string;
  name: string;
}

/** A teammate's request waiting for this pro's answer. Only the area is shown until he accepts. */
export interface CrewRequestForMe {
  id: string;
  kind: CrewRequestKind;
  /** The teammate who asked. */
  fromName: string;
  crewName: string;
  trade: Trade;
  jobType: JobType;
  requestedNow: boolean;
  slotStart: string | null;
  area: string;
  /** Labour total, for 'transfer' only (he would be paid for the job). */
  estimatePaise: number | null;
  items: ProJob['items'];
}

/** A pro in the team the signed-in pro leads. */
export interface CrewMember {
  proId: string;
  name: string;
  photoUrl: string | null;
  trades: Trade[];
  level: number;
  /** Active and passed all four checks: can be asked. */
  verified: boolean;
  /** On a visit right now. */
  busy: boolean;
}

/** Someone else in this pro's team (the leader or a member), who can be asked about a job. */
export interface TeamMate extends CrewMember {
  isLeader: boolean;
}

export interface LedCrew {
  id: string;
  name: string;
  members: CrewMember[];
  invites: { id: string; phoneLast4: string }[];
}

/** A job this pro gave to a teammate, still open. */
export interface JobGivenOut {
  jobId: string;
  status: JobStatus;
  trade: Trade;
  memberName: string;
  slotStart: string | null;
  requestedNow: boolean;
}

export interface MyCrew {
  led: LedCrew | null;
  memberOf: { crewId: string; name: string; leaderName: string } | null;
  /** Everyone else in this pro's team, leader first. Empty when he is in no team. */
  mates: TeamMate[];
  jobsOut: JobGivenOut[];
  invitesForMe: { id: string; crewName: string; leaderName: string }[];
  requestsForMe: CrewRequestForMe[];
}

/** A service the pro may put on a quote, with the price range the server accepts. */
export interface QuoteOption {
  serviceId: string;
  code: string;
  jobType: JobType;
  name: LocalText;
  category: LocalText | null;
  /** Quick fixes are fixed price (min = max); after-inspection work may be priced up to max. */
  minPaise: number;
  maxPaise: number;
}

export interface QuoteLine {
  serviceId: string;
  name: LocalText;
  quantity: number;
  unitPricePaise: number;
}

export interface QuoteLineInput {
  serviceId: string;
  quantity: number;
  unitPricePaise: number;
}

/** A part the pro may put on a quote; the price is fixed by the parts list. */
export interface PartOption {
  partId: string;
  code: string;
  name: LocalText;
  pricePaise: number;
  guaranteeDays: number;
}

export interface QuotePartInput {
  partId: string;
  quantity: number;
}

/** What the server recorded when the pro said the customer paid in cash. */
export interface PaymentReceipt {
  method: 'cash' | 'online';
  totalPaise: number;
  labourPaise: number;
  partsPaise: number;
  /** Materials from a shop that were used: billed to the customer, owed by Fixzeo to the shop. */
  materialsPaise: number;
  /** The pro's share: 80% of labour plus all of the parts. */
  proPaise: number;
  fixzeoPaise: number;
}

/** A finished job with no payment recorded yet. */
export interface UnpaidJob {
  jobId: string;
  title: string;
  trade: Trade;
  totalPaise: number;
  doneAt: string | null;
}

export interface EarningLine {
  jobId: string;
  title: string;
  trade: Trade;
  method: 'cash' | 'online';
  totalPaise: number;
  proPaise: number;
  partsPaise: number;
  /** Shop materials used on the job: billed to the customer, paid to the shop, not part of the expert's share. */
  materialsPaise: number;
  at: string;
}

export interface ProEarnings {
  /** The pro's share of payments in the last 7 days, and all time. */
  weekPaise: number;
  totalPaise: number;
  jobsPaid: number;
  /** Fixzeo's share of cash jobs the pro still has to settle with Fixzeo. */
  cashToSettlePaise: number;
  ratingAvg: number | null;
  ratingCount: number;
  unpaid: UnpaidJob[];
  recent: EarningLine[];
}

/** A partner shop close to the way to the customer's home. */
export interface ShopSuggestion {
  id: string;
  name: string;
  address: string;
  phone: string;
  hours: string | null;
  abilities: ('parts' | 'workshop')[];
  /** Straight-line distance from the pro (or from the home when his position is not known). */
  distanceM: number;
  /** How much further the trip gets with a stop at this shop. */
  detourM: number;
}

export type ShopLinkStatus = 'pending' | 'approved' | 'paused';
export type ShopOwnerDecision = 'pending' | 'approved' | 'rejected';

/** An expert's link to a partner shop, for the appliances he repairs there. Fixzeo staff approve it. */
export interface ShopLink {
  id: string;
  shopId: string;
  shopName: string;
  shopAddress: string;
  status: ShopLinkStatus;
  /** Where the shop owner stands: both the owner and Fixzeo staff must approve. */
  ownerStatus: ShopOwnerDecision;
  appliances: string[];
  /** Why staff paused it. */
  note: string | null;
}

/** An active partner workshop an expert can ask to link with. */
export interface LinkableShop {
  id: string;
  name: string;
  address: string;
  phone: string;
  hours: string | null;
  appliances: string[];
}

/** What an expert sees on "My appliances": the catalogue, what he repairs, his shop links and the shops to link with. */
export interface ApplianceSetup {
  catalogue: ApplianceType[];
  types: string[];
  links: ShopLink[];
  shops: LinkableShop[];
}

// ---------------------------------------------------------------------------
// Shop owner (a role inside the expert app): register a shop, send papers, decide who links to it.
// ---------------------------------------------------------------------------
export type ShopStatus = 'applied' | 'verifying' | 'active' | 'paused' | 'rejected';
export type ShopAbility = 'parts' | 'workshop';
export type ShopDocumentKind = 'licence' | 'gst' | 'id_proof' | 'address_proof' | 'shopfront' | 'bank_proof' | 'other';
export type ShopCategory = 'electrical' | 'plumbing' | 'carpentry' | 'appliances' | 'hardware' | 'other';

export interface ShopDocument {
  id: string;
  kind: ShopDocumentKind;
  status: 'pending' | 'accepted' | 'rejected';
  /** Why staff rejected it. */
  note: string | null;
}

/** Why a shop is closed right now. */
export type ShopClosedReason = 'manual' | 'temporary' | 'holiday' | 'schedule';

/** Open or closed right now, worked out on the server in the shop's own time zone. */
export interface ShopOpenStatus {
  /** True when open, or when the shop has not set any hours (then `scheduled` is false). */
  open: boolean;
  scheduled: boolean;
  reason: ShopClosedReason | null;
  /** The owner's note, for a temporary or manual closure. */
  note: string | null;
  /** When the shop closes today, if it is open. */
  closesAt: string | null;
  /** The next time it opens; null when it reopens only when the owner switches it back. */
  nextOpen: string | null;
  timezone: string;
}

/** Hours for one date: a holiday (closed) or different opening times. */
export interface ShopSpecialDay {
  /** YYYY-MM-DD in the shop's time zone. */
  date: string;
  closed: boolean;
  opens: string | null;
  closes: string | null;
  note: string | null;
}

export interface ShopAvailability {
  timezone: string;
  manualClosed: boolean;
  /** End of a temporary closure that is still running. */
  closedUntil: string | null;
  closedReason: string | null;
  schedule: ShopDay[];
  special: ShopSpecialDay[];
  status: ShopOpenStatus;
}

/** Only the parts sent are changed. */
export interface ShopAvailabilityChange {
  schedule?: ShopDay[];
  manualClosed?: boolean;
  /** ISO time, or null to end a temporary closure. */
  closedUntil?: string | null;
  closedReason?: string | null;
  /** Replaces all upcoming special dates. */
  special?: { date: string; closed: boolean; opens?: string; closes?: string; note?: string }[];
}

export interface ShopDay {
  /** 0 = Sunday. */
  weekday: number;
  /** HH:MM, 24 hours. */
  opens: string;
  closes: string;
}

/** A shop the signed-in person owns (or works at), with what the Shop screen needs. */
export interface MyShop {
  id: string;
  name: string;
  address: string;
  pincode: string;
  lat: number;
  lng: number;
  phone: string;
  email: string | null;
  ownerName: string | null;
  gstNo: string | null;
  abilities: ShopAbility[];
  categories: ShopCategory[];
  appliances: string[];
  serviceRadiusM: number;
  delivers: boolean;
  status: ShopStatus;
  /** Why staff paused or rejected it. */
  note: string | null;
  submittedAt: string | null;
  role: 'owner' | 'staff';
  payoutHolder: string | null;
  payoutIfsc: string | null;
  payoutUpi: string | null;
  payoutAccountLast4: string | null;
  schedule: ShopDay[];
  pincodes: string[];
  documents: ShopDocument[];
  /** Documents still needed before the application can be sent. */
  missingDocuments: ShopDocumentKind[];
  /** Experts waiting for the owner to approve their link. */
}

/** What the owner types in. On a shop that is already active only phone, email, schedule, serviceRadiusM, delivers and pincodes may change. */
export interface ShopDetailsInput {
  name?: string;
  ownerName?: string;
  phone?: string;
  email?: string;
  address?: string;
  pincode?: string;
  lat?: number;
  lng?: number;
  abilities?: ShopAbility[];
  categories?: ShopCategory[];
  appliances?: string[];
  gstNo?: string;
  serviceRadiusM?: number;
  delivers?: boolean;
  payoutHolder?: string;
  payoutIfsc?: string;
  payoutUpi?: string;
  /** Only the last 4 digits are kept. */
  payoutAccountLast4?: string;
  schedule?: ShopDay[];
  pincodes?: string[];
}

export type MaterialUnit = 'piece' | 'metre' | 'kg' | 'litre' | 'set' | 'pair' | 'box';

/** One catalogue part as a shop sees it: the platform's part plus this shop's own price and stock. */
export interface ShopCatalogueItem {
  partId: string;
  code: string;
  nameEn: string;
  nameHi: string;
  trade: string;
  unit: MaterialUnit;
  stocked: boolean;
  pricePaise: number | null;
  stockQty: number | null;
  reservedQty: number | null;
  isAvailable: boolean | null;
  brand: string | null;
}

/** A purchase at a local shop that is not a Fixzeo partner. */
export interface LocalMaterialInput {
  shopName: string;
  shopArea?: string;
  product: string;
  brand?: string;
  model?: string;
  specs?: Record<string, string>;
  unitPricePaise: number;
  reason?: string;
}

export interface ShopStockInput {
  partId: string;
  pricePaise: number;
  stockQty: number;
  available?: boolean;
  brand?: string;
}

/** One product a shop lists: its brand, model and specifications under a material type. */
export interface ShopProduct {
  id: string;
  partId: string;
  partNameEn: string;
  partNameHi: string;
  trade: string;
  unit: MaterialUnit;
  name: string;
  brand: string | null;
  model: string | null;
  specs: Record<string, string>;
  description: string | null;
  photoPaths: string[];
  pricePaise: number;
  stockQty: number;
  reservedQty: number;
  isAvailable: boolean;
  /** Staff hid it from every search; the shop cannot show it again. */
  hiddenByStaff: boolean;
}

export interface ShopProductInput {
  /** Omit to add a new product. */
  id?: string;
  partId: string;
  name: string;
  brand?: string;
  model?: string;
  specs?: Record<string, string>;
  description?: string;
  pricePaise: number;
  stockQty: number;
  available?: boolean;
}

export interface ShopStockHistory {
  prices: { oldPricePaise: number | null; newPricePaise: number; at: string }[];
  moves: { kind: string; stockDelta: number; reservedDelta: number; stockAfter: number; at: string }[];
}

/** A material a shop asked to add to the catalogue. */
export interface ShopPartProposal {
  partId: string;
  name: string;
  trade: string;
  unit: MaterialUnit;
  status: 'pending_review' | 'active' | 'rejected' | 'merged';
  note: string | null;
  mergedIntoName: string | null;
  createdAt: string;
}

export interface MaterialNeed {
  partId: string;
  qty: number;
  /** The expert's exact need. Only products that match what is stated are offered. */
  brand?: string;
  model?: string;
  specs?: Record<string, string>;
  note?: string;
  /** With a booking: the line this search is for (the server then reads the need and the declined products from it). */
  itemId?: string;
}

/** How well a shop product answers the need: exact; a staff-recorded equivalent type; or the shop did not state something asked for. */
export type MaterialMatch = 'exact' | 'alternative' | 'unconfirmed';

export interface MaterialProduct {
  inventoryId: string;
  name: string;
  brand: string | null;
  model: string | null;
  specs: Record<string, string>;
  /** Storage path of the first photo (see productPhotoUrl). */
  photo: string | null;
  pricePaise: number;
  availableQty: number;
  enough: boolean;
  match: MaterialMatch;
}

export interface MaterialOptionLine {
  partId: string;
  qty: number;
  pricePaise: number | null;
  availableQty: number;
  enough: boolean;
  /** The shop's best product for the line (null when it has none that matches). */
  inventoryId: string | null;
  productName: string | null;
  brand: string | null;
  model: string | null;
  specs: Record<string, string> | null;
  photo: string | null;
  match: MaterialMatch | null;
  /** Up to five matching products of this shop, best first. */
  products: MaterialProduct[];
}

/** A shop that can supply some or all of the parts an expert needs, nearest and best first. */
export interface MaterialShopOption {
  shopId: string;
  name: string;
  address: string;
  pincode: string;
  phone: string;
  delivers: boolean;
  distanceM: number;
  /** Null when the shop has not set its hours. */
  openNow: boolean | null;
  /** Today's closing time when open. */
  closesAt: string | null;
  /** When a closed shop opens next; null if the owner has to switch it back on. */
  nextOpen: string | null;
  closedReason: ShopClosedReason | null;
  allCovered: boolean;
  covered: number;
  /** Price of the lines the shop can fully supply. */
  totalPaise: number;
  lines: MaterialOptionLine[];
  /** With a case: how far the shop is from the expert's position (a convenience, the distance above is from the customer's home). */
  distanceProM: number | null;
  /** Every line is covered with an exact (or staff-recorded equivalent) product. */
  suitable: boolean;
  /** A line has a product that does not state something the need asks for: the expert must confirm it. */
  needsConfirmation: boolean;
  /** The best mix of price, distance and stock. Never just the cheapest. */
  recommended: boolean;
  fulfilmentOptions: MaterialFulfilment[];
}

/** A shop option as the customer sees it: no phone, no street address. */
export interface CustomerShopOption {
  shopId: string;
  name: string;
  pincode: string;
  distanceM: number;
  openNow: boolean | null;
  closesAt: string | null;
  allCovered: boolean;
  totalPaise: number;
  lines: MaterialOptionLine[];
  suitable: boolean;
  recommended: boolean;
  fulfilmentOptions: MaterialFulfilment[];
}

export interface ShopsForMaterialsQuery {
  lat: number;
  lng: number;
  items: MaterialNeed[];
  pincode?: string;
  /** 'nearest' (default), 'cheapest' (lowest total first among shops that cover the same parts) or 'best' (price + distance). */
  sort?: 'nearest' | 'cheapest' | 'best';
  /** The booking the materials are for: shops are then found around the CUSTOMER's address. */
  caseId?: string;
  limit?: number;
  /** Closed shops are left out unless this is set; then they come last. */
  includeClosed?: boolean;
}

export type MaterialItemStatus =
  | 'requested'
  | 'awaiting_shop'
  | 'reserved'
  | 'ready'
  | 'issued'
  | 'partially_consumed'
  | 'consumed'
  | 'return_requested'
  | 'return_received'
  | 'return_verified'
  | 'cancelled'
  | 'disputed'
  /** Local-shop purchase the customer approved; waiting for the expert to buy it and upload the receipt. */
  | 'approved_local';

/** One material on a booking, from request to use or return. Quantities are in the part's unit. */
export interface MaterialItem {
  id: string;
  partId: string;
  nameEn: string;
  nameHi: string;
  unit: MaterialUnit;
  status: MaterialItemStatus;
  /** Added after the customer approved the list: needs the customer's approval first. */
  extra: boolean;
  qtyNeeded: number;
  qtyConfirmed: number;
  qtyHanded: number | null;
  qtyReceived: number | null;
  qtyIssued: number;
  qtyConsumed: number;
  qtyReturnSent: number;
  qtyReturnReceived: number;
  estUnitPricePaise: number | null;
  /** The shop's price when the item was handed over: what the customer pays per unit used. */
  issuePricePaise: number | null;
  approvedQty: number | null;
  /** The price the customer approved per unit, or null if none is fixed. */
  approvedUnitPricePaise: number | null;
  /** Waits for the customer: an extra, or a shop price above what he approved. */
  approvalNeeded: boolean;
  orderId: string | null;
  shopId: string | null;
  shopName: string | null;
  /** Only for the expert and staff, never the customer. */
  shopAddress: string | null;
  shopPhone: string | null;
  reserveUntil: string | null;
  /** The shop belongs to the expert on the job. Shown to the customer too. */
  ownShop: boolean;
  /** While a shop has the request: when it must answer by (else the item goes back to the expert). */
  respondBy: string | null;
  /** A shop declined this item or let it time out, so it is waiting for another shop. */
  shopDeclined: boolean;
  /** Shops that may not be offered this item again. Expert and staff only. */
  excludedShopIds: string[];
  /** Direct Service: the expert proposed a shop and the customer has not approved yet. Nothing is ordered until he does. */
  proposalPending: boolean;
  proposedShopId: string | null;
  proposedShopName: string | null;
  proposedUnitPricePaise: number | null;
  proposedTotalPaise: number | null;
  proposedFulfilment: MaterialFulfilment | null;
  proposedShopDelivers: boolean;
  /** Pickup by the expert or delivery by the shop, once the order exists. */
  fulfilment: MaterialFulfilment | null;
  /** The expert's exact need. */
  needBrand: string | null;
  needModel: string | null;
  needSpecs: Record<string, string>;
  needNote: string | null;
  /** The product (brand, model, specifications, photo) proposed or supplied. */
  productName: string | null;
  productBrand: string | null;
  productModel: string | null;
  productSpecs: Record<string, string>;
  productPhoto: string | null;
  /** The customer declined what was proposed: the line stays open until something else is approved (or staff decide). */
  blocked: boolean;
  /** 'local' = bought at a local shop that is not a Fixzeo partner. */
  source: 'partner' | 'local';
  localShopName: string | null;
  localShopArea: string | null;
  localProduct: string | null;
  localReason: string | null;
  receiptPath: string | null;
  receiptAmountPaise: number | null;
  qtyPurchased: number | null;
  /** An "I need more" line added to this earlier line. */
  parentItemId: string | null;
}

export interface CaseMaterials {
  requestId: string;
  status: 'open' | 'closed' | 'cancelled';
  origin: 'service' | 'quote';
  approvedAt: string | null;
  /** Used quantity times issue price, summed. Only what was used is charged. */
  billablePaise: number;
  /** Used material bought at local shops: a separate bill line. */
  localBillablePaise: number;
  /** Lines still to settle: waiting for the customer or the shop, declined, or approved but not yet supplied. */
  unresolved: number;
  /** Staff are looking at a material nobody could supply. */
  blockedByStaff: boolean;
  /** Expert only: a line may be bought at a local shop because no registered shop can supply it. */
  localAllowed: boolean;
  items: MaterialItem[];
}

/** One material a booked service normally needs, with what it would cost from the shops near the home. */
export interface EstimatedMaterial {
  partId: string;
  nameEn: string;
  nameHi: string;
  unit: MaterialUnit;
  qty: number;
  /** The lowest price at an eligible shop nearby, or null when no shop has it in stock. */
  unitPricePaise: number | null;
  totalPaise: number | null;
  available: boolean;
}

/** An estimate, never a confirmed price: it is confirmed only when the expert picks a shop. */
export interface MaterialEstimate {
  basis: 'estimated';
  materials: EstimatedMaterial[];
  estimatedPaise: number;
  /** False when a material has no shop with stock nearby: the total then leaves it out. */
  complete: boolean;
}

/** A material the booked services need that the expert has not requested yet. */
export interface SuggestedMaterial {
  partId: string;
  nameEn: string;
  nameHi: string;
  unit: MaterialUnit;
  qty: number;
}

export interface ShopLedgerEntry {
  id: number;
  kind: 'sale' | 'return' | 'commission' | 'adjustment';
  /** Positive: Fixzeo owes the shop. Negative: it reduces what is owed. */
  amountPaise: number;
  createdAt: string;
  item: string | null;
  settled: boolean;
}

export interface ShopSettlement {
  id: string;
  amountPaise: number;
  status: 'pending' | 'processing' | 'paid' | 'failed' | 'cancelled';
  /** The reference of the transfer, once staff have recorded one. */
  reference: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface ShopLedger {
  unsettledPaise: number;
  settledPaise: number;
  /** 'unset' until the business decides how often shops are paid. */
  frequency: string;
  entries: ShopLedgerEntry[];
  settlements: ShopSettlement[];
}

export interface ShopOrderItem {
  id: string;
  nameEn: string;
  nameHi: string;
  unit: MaterialUnit;
  status: MaterialItemStatus;
  qtyNeeded: number;
  qtyConfirmed: number;
  qtyHanded: number | null;
  qtyIssued: number;
  qtyConsumed: number;
  qtyReturnSent: number;
  qtyReturnReceived: number;
  unitPricePaise: number | null;
  extra: boolean;
  approvalNeeded: boolean;
  /** While waiting for the shop: the time by which it must answer. */
  respondBy: string | null;
  /** The product the customer approved (so the shop hands over the right one). */
  productName: string | null;
  brand: string | null;
  model: string | null;
  photo: string | null;
  needNote: string | null;
}

export interface ShopOrder {
  orderId: string;
  status: 'awaiting_shop' | 'confirmed' | 'ready' | 'collected' | 'closed' | 'cancelled' | 'disputed';
  createdAt: string;
  reserveUntil: string | null;
  proName: string;
  /** The expert on the order belongs to this shop. */
  ownShop: boolean;
  /** The expert collects it, or the shop delivers it. */
  fulfilment: MaterialFulfilment;
  /** For a delivery: landmark and pincode only. */
  deliveryArea: string | null;
  items: ShopOrderItem[];
}

export type NotificationKind =
  | 'job_offer'
  | 'material_order'
  | 'material_update'
  | 'repair_update'
  | 'business_status'
  | 'material_approval'
  | 'material_decision';

/** A booking with materials waiting for the customer's approval: how many lines, and whether one is a local purchase. */
export interface PendingApproval {
  caseId: string;
  count: number;
  hasLocal: boolean;
}

/** One entry of the in-app inbox. The text is built in the app from kind and params. */
export interface AppNotification {
  id: string;
  kind: NotificationKind;
  params: Record<string, unknown>;
  createdAt: string;
  read: boolean;
}

/** What the badges show. shopOrders / shopRepairs are keyed by shop id. */
export interface NotificationCounts {
  unread: number;
  offers: number;
  /** Material requests waiting for the shop to answer. */
  shopOrders: Record<string, number>;
  /** Repairs at the workshop that are not finished. */
  shopRepairs: Record<string, number>;
}

/** A repair sent to a workshop, as its owner sees it: no customer details. */
export interface ShopRepair {
  orderId: string;
  status: string;
  appliances: string[];
  proName: string;
  declaredValuePaise: number;
  promisedDays: number | null;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
  stages: { stage: string; at: string }[];
}

export interface ShopClient {
  /** The shops this person owns or works at (empty for most people). */
  myShops(): Promise<MyShop[]>;
  /** Register a new shop. Name, phone, address, pincode, lat, lng and abilities are required. Returns its id. */
  registerShop(input: ShopDetailsInput & Required<Pick<ShopDetailsInput, 'name' | 'phone' | 'address' | 'pincode' | 'lat' | 'lng' | 'abilities'>>): Promise<string>;
  updateShop(shopId: string, input: ShopDetailsInput): Promise<void>;
  /** Upload a photo of a document and attach it to the shop. */
  addShopDocument(shopId: string, kind: ShopDocumentKind, photo: PhotoFile): Promise<void>;
  /** Send the application for review (needs the three basic documents, owner name, payout details and opening hours). */
  submitShop(shopId: string): Promise<void>;
  /** Every active catalogue part with this shop's own price and stock (stocked ones first). */
  shopCatalogue(shopId: string, query?: string, trade?: string): Promise<ShopCatalogueItem[]>;
  /** Set (or change) the shop's price and stock for a part. The shop must be active. */
  setShopStock(shopId: string, input: ShopStockInput): Promise<void>;
  removeShopStock(shopId: string, partId: string): Promise<void>;
  /** The shop's own products (several per material type, each with brand, model, specifications, price and stock). */
  shopProducts(shopId: string, query?: string): Promise<ShopProduct[]>;
  /** Add or change a product. Returns its id. Fails with product_exists for the same name, brand and model. */
  saveShopProduct(shopId: string, input: ShopProductInput): Promise<string>;
  /** Upload new photos and keep the listed ones (at most four in all). */
  setShopProductPhotos(shopId: string, productId: string, keep: string[], add: PhotoFile[]): Promise<void>;
  removeShopProduct(shopId: string, productId: string): Promise<void>;
  shopProductHistory(shopId: string, productId: string): Promise<ShopStockHistory>;
  /** The public link of a shop product photo. */
  productPhotoUrl(path: string): string;
  /** Accept every waiting line of an order, or reject all of them (the expert is then given another shop or product). */
  acceptOrder(orderId: string): Promise<void>;
  rejectOrder(orderId: string): Promise<void>;
  shopStockHistory(shopId: string, partId: string): Promise<ShopStockHistory>;
  /** Ask staff to add a material the catalogue lacks. Returns its id. */
  proposePart(shopId: string, input: { name: string; trade: string; unit?: MaterialUnit }): Promise<string>;
  shopProposals(shopId: string): Promise<ShopPartProposal[]>;
  /** Experts: active shops near a job that stock the parts, ranked. */
  shopsForMaterials(query: ShopsForMaterialsQuery): Promise<MaterialShopOption[]>;

  // Expert: the materials of a booking
  /** Ask for materials on an active job. Returns the request id (one per booking). */
  requestMaterials(jobId: string, items: MaterialNeed[], origin?: 'service' | 'quote'): Promise<string>;
  /** Send the waiting items (or the chosen ones) to one shop. Returns the order id. Inspection jobs only. */
  chooseMaterialShop(requestId: string, shopId: string, itemIds?: string[]): Promise<string>;
  /**
   * Direct Service: propose a shop for the waiting items. The customer approves material, shop, price and pickup or
   * delivery; only then does the order reach the shop and stock get reserved.
   */
  proposeMaterialShop(
    requestId: string,
    shopId: string,
    itemIds?: string[],
    fulfilment?: MaterialFulfilment,
    options?: { picks?: { itemId: string; inventoryId: string }[]; confirm?: boolean },
  ): Promise<void>;
  /** Ask for more of an approved material: a new line that is proposed and approved like any other. Returns its id. */
  requestMoreMaterial(itemId: string, qty: number): Promise<string>;
  /** Nobody can supply a material the customer accepts: staff take it from here. Charges nobody. Returns the block id. */
  reportNoMaterialOption(jobId: string, reason: string): Promise<string>;
  /** After checking with a registered shop whose product the expert still had to verify: it cannot supply a suitable one. Leaves that shop out; may open the local fallback. */
  reportShopCannotSupply(itemId: string, shopId: string, reason: string): Promise<{ localAllowed: boolean }>;
  /** No registered shop can supply the line: propose buying it at a local shop. Nothing is bought before the customer approves. */
  proposeLocalMaterial(itemId: string, input: LocalMaterialInput): Promise<void>;
  /** After buying: attach the receipt photo and what it says was paid. The material can then be used and is billed. */
  recordLocalPurchase(input: { caseId: string; itemId: string; receipt: PhotoFile; receiptAmountPaise: number; qty?: number }): Promise<void>;
  /** A short-lived link to a purchase receipt (private file), or null when it cannot be opened. */
  materialReceiptUrl(path: string): Promise<string | null>;
  /** The bill the Collect card shows: the same amount collectCash records. Takes the booking's id or the job's id. */
  jobBill(caseOrJobId: string): Promise<JobBill>;
  /** Say how much you have used so far (it can only go up). */
  reportMaterialUse(itemId: string, consumed: number): Promise<void>;
  /** Bring back everything not used. */
  returnMaterial(itemId: string): Promise<void>;
  /** Say how much you received from the shop. The shop counts too; the same number issues it. */
  receiveMaterial(itemId: string, qty: number): Promise<void>;
  cancelMaterialItem(itemId: string): Promise<void>;
  caseMaterials(caseId: string): Promise<CaseMaterials | null>;
  /** The materials the job's services need that are not requested yet. */
  suggestedMaterials(jobId: string): Promise<SuggestedMaterial[]>;
  /** What Fixzeo owes the shop for materials used, and the settlements. Records only: no payout happens here. */
  shopLedger(shopId: string): Promise<ShopLedger>;
  /** Weekly hours, special dates, closures and the status right now. */
  shopAvailability(shopId: string): Promise<ShopAvailability>;
  setShopAvailability(shopId: string, change: ShopAvailabilityChange): Promise<void>;

  // Notifications (any signed-in user)
  notifications(limit?: number, before?: string): Promise<AppNotification[]>;
  notificationCounts(): Promise<NotificationCounts>;
  /** With no ids, marks everything read. Returns how many changed. */
  markNotificationsRead(ids?: string[]): Promise<number>;
  registerPushToken(token: string, platform: 'ios' | 'android'): Promise<void>;
  unregisterPushToken(token: string): Promise<void>;
  /** Calls back when a new notification arrives for this user (realtime). Returns a function that stops listening. */
  onNotification(listener: () => void): () => void;

  /** The repairs sent to a workshop you belong to (read-only: the expert on the job records the work). */
  shopRepairs(shopId: string, open?: boolean): Promise<ShopRepair[]>;

  // Shop: incoming orders
  shopOrders(shopId: string, open?: boolean): Promise<ShopOrder[]>;
  confirmMaterialItem(itemId: string, qty: number): Promise<void>;
  declineMaterialItem(itemId: string): Promise<void>;
  markOrderReady(orderId: string): Promise<void>;
  /** Say how much you handed over. The expert counts too; the same number issues it. */
  handOverMaterial(itemId: string, qty: number): Promise<void>;
  /** Count what came back. A full, undamaged return goes back into stock; anything else goes to staff. */
  receiveMaterialReturn(itemId: string, qty: number, ok?: boolean): Promise<void>;
}

export interface ProClient extends ShopClient {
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
  /** Services allowed on this job's quote. */
  quoteOptions(jobId: string): Promise<QuoteOption[]>;
  /** Parts the pro may put on this job's quote, at the list price. */
  quoteParts(jobId: string): Promise<PartOption[]>;
  /** Send or revise the quote (labour lines plus parts); the customer must approve it before the work can be marked done. */
  submitQuote(jobId: string, items: QuoteLineInput[], note: string | null, parts?: QuotePartInput[]): Promise<void>;
  /** Say which parts you are bringing to this job (replaces the list). A hint: it is never billed. */
  setBringing(jobId: string, parts: QuotePartInput[]): Promise<void>;
  /** Active parts shops near the way to the home, smallest detour first. */
  nearbyShops(jobId: string): Promise<ShopSuggestion[]>;
  /** Appliances he repairs, his shop links and the shops he can link with. */
  applianceSetup(): Promise<ApplianceSetup>;
  /** Say which appliances he repairs (replaces the list). */
  setAppliances(types: string[]): Promise<void>;
  /** Ask a partner shop to work with him on some appliances (Fixzeo staff approve). */
  requestShopLink(shopId: string, types: string[]): Promise<void>;
  /** End a link or withdraw a request. */
  cancelShopLink(linkId: string): Promise<void>;
  /** The shops he can take this job to: linked, approved, and handling every appliance on it. */
  workshopShops(jobId: string): Promise<WorkshopShopOption[]>;
  /** Propose taking the appliance to a shop, with what it is worth. The server sets the time limit; the customer must approve. */
  proposeWorkshop(jobId: string, shopId: string, valuePaise: number): Promise<void>;
  /** The workshop order for a booking (without the customer's codes). */
  workshop(caseId: string): Promise<WorkshopOrder | null>;
  /** Pick the appliance up: the customer's handover code and at least 2 photos. */
  workshopPickup(order: WorkshopOrder, code: string, photos: PhotoFile[], note: string | null): Promise<void>;
  /** Record the next stage at the shop (receipt needs 2 photos, ready needs 1). */
  workshopStage(order: WorkshopOrder, to: 'at_shop' | 'diagnosed' | 'repairing' | 'ready', photos: PhotoFile[], note: string | null): Promise<void>;
  /** Hand it back: the customer's delivery code and a photo. This finishes the job. */
  workshopDeliver(order: WorkshopOrder, code: string, photos: PhotoFile[], note: string | null): Promise<void>;
  /** End an inspection visit with advice only: nothing to fix, the customer pays the visit fee. */
  submitAdvice(jobId: string, note: string): Promise<void>;
  /** Record that the customer paid the bill in cash. Safe to repeat. */
  collectCash(jobId: string): Promise<PaymentReceipt>;
  /** Earnings, cash to settle, unpaid jobs and the pro's rating. */
  earnings(): Promise<ProEarnings>;
  /** Ask the Fixzeo safety team for help on this job (see BookingClient.raiseSos). */
  raiseSos(jobId: string, where: DeviceLocation | null): Promise<string>;
  /** Share the phone's position while on an accepted or on-the-way job; ignored at other times. */
  pingLocation(where: DeviceLocation): Promise<void>;
  /** Ask the customer for another visit (the job runs over more than one day). Returns the request id. */
  requestExtension(jobId: string, input: ExtensionInput): Promise<string>;
  /** The four checks, in order, with "not_started" for any the pro has not sent yet. */
  verification(): Promise<VerificationCheck[]>;
  /** Send ID details: document type and its last 4 characters only, with the pro's consent. */
  submitIdentity(document: IdDocument, last4: string, consent: boolean): Promise<void>;
  /** Upload a selfie and send it for review. */
  submitSelfie(photo: PhotoFile): Promise<void>;

  // Crews
  myCrew(): Promise<MyCrew>;
  createCrew(name: string): Promise<void>;
  inviteMember(phone: string): Promise<void>;
  cancelInvite(inviteId: string): Promise<void>;
  respondInvite(inviteId: string, accept: boolean): Promise<void>;
  leaveCrew(): Promise<void>;
  removeMember(proId: string): Promise<void>;
  /** Ask a teammate to come along ('join') or to take the job ('transfer'). */
  askMember(jobId: string, proId: string, kind: CrewRequestKind): Promise<void>;
  cancelRequest(requestId: string): Promise<void>;
  /** Answer a teammate's request. */
  answerRequest(requestId: string, accept: boolean): Promise<void>;
  /** A partner stops going along (himself), or the job's expert takes him off. */
  partnerOff(jobId: string, proId: string): Promise<void>;
  /** Member: "Can't go", the job goes back to the leader. */
  returnJob(jobId: string): Promise<void>;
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
