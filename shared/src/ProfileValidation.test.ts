import { describe, expect, it } from 'vitest';

import { normalizeFullName, isValidName, isValidPincode, buildAddressLine, validateNewHome } from './ProfileValidation';

describe('names', () => {
  it('accepts English and Hindi names', () => {
    expect(isValidName('Asha Verma')).toBe(true);
    expect(isValidName('आशा वर्मा')).toBe(true);
    expect(isValidName("D'Souza")).toBe(true);
  });
  it('rejects empty, too short, digits and too long', () => {
    expect(isValidName('  ')).toBe(false);
    expect(isValidName('A')).toBe(false);
    expect(isValidName('Asha2')).toBe(false);
    expect(isValidName('a'.repeat(61))).toBe(false);
  });
  it('cleans spaces', () => {
    expect(normalizeFullName('  Asha   Verma ')).toBe('Asha Verma');
  });
});

describe('addresses', () => {
  const ok = { label: 'Home' as const, flat: 'B-204, 2nd floor', area: 'Green Park, Baner', pincode: '411045' };

  it('accepts a normal address', () => {
    expect(validateNewHome(ok)).toEqual({});
    expect(buildAddressLine(ok)).toBe('B-204, 2nd floor, Green Park, Baner');
  });
  it('flags each bad field', () => {
    expect(validateNewHome({ ...ok, flat: ' ', area: 'ab', pincode: '011045', landmark: 'x'.repeat(121) })).toEqual({
      flat: true,
      area: true,
      pincode: true,
      landmark: true,
    });
  });
  it('checks pincodes', () => {
    expect(isValidPincode('110001')).toBe(true);
    expect(isValidPincode('11000')).toBe(false);
    expect(isValidPincode('A10001')).toBe(false);
  });
});
