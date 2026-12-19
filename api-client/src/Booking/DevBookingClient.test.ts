import { getBookableSlotDays } from '@fixzeo/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

  describe('instant demo jobs', () => {
    const t0 = new Date('2026-12-14T05:00:00Z');
    const later = (s: number) => vi.setSystemTime(new Date(t0.getTime() + s * 1000));
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(t0);
    });
    afterEach(() => vi.useRealTimers());

    async function bookNow(id: string, trade: 'electrical' | 'plumbing' | 'carpentry', serviceId: string) {
      const [home] = await booking.getHomes();
      await booking.book({ id, homeId: home!.id, trade, items: [{ serviceId, quantity: 2 }], slotStart: null });
    }

    it('plays the whole job and completes the booking', async () => {
      await bookNow('now-el', 'electrical', 'dev-el_ceiling_fan_install');
      const steps: [number, string][] = [[2, 'requested'], [10, 'accepted'], [25, 'en_route'], [45, 'arrived'], [60, 'started'], [80, 'work_done']];
      for (const [s, status] of steps) {
        later(s);
        expect((await booking.liveStatus('now-el'))?.status).toBe(status);
      }
      expect((await booking.getBooking('now-el')).status).toBe('completed');
      later(30);
      expect((await booking.liveLocation('now-el'))?.expert).not.toBeNull();
    });

    it('asks for another day on plumbing and books visit 2 when approved', async () => {
      await bookNow('now-pl', 'plumbing', 'dev-pl_basin_blocked');
      later(70);
      const live = await booking.liveStatus('now-pl');
      expect(live?.status).toBe('started');
      expect(live?.extension).not.toBeNull();
      await booking.respondExtension(live!.extension!.id, true);
      const next = await booking.liveStatus('now-pl');
      expect([next?.status, next?.visitNo, next?.extension]).toEqual(['accepted', 2, null]);
      expect(next?.nextVisit?.start).toBe(live!.extension!.slotStart);
    });

    it('adds a priority fee to a searching booking, only upwards and in whole rupees', async () => {
      await bookNow('now-fee', 'plumbing', 'dev-pl_basin_blocked');
      await booking.addPriority('now-fee', 2000);
      expect((await booking.getBooking('now-fee')).priorityPaise).toBe(2000);
      await expect(booking.addPriority('now-fee', 1000)).rejects.toEqual(new BookingError('invalid_amount'));
      await expect(booking.addPriority('now-fee', 2050)).rejects.toEqual(new BookingError('invalid_amount'));
      await expect(booking.addPriority('now-fee', 12000)).rejects.toEqual(new BookingError('invalid_amount'));
      await booking.addPriority('now-fee', 3000);
      expect((await booking.getBooking('now-fee')).priorityPaise).toBe(3000);
    });

    it('runs out of experts on carpentry, then moves to a time slot', async () => {
      await bookNow('now-cp', 'carpentry', 'dev-cp_lock_repair');
      later(10);
      expect((await booking.liveStatus('now-cp'))?.searchExpired).toBe(true);
      await expect(booking.retryNowSearch('now-cp')).rejects.toEqual(new BookingError('no_expert_nearby'));
      vi.useRealTimers();
      await booking.moveNowToSlot('now-cp', firstSlot());
      expect(await booking.liveStatus('now-cp')).toBeNull();
      expect((await booking.getBooking('now-cp')).status).toBe('new');
    });
  });

  it('keeps up to 4 photos on a booking and refuses more', async () => {
    const [home] = await booking.getHomes();
    await booking.book({ id: 'case-photos', homeId: home!.id, trade: 'plumbing', items: [{ serviceId: 'dev-pl_basin_blocked', quantity: 2 }], slotStart: firstSlot() });
    const shot = (n: number) => ({ photo: { uri: `file://p${n}.jpg`, mimeType: 'image/jpeg' }, kind: 'problem' as const });
    await booking.attachPhotos('case-photos', [shot(1), { ...shot(2), kind: 'model_sticker' }]);
    expect((await booking.getBooking('case-photos')).photos.map((p) => p.kind)).toEqual(['problem', 'model_sticker']);
    await expect(booking.attachPhotos('case-photos', [shot(3), shot(4), shot(5)])).rejects.toEqual(new BookingError('invalid_photos'));
    await expect(booking.attachPhotos('nope', [shot(1)])).rejects.toEqual(new BookingError('not_found'));
  });
  it('books several appliances in one visit, as an inspection', async () => {
    const [home] = await booking.getHomes();
    const appliances = [
      { type: 'grinder', brand: 'Preethi', ageYears: 3, fault: 'ap_grinder_fix', problem: 'Not spinning' },
      { type: 'mixer', brand: null, ageYears: null, fault: 'ap_mixer_fix', problem: 'Jar leaks' },
    ];
    await booking.book({ id: 'ap-1', homeId: home!.id, trade: 'appliances', items: [], slotStart: firstSlot(), appliances });
    const made = (await booking.listBookings()).find((b) => b.id === 'ap-1')!;
    expect(made.jobType).toBe('diagnose_and_fix');
    expect(made.estimatePaise).toBe(9_900);
    expect(made.appliances.map((a) => a.type)).toEqual(['grinder', 'mixer']);
    expect(made.description).toContain('Grinder (Preethi, 3 yrs): Grinder repair - Not spinning');
  });

  it('refuses a bad appliance list or a booking for now', async () => {
    const [home] = await booking.getHomes();
    const base = { homeId: home!.id, trade: 'appliances' as const, items: [] };
    const ok = { type: 'fridge', brand: null, ageYears: null, fault: 'ap_fridge_fix', problem: '' };
    await expect(booking.book({ ...base, id: 'ap-2', slotStart: firstSlot(), appliances: [{ ...ok, type: 'toaster' }] })).rejects.toEqual(new BookingError('invalid_appliances'));
    await expect(booking.book({ ...base, id: 'ap-3', slotStart: firstSlot(), appliances: [ok, ok] })).rejects.toEqual(new BookingError('invalid_appliances'));
    await expect(booking.book({ ...base, id: 'ap-4', slotStart: firstSlot(), appliances: [{ ...ok, fault: 'ap_ac_service' }] })).rejects.toEqual(new BookingError('invalid_appliances'));
    await expect(booking.book({ ...base, id: 'ap-5', slotStart: null, appliances: [ok] })).rejects.toEqual(new BookingError('now_unavailable'));
    expect((await booking.applianceTypes()).map((t) => t.code)).toContain('washing_machine');
    expect(await booking.applianceCoverage()).toContain('fridge');
  });
});
