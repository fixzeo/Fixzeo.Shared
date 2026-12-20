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

  it('refuses an extra day for a Direct Service, whatever the reason', async () => {
    await pro.setOnline(true);
    const now = (await pro.offers())[0]!;
    await pro.accept(now.jobId);
    for (const step of ['en_route', 'arrived'] as const) await pro.advance(now.jobId, step);
    await pro.advance(now.jobId, 'started', '4821');
    const slotStart = getBookableSlotDays()[1]!.slots.find((s) => s.available)!.start;
    await expect(pro.requestExtension(now.jobId, { reason: 'drying_time', done: 'Wall plastered', left: 'Paint it', slotStart })).rejects.toEqual(
      new BookingError('not_allowed_for_quick_fix'),
    );
    await expect(pro.requestExtension(now.jobId, { reason: 'waiting_for_material', done: 'Wall plastered', left: 'Paint it', slotStart })).rejects.toEqual(
      new BookingError('not_allowed_for_quick_fix'),
    );
  });

  it('books the next visit when the customer approves another day on an inspection', async () => {
    await pro.setOnline(true);
    const id = await startInspection();
    const slotStart = getBookableSlotDays()[1]!.slots.find((s) => s.available)!.start;
    await expect(pro.requestExtension(id, { reason: 'drying_time', done: 'x', left: 'Paint', slotStart })).rejects.toEqual(
      new BookingError('invalid_extension'),
    );
    await pro.requestExtension(id, { reason: 'waiting_for_material', done: 'Wall plastered', left: 'Paint it', slotStart });
    later(5000);
    const job = (await pro.jobs()).find((j) => j.jobId === id)!;
    expect([job.status, job.visitNo, job.requestedNow, job.slotStart, job.handover?.left]).toEqual(['accepted', 2, false, slotStart, 'Paint it']);
  });

  async function startInspection() {
    await pro.setOnline(true);
    const inspection = (await pro.offers())[1]!;
    await pro.accept(inspection.jobId);
    const id = inspection.jobId;
    await pro.advance(id, 'en_route');
    await pro.advance(id, 'arrived');
    await pro.advance(id, 'started', '4821');
    return id;
  }

  it('puts parts on a quote at the list price, and pays the pro all of them', async () => {
    const id = await startInspection();
    const parts = await pro.quoteParts(id);
    expect(parts.length).toBeGreaterThan(2);
    const [option] = await pro.quoteOptions(id);
    const part = parts[0]!;
    await expect(pro.submitQuote(id, [{ serviceId: option!.serviceId, quantity: 1, unitPricePaise: option!.minPaise }], null, [{ partId: 'nope', quantity: 1 }])).rejects.toEqual(
      new BookingError('invalid_items'),
    );
    await pro.submitQuote(id, [{ serviceId: option!.serviceId, quantity: 1, unitPricePaise: option!.minPaise }], 'Burnt MCB', [{ partId: part.partId, quantity: 2 }]);
    const quoted = (await pro.jobs()).find((j) => j.jobId === id)!;
    expect(quoted.quote?.partsTotalPaise).toBe(part.pricePaise * 2);
    expect(quoted.quote?.totalPaise).toBe(option!.minPaise + part.pricePaise * 2);
    later(7000);
    await pro.advance(id, 'work_done');
    // Cash: 80% of labour plus every part rupee; Fixzeo gets the rest.
    const receipt = await pro.collectCash(id);
    expect(receipt.partsPaise).toBe(part.pricePaise * 2);
    expect(receipt.proPaise).toBe(Math.round(option!.minPaise * 0.8) + part.pricePaise * 2);
    expect(receipt.proPaise + receipt.fixzeoPaise).toBe(receipt.totalPaise);
    expect((await pro.collectCash(id)).totalPaise).toBe(receipt.totalPaise);
    const earnings = await pro.earnings();
    expect([earnings.jobsPaid, earnings.totalPaise]).toEqual([1, receipt.proPaise]);
    expect(earnings.unpaid.some((u) => u.jobId === id)).toBe(false);
  });

  it('lists a finished job as unpaid until the cash is recorded', async () => {
    const id = await startInspection();
    await pro.submitAdvice(id, 'Only a loose bulb holder. Any shop sells one.');
    expect((await pro.jobs()).some((j) => j.jobId === id)).toBe(false);
    expect((await pro.earnings()).unpaid.some((u) => u.jobId === id)).toBe(true);
    await expect(pro.submitAdvice(id, 'again')).rejects.toBeInstanceOf(BookingError);
    expect((await pro.collectCash(id)).totalPaise).toBe(9900);
    expect((await pro.earnings()).unpaid.some((u) => u.jobId === id)).toBe(false);
  });

  it('keeps the parts the pro says he brings, and suggests shops on the way', async () => {
    await pro.setOnline(true);
    const now = (await pro.offers())[0]!;
    await pro.accept(now.jobId);
    await expect(pro.setBringing(now.jobId, [{ partId: 'nope', quantity: 1 }])).rejects.toEqual(new BookingError('invalid_items'));
    await expect(pro.setBringing(now.jobId, [{ partId: 'dev-p-capacitor', quantity: 11 }])).rejects.toEqual(new BookingError('invalid_items'));
    await pro.setBringing(now.jobId, [{ partId: 'dev-p-capacitor', quantity: 2 }]);
    const job = (await pro.jobs()).find((j) => j.jobId === now.jobId)!;
    expect(job.bringing.map((b) => [b.partId, b.quantity, b.pricePaise])).toEqual([['dev-p-capacitor', 2, 6000]]);
    await pro.setBringing(now.jobId, []);
    expect((await pro.jobs()).find((j) => j.jobId === now.jobId)!.bringing).toEqual([]);
    const shops = await pro.nearbyShops(now.jobId);
    expect(shops.length).toBeGreaterThan(0);
    expect(shops[0]!.detourM).toBeLessThanOrEqual(shops[shops.length - 1]!.detourM);
    await expect(pro.nearbyShops('other-job')).rejects.toBeInstanceOf(BookingError);
  });
  it('picks appliances, links to a partner shop, and is approved by staff later', async () => {
    await pro.apply('Ravi Teja', ['electrical']);
    await expect(pro.setAppliances(['toaster'])).rejects.toEqual(new BookingError('invalid_appliances'));
    await expect(pro.requestShopLink('dev-shop-w1', ['grinder'])).rejects.toEqual(new BookingError('invalid_appliances'));
    await pro.setAppliances(['grinder', 'mixer', 'fridge']);
    let setup = await pro.applianceSetup();
    expect(setup.types).toEqual(['grinder', 'mixer', 'fridge']);
    expect(setup.shops.length).toBeGreaterThan(0);
    await expect(pro.requestShopLink('dev-shop-w1', ['fridge'])).rejects.toEqual(new BookingError('invalid_appliances'));
    await pro.requestShopLink('dev-shop-w1', ['grinder', 'mixer']);
    await expect(pro.requestShopLink('dev-shop-w1', ['grinder'])).rejects.toEqual(new BookingError('link_exists'));
    setup = await pro.applianceSetup();
    expect(setup.links.map((l) => l.status)).toEqual(['pending']);
    later(11_000);
    setup = await pro.applianceSetup();
    expect(setup.links.map((l) => l.status)).toEqual(['approved']);
    await pro.cancelShopLink(setup.links[0]!.id);
    expect((await pro.applianceSetup()).links).toEqual([]);
  });
});
