import { getBookableSlotDays } from '@fixzeo/shared';
import { beforeEach, describe, expect, it } from 'vitest';

import { createDevAuthClient, createMemoryStorage, DEV_OTP } from '../Auth/DevAuthClient';
import { createDevBookingClient } from './DevBookingClient';
import { BookingError } from './BookingTypes';

function firstSlot() {
  return getBookableSlotDays()[0]!.slots.find((s) => s.available)!.start;
}

describe('dev booking client', () => {
  const storage = createMemoryStorage();
  const auth = createDevAuthClient({ role: 'customer', storage, latencyMs: 0 });
  const booking = createDevBookingClient({ storage, latencyMs: 0 });

  beforeEach(async () => {
    await auth.sendOtp('9999900001');
    await auth.verifyOtp('9999900001', DEV_OTP);
    await auth.saveName('Asha');
    await auth.addHome({ label: 'Home', addressLine: 'B-204, Green Park', pincode: '411045' });
  });

  it('books a quick fix priced from the catalogue, once', async () => {
    const [home] = await booking.getHomes();
    const input = {
      id: 'case-1',
      homeId: home!.id,
      trade: 'plumbing' as const,
      items: [{ serviceId: 'dev-tap_repair', quantity: 2 }],
      slotStart: firstSlot(),
    };
    await booking.book(input);
    await booking.book(input); // retry
    const list = await booking.listBookings();
    expect(list.filter((b) => b.id === 'case-1')).toHaveLength(1);
    expect(list[0]!.estimatePaise).toBe(19_800);
  });

  it('refuses a quick fix below the minimum', async () => {
    const [home] = await booking.getHomes();
    await expect(
      booking.book({
        id: 'case-2',
        homeId: home!.id,
        trade: 'electrical',
        items: [{ serviceId: 'dev-switch_socket_replace', quantity: 1 }],
        slotStart: firstSlot(),
      }),
    ).rejects.toEqual(new BookingError('below_minimum'));
  });

  it('cancels an open booking', async () => {
    await booking.cancel('case-1');
    expect((await booking.getBooking('case-1')).status).toBe('cancelled');
    await expect(booking.cancel('case-1')).rejects.toBeInstanceOf(BookingError);
  });
});
