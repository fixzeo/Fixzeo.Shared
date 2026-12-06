/**
 * Money helpers. All amounts are integer paise (1 rupee = 100 paise). Never use floats for money.
 * The same split is applied on the server when it writes ledger rows; keep both in sync.
 */

export type Paise = number;

/** Basis points: 10_000 bps = 100%. */
export const SPLIT_BPS = {
  gateway: 200, // 2%
  fixzeo: 1800, // 18%
  pro: 8000, // 80%
} as const;

export interface LabourSplit {
  total: Paise;
  pro: Paise;
  fixzeo: Paise;
  gateway: Paise;
}

function assertPaise(value: number, name = 'amount'): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer number of paise, got ${value}`);
  }
}

/**
 * Split a labour amount between the pro (80%), Fixzeo (18%) and the payment gateway (2%).
 * Gateway and Fixzeo shares are rounded; the pro receives the remainder so the parts always sum exactly to the total.
 */
export function splitLabour(totalPaise: Paise): LabourSplit {
  assertPaise(totalPaise, 'totalPaise');
  const gateway = Math.round((totalPaise * SPLIT_BPS.gateway) / 10_000);
  const fixzeo = Math.round((totalPaise * SPLIT_BPS.fixzeo) / 10_000);
  const pro = totalPaise - gateway - fixzeo;
  return { total: totalPaise, pro, fixzeo, gateway };
}

export function rupeesToPaise(rupees: number): Paise {
  const paise = Math.round(rupees * 100);
  assertPaise(paise, 'rupees');
  return paise;
}

/** Format paise for display, e.g. 123400 -> "₹1,234" and 123450 -> "₹1,234.50". */
export function formatRupees(paise: Paise): string {
  assertPaise(paise, 'paise');
  const rupees = paise / 100;
  const hasFraction = paise % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}
