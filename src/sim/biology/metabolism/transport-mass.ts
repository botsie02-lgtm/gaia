import { CONSUMPTION_QUANTUM_NG, NG_PER_KG, safeInteger } from './compartments.js';

/** Deliberately narrower than the hypothetical planner's safe integer range.
 * At this bound adjacent nanograms remain distinct in binary64 kg, with
 * ample rounding margin for the integer candidate calculation. */
export const MAX_TRANSPORT_MASS_NG = 2 ** 50;

export function validateTransportNg(value: number, minimum = 0): number {
  const n = safeInteger(value, 'transport nanograms', minimum);
  if (n > MAX_TRANSPORT_MASS_NG) throw new RangeError('Transport mass exceeds supported range');
  return n;
}

/** Canonical binary64 encoding of an integer nanogram quantity. */
export function transportNgToKg(value: number): number {
  return validateTransportNg(value) / NG_PER_KG;
}

/** Identify an already canonical encoding, NOT round arbitrary physical kg.
 * Reject even one-ulp deviations rather than quietly normalizing a sample. */
export function transportKgToNg(kg: number): number {
  if (typeof kg !== 'number' || !Number.isFinite(kg) || kg < 0 ||
      kg > MAX_TRANSPORT_MASS_NG / NG_PER_KG) throw new RangeError('Invalid transport mass kg');
  const candidate = validateTransportNg(Math.round(kg * NG_PER_KG));
  if (transportNgToKg(candidate) !== kg) throw new RangeError('Noncanonical nanogram mass');
  return candidate;
}

/** Preflight the exact subtraction that the existing inventory will perform.
 * No normalization, compensation stock or independent matter balance. */
export function transportSplitKg(beforeKg: number, movedNg: number): number {
  const beforeNg = transportKgToNg(beforeKg);
  validateTransportNg(movedNg, 1);
  if (movedNg >= beforeNg) throw new RangeError('Expected positive partial split');
  const movedKg = transportNgToKg(movedNg);
  const remainderKg = beforeKg - movedKg;
  if (remainderKg !== transportNgToKg(beforeNg - movedNg)) {
    throw new RangeError('Split remainder is not canonical nanograms');
  }
  const resolved = beforeKg - remainderKg;
  if (resolved <= 0 || Math.abs(resolved - movedKg) / movedKg > 1e-9) {
    throw new RangeError('Split movement below inventory resolution');
  }
  return movedKg;
}

/** Diagnostic only, not an authorization to enter a protected legacy owner.
 * The existing consumption authority checks every sample, not only totals. */
export function isLegacyGridMassNg(value: number): boolean {
  return validateTransportNg(value) % CONSUMPTION_QUANTUM_NG === 0;
}
