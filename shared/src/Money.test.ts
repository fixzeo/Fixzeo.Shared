import { describe, expect, it } from 'vitest';

import { formatRupees, rupeesToPaise, splitLabour } from './Money';

describe('splitLabour', () => {
  it('splits ₹1,000 into 80/18/2', () => {
    expect(splitLabour(100_000)).toEqual({ total: 100_000, pro: 80_000, fixzeo: 18_000, gateway: 2_000 });
  });

  it('always sums exactly to the total, giving rounding remainder to the pro', () => {
    for (const total of [0, 1, 7, 99, 14_901, 33_333, 1_234_567]) {
      const s = splitLabour(total);
      expect(s.pro + s.fixzeo + s.gateway).toBe(total);
      expect(s.pro).toBeGreaterThanOrEqual(0);
    }
  });

  it('rejects non-integer or negative amounts', () => {
    expect(() => splitLabour(10.5)).toThrow(RangeError);
    expect(() => splitLabour(-1)).toThrow(RangeError);
    expect(() => splitLabour(Number.NaN)).toThrow(RangeError);
  });
});

describe('formatting', () => {
  it('formats paise as Indian rupees', () => {
    expect(formatRupees(123_400)).toBe('₹1,234');
    expect(formatRupees(123_450)).toBe('₹1,234.50');
    expect(formatRupees(10_000_000)).toBe('₹1,00,000');
  });

  it('converts rupees to paise without float drift', () => {
    expect(rupeesToPaise(19.99)).toBe(1_999);
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30);
  });
});
