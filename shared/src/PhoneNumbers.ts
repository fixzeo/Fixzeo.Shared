/**
 * Indian mobile number helpers. We store and send numbers in E.164 form: +91XXXXXXXXXX.
 * Valid Indian mobile numbers have 10 digits and start with 6, 7, 8 or 9.
 */

const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/** Returns +91XXXXXXXXXX, or null if the input is not a valid Indian mobile number. Accepts spaces, dashes, +91, 91 or a leading 0. */
export function normalizeIndianMobile(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return INDIAN_MOBILE.test(digits) ? `+91${digits}` : null;
}

export function isValidIndianMobile(input: string): boolean {
  return normalizeIndianMobile(input) !== null;
}

/** "+919876543210" -> "+91 98765 43210". Returns the input unchanged if it is not a valid number. */
export function formatIndianMobile(e164: string): string {
  const n = normalizeIndianMobile(e164);
  if (!n) return e164;
  const d = n.slice(3);
  return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
}
