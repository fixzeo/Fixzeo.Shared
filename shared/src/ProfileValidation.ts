/** Validation for sign-up details. The database has matching CHECK constraints. */

/** Trim and collapse spaces. Accepts any script (English, Hindi, ...). */
export function normalizeFullName(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

/** 2-60 characters, at least two letters in any language, no digits. */
export function isValidName(input: string): boolean {
  const name = normalizeFullName(input);
  if (name.length < 2 || name.length > 60) return false;
  if (/\d/.test(name)) return false;
  return (name.match(/\p{L}/gu) ?? []).length >= 2;
}

/** Indian PIN code: 6 digits, not starting with 0. */
export function isValidPincode(input: string): boolean {
  return /^[1-9]\d{5}$/.test(input.trim());
}

export const HOME_LABELS = ['Home', 'Office', 'Other'] as const;
export type HomeLabel = (typeof HOME_LABELS)[number];

export interface NewHomeInput {
  label: HomeLabel;
  /** House / flat number and floor. */
  flat: string;
  /** Building, street, area. */
  area: string;
  landmark?: string;
  pincode: string;
}

export type NewHomeErrors = Partial<Record<'flat' | 'area' | 'landmark' | 'pincode', true>>;

export function validateNewHome(input: NewHomeInput): NewHomeErrors {
  const errors: NewHomeErrors = {};
  const flat = input.flat.trim();
  const area = input.area.trim();
  if (flat.length < 1 || flat.length > 80) errors.flat = true;
  if (area.length < 3 || area.length > 150) errors.area = true;
  if ((input.landmark ?? '').trim().length > 120) errors.landmark = true;
  if (!isValidPincode(input.pincode)) errors.pincode = true;
  return errors;
}

/** The single address line stored in the database: "flat, area". */
export function buildAddressLine(input: NewHomeInput): string {
  return `${input.flat.trim().replace(/\s+/g, ' ')}, ${input.area.trim().replace(/\s+/g, ' ')}`;
}
