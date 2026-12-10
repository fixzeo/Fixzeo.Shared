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
      items: [{ serviceId: 'dev-pl_basin_blocked', quantity: 2 }],
      slotStart: firstSlot(),
    };
    await booking.book(input);
    await booking.book(input); // retry
    const list = await booking.listBookings();
    expect(list.filter((b) => b.id === 'case-1')).toHaveLength(1);
    expect(list[0]!.estimatePaise).toBe(23_800);
  });

  it('refuses a quick fix below the minimum', async () => {
    const [home] = await booking.getHomes();
    await expect(
      booking.book({
        id: 'case-2',
        homeId: home!.id,
        trade: 'electrical',
        items: [{ serviceId: 'dev-el_bulb_replace', quantity: 1 }],
        slotStart: firstSlot(),
      }),
    ).rejects.toEqual(new BookingError('below_minimum'));
  });

  it('refuses an after-inspection service booked directly', async () => {
    const [home] = await booking.getHomes();
    await expect(
      booking.book({
        id: 'case-3',
        homeId: home!.id,
        trade: 'electrical',
        items: [{ serviceId: 'dev-el_room_rewiring', quantity: 1 }],
        slotStart: firstSlot(),
      }),
    ).rejects.toEqual(new BookingError('invalid_items'));
  });

  it('prices the catalogue by city tier', async () => {
    const fan = async (tier: 1 | 2 | 3) => (await booking.getCatalog(tier)).find((s) => s.code === 'el_ceiling_fan_install')!.pricePaise;
    expect([await fan(1), await fan(2), await fan(3)]).toEqual([14_900, 11_900, 8_900]);
  });

  it('only lets a waiting quote be approved or declined', async () => {
    await expect(booking.respondQuote('case-1', true)).rejects.toEqual(new BookingError('invalid_step'));
    await expect(booking.respondQuote('no-such-case', true)).rejects.toEqual(new BookingError('not_found'));
  });

  it('cancels an open booking', async () => {
    await booking.cancel('case-1');
    expect((await booking.getBooking('case-1')).status).toBe('cancelled');
    await expect(booking.cancel('case-1')).rejects.toBeInstanceOf(BookingError);
  });
});
