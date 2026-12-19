/**
 * Shared domain constants. The database enums in the Fixzeo.API repo (api/supabase/migrations) must match these.
 * Source of truth for the rules: docs/MasterPlan.pdf
 */

export const ROLES = ['customer', 'pro', 'ops', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const CITY_TIERS = [1, 2, 3] as const;
export type CityTier = (typeof CITY_TIERS)[number];

export const TRADES = ['plumbing', 'electrical', 'carpentry', 'waterproofing', 'cleaning', 'furniture_assembly', 'appliances'] as const;
export type Trade = (typeof TRADES)[number];

export const JOB_TYPES = ['quick_fix', 'diagnose_and_fix', 'project', 'business_contract', 'after_inspection'] as const;
export type JobType = (typeof JOB_TYPES)[number];

/** Case: one home problem, even across trades. Plan section 34.3. */
export const CASE_STATUSES = [
  'new',
  'triaged',
  'inspection_booked',
  'inspected',
  'quoted',
  'approved',
  'scheduled',
  'in_progress',
  'completed',
  'closed',
  'cancelled',
  'lost',
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

/** Quick-fix job life cycle. Plan section 34.3. */
export const JOB_STATUSES = [
  'requested',
  'matched',
  'accepted',
  'en_route',
  'arrived',
  'started',
  'work_done',
  'paid',
  'closed',
  'cancelled',
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'created',
  'captured',
  'held',
  'released',
  'refunded',
  'disputed',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PRO_LEVELS = [1, 2, 3, 4] as const;
export type ProLevel = (typeof PRO_LEVELS)[number];

/** Guarantee period in days by job kind. Plan section 8.6. */
export const GUARANTEE_DAYS = {
  quick_fix: 30,
  repair: 90,
  waterproofing: 365,
} as const;

/** Matching: how many pros are alerted at once and how long they have to accept. Plan section 9.1. */
export const MATCHING = {
  alertCount: 3,
  acceptWindowSeconds: 45,
  widenAfterSeconds: 60,
  defaultRadiusKm: 5,
  widenedRadiusKm: 10,
  weights: {
    proximity: 0.3,
    tradeRating: 0.25,
    overallRating: 0.2,
    completionRate: 0.15,
    responseTime: 0.1,
  },
} as const;

export const MIN_BOOKING_PAISE = 149_00;
/** The most a customer can add as a priority fee for a faster expert (Rs 100). The server checks the same limit. */
export const MAX_PRIORITY_PAISE = 100_00;
/** Quick amounts offered for the priority fee, in paise (Rs 10, 20, 30). */
export const PRIORITY_STEPS_PAISE = [10_00, 20_00, 30_00] as const;
export const CANCELLATION_FEE_PAISE = 49_00;
