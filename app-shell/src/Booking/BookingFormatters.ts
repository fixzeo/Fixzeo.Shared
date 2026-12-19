import type { LocalText } from '@fixzeo/api-client';
import type { Language, useTranslation } from '@fixzeo/i18n';
import { toIstDateString, getIstHour, formatSlotHours } from '@fixzeo/shared';

type TFunction = ReturnType<typeof useTranslation>['t'];
/**
 * The translation function typed loosely. The strings now have so many keys that TypeScript gives up
 * ("excessively deep") on checking each key literal in these helpers; the keys used here are plain
 * literals that exist in every language file.
 */
type LooseT = (key: string, options?: Record<string, unknown>) => string;
const loose = (t: TFunction) => t as unknown as LooseT;

export function getLocalizedText(text: LocalText, language: Language) {
  return text[language] || text.en;
}

/** Whole days from today (IST) to an IST date string. */
export function getDaysFromToday(date: string, now: Date = new Date()) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${toIstDateString(now)}T00:00:00Z`)) / 86_400_000);
}

/** "Today", "Tomorrow" or "Wed, 9 Dec" for an IST date (YYYY-MM-DD). */
export function formatRelativeDay(date: string, t: TFunction, now: Date = new Date()) {
  const offset = getDaysFromToday(date, now);
  if (offset === 0) return loose(t)('book.slot.today');
  if (offset === 1) return loose(t)('book.slot.tomorrow');
  return formatCalendarDate(date, t);
}

/** "Wed, 9 Dec" for an IST date (YYYY-MM-DD), always as a date. */
export function formatCalendarDate(date: string, t: TFunction) {
  const d = new Date(`${date}T00:00:00Z`);
  const tr = loose(t);
  const weekday = tr('dates.weekdays').split(',')[d.getUTCDay()];
  const month = tr('dates.months').split(',')[d.getUTCMonth()];
  return tr('dates.dayMonth', { weekday, day: d.getUTCDate(), month });
}

/** "Tomorrow, 10 am – 12 pm" for a slot start instant. */
export function formatSlotTime(slotStart: string, t: TFunction, now: Date = new Date()) {
  return `${formatRelativeDay(toIstDateString(new Date(slotStart)), t, now)}, ${formatSlotHours(getIstHour(slotStart))}`;
}

/** When a booking was made: "Today, 6:52 am" (India time). */
export function formatBookedAt(createdAt: string, t: TFunction, now: Date = new Date()) {
  const d = new Date(createdAt);
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).toLowerCase();
  return `${formatRelativeDay(toIstDateString(d), t, now)}, ${time}`;
}

/** Saved address labels are stored in English ("Home", "Office", "Other"); show them in the app language. */
export function translateHomeLabel(label: string, t: TFunction) {
  switch (label) {
    case 'Home':
      return loose(t)('onboarding.address.labelHome');
    case 'Office':
      return loose(t)('onboarding.address.labelOffice');
    case 'Other':
      return loose(t)('onboarding.address.labelOther');
    default:
      return label;
  }
}
