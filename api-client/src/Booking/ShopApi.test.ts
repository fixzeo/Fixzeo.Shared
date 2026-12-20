import { describe, expect, it } from 'vitest';

import { mapCaseMaterials, mapJobBill, mapOptionLine, toNeedPayload, type RawCaseMaterials } from './ShopApi';

describe('toNeedPayload', () => {
  it('sends only what the expert stated', () => {
    expect(toNeedPayload({ partId: 'p1', qty: 2 })).toEqual({ part_id: 'p1', qty: 2 });
    expect(toNeedPayload({ partId: 'p1', qty: 2, brand: 'Havells', specs: { steps: '5' }, note: 'Hall fan', itemId: 'i1' })).toEqual({
      part_id: 'p1',
      qty: 2,
      brand: 'Havells',
      specs: { steps: '5' },
      note: 'Hall fan',
      item_id: 'i1',
    });
  });

  it('leaves out empty specifications and blank text', () => {
    expect(toNeedPayload({ partId: 'p1', qty: 1, brand: '', specs: {} })).toEqual({ part_id: 'p1', qty: 1 });
  });
});

describe('mapOptionLine', () => {
  it('reads a line that has no product detail (an older server)', () => {
    const l = mapOptionLine({ part_id: 'p1', qty: 2, price_paise: 100, available_qty: 5, enough: true });
    expect(l.inventoryId).toBeNull();
    expect(l.match).toBeNull();
    expect(l.products).toEqual([]);
  });

  it('reads the product and its match level', () => {
    const l = mapOptionLine({
      part_id: 'p1',
      qty: 2,
      price_paise: 17000,
      available_qty: 10,
      enough: true,
      inventory_id: 'inv1',
      product_name: 'Havells 5-step',
      brand: 'Havells',
      model: 'R5',
      specs: { steps: '5' },
      photo: 's/1.jpg',
      match: 'unconfirmed',
      products: [
        { inventory_id: 'inv1', name: 'Havells 5-step', brand: 'Havells', model: 'R5', specs: null, photo: null, price_paise: 17000, available_qty: 10, enough: true, match: 'unconfirmed' },
      ],
    });
    expect(l.match).toBe('unconfirmed');
    expect(l.products[0]?.specs).toEqual({});
    expect(l.products[0]?.pricePaise).toBe(17000);
  });
});

describe('mapJobBill', () => {
  it('shows local material as its own line and defaults to zero for an older server', () => {
    const base = { status: 'due', method: null, labour_paise: 100, parts_paise: 0, priority_paise: 0, materials_paise: 50, total_paise: 150, open_materials: 0, pro_paise: null } as const;
    expect(mapJobBill({ ...base }).localMaterialsPaise).toBe(0);
    expect(mapJobBill({ ...base, local_materials_paise: 420, total_paise: 570 }).localMaterialsPaise).toBe(420);
  });
});

describe('mapCaseMaterials', () => {
  const raw: RawCaseMaterials = {
    request_id: 'r1',
    status: 'open',
    origin: 'service',
    approved_at: null,
    billable_paise: 0,
    local_billable_paise: 420,
    unresolved: 2,
    blocked_by_staff: true,
    local_allowed: true,
    items: [
      {
        id: 'i1', part_id: 'p1', name_en: 'Clamp', name_hi: 'क्लैंप', unit: 'piece', status: 'approved_local', extra: false,
        qty_needed: 2, qty_confirmed: 0, qty_handed: null, qty_received: null, qty_issued: 0, qty_consumed: 0,
        qty_return_sent: 0, qty_return_received: 0, est_unit_price_paise: null, issue_price_paise: null, approved_qty: 2,
        approved_unit_price_paise: 5000, approval_needed: false, order_id: null, shop_id: null, shop_name: null,
        shop_address: null, shop_phone: null, reserve_until: null,
        source: 'local', local_shop_name: 'Gupta Hardware', local_product: 'Brass clamp', need_specs: { size: '20mm' }, blocked: false,
      },
    ],
  };

  it('keeps the local purchase and the block state', () => {
    const m = mapCaseMaterials(raw);
    expect(m?.localBillablePaise).toBe(420);
    expect(m?.unresolved).toBe(2);
    expect(m?.blockedByStaff).toBe(true);
    expect(m?.localAllowed).toBe(true);
    const i = m?.items[0];
    expect(i?.source).toBe('local');
    expect(i?.localShopName).toBe('Gupta Hardware');
    expect(i?.needSpecs).toEqual({ size: '20mm' });
    expect(i?.status).toBe('approved_local');
  });

  it('treats a booking from an older server as partner material that is not blocked', () => {
    const { source: _s, local_shop_name: _l, local_product: _p, need_specs: _n, ...rest } = raw.items[0]!;
    const m = mapCaseMaterials({ ...raw, local_billable_paise: undefined, unresolved: undefined, blocked_by_staff: undefined, local_allowed: undefined, items: [{ ...rest, status: 'awaiting_shop' }] });
    expect(m?.items[0]?.source).toBe('partner');
    expect(m?.items[0]?.blocked).toBe(false);
    expect(m?.unresolved).toBe(0);
    expect(m?.localAllowed).toBe(false);
  });
});
