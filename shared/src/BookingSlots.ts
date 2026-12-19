/**
 * Booking time slots. The server checks the same rules in private.check_slot()
 * (Fixzeo.API repo: api/supabase/migrations/20261207100000_bookings.sql); keep both in sync.
 *
 * India has one time zone (UTC+5:30, no daylight saving), so IST is computed with a fixed offset
 * and works the same on every phone, whatever its own time zone.
 */

export const SLOT_START_HOURS = [8, 10, 12, 14, 16, 18] as const;
export const SLOT_HOURS = 2;
export const SLOT_MIN_LEAD_MINUTES = 90;
/** Latest bookable day: today plus this many days (the app offers tomorrow, or a custom date). */
export const SLOT_DAYS_AHEAD = 30;
/** A customer books for today or tomorrow only: the instant option comes first, a time slot is the backup. */
export const CUSTOMER_SLOT_DAYS_AHEAD = 1;

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface Slot {
  /** ISO time in UTC, sent to the server. */
  start: string;
  end: string;
  /** Hour in IST, e.g. 14 for the 2-4 pm slot. */
  startHour: number;
  available: boolean;
}

export interface SlotDay {
  /** IST calendar date, YYYY-MM-DD. */
  date: string;
  /** 0 = today, 1 = tomorrow, ... */
  offset: number;
  slots: Slot[];
}

/** IST calendar date (YYYY-MM-DD) of an instant. */
export function toIstDateString(instant: Date): string {
  return new Date(instant.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** The UTC instant of a given hour on an IST date. */
function istInstant(date: string, hour: number): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - IST_OFFSET_MS + hour * HOUR_MS);
}

/** IST date `offset` days after the IST date of `now`. */
export function addDaysToIstDate(date: string, offset: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10);
}

/** Slots of one IST date. Slots too soon are listed but not available. */
export function getSlotsForDate(date: string, now: Date = new Date(), daysAhead: number = SLOT_DAYS_AHEAD): Slot[] {
  const earliest = now.getTime() + SLOT_MIN_LEAD_MINUTES * 60 * 1000;
  const last = addDaysToIstDate(toIstDateString(now), daysAhead);
  return SLOT_START_HOURS.map((hour) => {
    const start = istInstant(date, hour);
    return {
      start: start.toISOString(),
      end: new Date(start.getTime() + SLOT_HOURS * HOUR_MS).toISOString(),
      startHour: hour,
      available: start.getTime() >= earliest && date <= last,
    };
  });
}

/** Today and every later day that can still be booked, each with its slots. */
export function getBookableSlotDays(now: Date = new Date(), daysAhead: number = SLOT_DAYS_AHEAD): SlotDay[] {
  const today = toIstDateString(now);
  const days: SlotDay[] = [];
  for (let offset = 0; offset <= daysAhead; offset++) {
    const date = addDaysToIstDate(today, offset);
    days.push({ date, offset, slots: getSlotsForDate(date, now, daysAhead) });
  }
  // Late in the evening today has nothing left; start the list tomorrow instead.
  return days[0]!.slots.some((s) => s.available) ? days : days.slice(1);
}

/** Tomorrow's IST date. */
export function getTomorrowIstDate(now: Date = new Date()): string {
  return addDaysToIstDate(toIstDateString(now), 1);
}

/** Same rule as the server: a slot start hour, at least 90 minutes away, within the booking window. */
export function isBookableSlot(start: string | Date, now: Date = new Date(), daysAhead: number = SLOT_DAYS_AHEAD): boolean {
  const instant = typeof start === 'string' ? new Date(start) : start;
  if (Number.isNaN(instant.getTime())) return false;
  const local = new Date(instant.getTime() + IST_OFFSET_MS);
  const onTheHour = local.getUTCMinutes() === 0 && local.getUTCSeconds() === 0 && local.getUTCMilliseconds() === 0;
  if (!onTheHour || !(SLOT_START_HOURS as readonly number[]).includes(local.getUTCHours())) return false;
  if (instant.getTime() < now.getTime() + SLOT_MIN_LEAD_MINUTES * 60 * 1000) return false;
  const lastDay = Date.parse(`${toIstDateString(now)}T00:00:00Z`) + daysAhead * DAY_MS;
  return Date.parse(`${toIstDateString(instant)}T00:00:00Z`) <= lastDay;
}

/** Slot label from its IST start hour: "8 – 10 am", "10 am – 12 pm", "2 – 4 pm". */
export function formatSlotHours(startHour: number): string {
  const endHour = startHour + SLOT_HOURS;
  const h12 = (h: number) => ((h + 11) % 12) + 1;
  const period = (h: number) => (h >= 12 ? 'pm' : 'am');
  return period(startHour) === period(endHour)
    ? `${h12(startHour)} – ${h12(endHour)} ${period(endHour)}`
    : `${h12(startHour)} ${period(startHour)} – ${h12(endHour)} ${period(endHour)}`;
}

/** IST start hour of a slot instant, e.g. 14. */
export function getIstHour(instant: string | Date): number {
  const ms = (typeof instant === 'string' ? new Date(instant) : instant).getTime();
  return new Date(ms + IST_OFFSET_MS).getUTCHours();
}
