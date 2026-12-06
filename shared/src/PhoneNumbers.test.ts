import { describe, expect, it } from 'vitest';

import { formatIndianMobile, isValidIndianMobile, normalizeIndianMobile } from './PhoneNumbers';

describe('normalizeIndianMobile', () => {
  it.each([
    ['9876543210', '+919876543210'],
    ['98765 43210', '+919876543210'],
    ['+91 98765-43210', '+919876543210'],
    ['919876543210', '+919876543210'],
    ['09876543210', '+919876543210'],
    ['6000000000', '+916000000000'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeIndianMobile(input)).toBe(expected);
  });

  it.each(['', '12345', '5876543210', '98765432101', 'abcdefghij', '+1 9876543210'])('rejects %s', (input) => {
    expect(normalizeIndianMobile(input)).toBeNull();
    expect(isValidIndianMobile(input)).toBe(false);
  });
});

describe('formatIndianMobile', () => {
  it('groups digits for display', () => {
    expect(formatIndianMobile('+919876543210')).toBe('+91 98765 43210');
  });
});
