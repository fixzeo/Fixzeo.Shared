import { describe, expect, it } from 'vitest';

import { CUSTOMER_SLOT_DAYS_AHEAD, toIstDateString, getIstHour, isBookableSlot, getBookableSlotDays, formatSlotHours, getSlotsForDate, getTomorrowIstDate } from './BookingSlots';

// 7 Dec 2026, 09:00 IST = 03:30 UTC
const morning = new Date('2026-12-07T03:30:00Z');

describe('getBookableSlotDays', () => {
  it('lists today and the next 30 days in IST', () => {
    const days = getBookableSlotDays(morning);
    expect(days).toHaveLength(31);
    expect(days[0]!.date).toBe('2026-12-07');
    expect(days[30]!.date).toBe('2027-01-06');
  });

  it('gives tomorrow and any later date', () => {
    expect(getTomorrowIstDate(morning)).toBe('2026-12-08');
    expect(getSlotsForDate('2026-12-20', morning).every((s) => s.available)).toBe(true);
    expect(getSlotsForDate('2027-01-07', morning).some((s) => s.available)).toBe(false);
  });

  it('marks slots under 90 minutes away as unavailable', () => {
    const today = getBookableSlotDays(morning)[0]!;
    // 8 am has passed, 10 am is only 60 minutes away, 12 pm is fine.
    expect(today.slots.map((s) => s.available)).toEqual([false, false, true, true, true, true]);
  });

  it('sends slot times as UTC instants of IST hours', () => {
    const noon = getBookableSlotDays(morning)[0]!.slots[2]!;
    expect(noon.start).toBe('2026-12-07T06:30:00.000Z');
    expect(noon.end).toBe('2026-12-07T08:30:00.000Z');
    expect(noon.startHour).toBe(12);
  });

  it('starts from tomorrow late in the evening', () => {
    const lateNight = new Date('2026-12-07T17:00:00Z'); // 22:30 IST
    const days = getBookableSlotDays(lateNight);
    expect(days[0]!.date).toBe('2026-12-08');
    expect(days[0]!.slots.every((s) => s.available)).toBe(true);
  });

  it('uses the IST date just after midnight IST', () => {
    expect(toIstDateString(new Date('2026-12-07T18:45:00Z'))).toBe('2026-12-08'); // 00:15 IST
  });
});

describe('a customer booking', () => {
  it('offers today and tomorrow only', () => {
    const days = getBookableSlotDays(morning, CUSTOMER_SLOT_DAYS_AHEAD);
    expect(days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-08']);
  });

  it('refuses a slot two days away', () => {
    expect(isBookableSlot('2026-12-08T06:30:00Z', morning, CUSTOMER_SLOT_DAYS_AHEAD)).toBe(true); // tomorrow noon
    expect(isBookableSlot('2026-12-09T06:30:00Z', morning, CUSTOMER_SLOT_DAYS_AHEAD)).toBe(false); // the day after
    expect(isBookableSlot('2026-12-09T06:30:00Z', morning)).toBe(true); // other users of the rule keep 30 days
  });

  it('starts tomorrow late in the evening and still stops after it', () => {
    const lateNight = new Date('2026-12-07T17:00:00Z'); // 22:30 IST
    expect(getBookableSlotDays(lateNight, CUSTOMER_SLOT_DAYS_AHEAD).map((d) => d.date)).toEqual(['2026-12-08']);
  });
});

describe('isBookableSlot', () => {
  it('accepts a listed slot', () => {
    expect(isBookableSlot('2026-12-07T06:30:00Z', morning)).toBe(true);
  });
  it('refuses a time that is not a slot start', () => {
    expect(isBookableSlot('2026-12-07T07:30:00Z', morning)).toBe(false); // 1 pm IST
    expect(isBookableSlot('2026-12-07T06:45:00Z', morning)).toBe(false);
  });
  it('refuses slots too soon or too far ahead', () => {
    expect(isBookableSlot('2026-12-07T04:30:00Z', morning)).toBe(false); // 10 am, 60 min away
    expect(isBookableSlot('2027-01-06T12:30:00Z', morning)).toBe(true); // last day, 6 pm
    expect(isBookableSlot('2027-01-07T02:30:00Z', morning)).toBe(false); // day 31
  });
});

describe('labels', () => {
  it('formats slot windows', () => {
    expect(formatSlotHours(8)).toBe('8 – 10 am');
    expect(formatSlotHours(10)).toBe('10 am – 12 pm');
    expect(formatSlotHours(14)).toBe('2 – 4 pm');
    expect(formatSlotHours(18)).toBe('6 – 8 pm');
  });
  it('reads the IST hour of an instant', () => {
    expect(getIstHour('2026-12-07T08:30:00Z')).toBe(14);
  });
});
