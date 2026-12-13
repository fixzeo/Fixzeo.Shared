import { getBookableSlotDays } from '@fixzeo/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDevAuthClient, createMemoryStorage, DEV_OTP } from '../Auth/DevAuthClient';
import { BookingError } from './BookingTypes';
import { createDevProClient } from './ProClients';

describe('dev pro client', () => {
  const storage = createMemoryStorage();
  const auth = createDevAuthClient({ role: 'pro', storage, latencyMs: 0 });
  const pro = createDevProClient({ storage });
  const t0 = new Date('2026-12-14T05:00:00Z');
  const later = (ms: number) => vi.setSystemTime(new Date(t0.getTime() + ms));

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(t0);
    await auth.sendOtp('9999900002');
    await auth.verifyOtp('9999900002', DEV_OTP);
  });
  afterEach(() => vi.useRealTimers());

  it('waits for staff after ID and selfie, then becomes active', async () => {
    await pro.apply('Ravi Teja', ['electrical']);
    await pro.submitIdentity('pan', 'AB12', true);
    await pro.submitSelfie({ uri: 'file://selfie.jpg', mimeType: 'image/jpeg' });
    expect((await pro.getProfile())?.status).toBe('verifying');
    expect((await pro.verification()).map((c) => c.status)).toEqual(['passed', 'passed', 'submitted', 'submitted']);
    later(11_000);
    expect((await pro.getProfile())?.status).toBe('active');
  });

  it('brings alerts when online; one is taken by someone else', async () => {
    await pro.setOnline(true);
    const offers = await pro.offers();
    expect(offers).toHaveLength(3);
    await expect(pro.accept(offers[2]!.jobId)).rejects.toEqual(new BookingError('offer_taken'));
    await pro.decline(offers[0]!.jobId);
    expect(await pro.offers()).toHaveLength(1);
    later(50_000);
    expect(await pro.offers()).toHaveLength(0);
  });

  it('runs an inspection visit: start code, quote, approval, done', async () => {
    await pro.setOnline(true);
    const inspection = (await pro.offers())[1]!;
    await pro.accept(inspection.jobId);
    const id = inspection.jobId;
    await pro.advance(id, 'en_route');
    await pro.advance(id, 'arrived');
    await expect(pro.advance(id, 'started', '1111')).rejects.toEqual(new BookingError('wrong_code'));
    await pro.advance(id, 'started', '4821');
    expect((await pro.jobs()).find((j) => j.jobId === id)?.caseStatus).toBe('inspected');

    const [option] = await pro.quoteOptions(id);
    expect(option!.maxPaise).toBe(option!.minPaise * 2);
    await expect(pro.submitQuote(id, [{ serviceId: option!.serviceId, quantity: 1, unitPricePaise: option!.maxPaise + 100 }], null)).rejects.toEqual(
      new BookingError('price_out_of_range'),
    );
    await pro.submitQuote(id, [{ serviceId: option!.serviceId, quantity: 1, unitPricePaise: option!.minPaise }], 'Seal the roof joint');
    await expect(pro.advance(id, 'work_done')).rejects.toEqual(new BookingError('quote_not_approved'));
    expect(await pro.raiseSos(id, null)).toBe(`sos-${id}`);
    later(7000);
    const approved = (await pro.jobs()).find((j) => j.jobId === id);
    expect([approved?.caseStatus, approved?.estimatePaise]).toEqual(['approved', option!.minPaise]);
    await pro.advance(id, 'work_done');
    expect((await pro.jobs()).some((j) => j.jobId === id)).toBe(false);
  });

  it('books the next visit when the customer approves another day', async () => {
    await pro.setOnline(true);
    const now = (await pro.offers())[0]!;
    await pro.accept(now.jobId);
    for (const step of ['en_route', 'arrived'] as const) await pro.advance(now.jobId, step);
    await pro.advance(now.jobId, 'started', '4821');
    const slotStart = getBookableSlotDays()[1]!.slots.find((s) => s.available)!.start;
    await expect(pro.requestExtension(now.jobId, { reason: 'drying_time', done: 'x', left: 'Paint', slotStart })).rejects.toEqual(
      new BookingError('invalid_extension'),
    );
    await pro.requestExtension(now.jobId, { reason: 'drying_time', done: 'Wall plastered', left: 'Paint it', slotStart });
    later(5000);
    const job = (await pro.jobs()).find((j) => j.jobId === now.jobId)!;
    expect([job.status, job.visitNo, job.requestedNow, job.slotStart, job.handover?.left]).toEqual(['accepted', 2, false, slotStart, 'Paint it']);
  });
});
