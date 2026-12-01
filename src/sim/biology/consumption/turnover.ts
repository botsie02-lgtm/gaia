/** Pure timing/accounting primitives for PhysicalConsumption.
 * No inventory mutation, biological state, wall clock or second authority. */
export type WasteWaterOwnerId = `waste-water:${number}`;

export interface WaterTurnoverRegistration {
  readonly agentId: number;
  readonly wasteOwnerId: WasteWaterOwnerId;
  /** Nonnegative integer milligrams per modeled hour; 1 kg = 1,000,000 mg. */
  readonly lossMilligramsPerHour: number;
}
export interface WaterTurnoverOptions {
  readonly wasteOwners: readonly WasteWaterOwnerId[];
  readonly individuals: readonly WaterTurnoverRegistration[];
}
export interface WaterTurnoverState extends WaterTurnoverRegistration {
  /** Contiguous modeled milliseconds since this individual's turnover origin. */
  readonly throughMs: number;
  /** Numerator of a fraction of one 1/1024 kg quantum, denominator below. */
  readonly carryNumerator: number;
}
export interface WaterTurnoverSnapshot {
  readonly wasteOwners: readonly WasteWaterOwnerId[];
  readonly individuals: readonly WaterTurnoverState[];
}
export interface WaterTurnoverRequest {
  readonly agentId: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly expectedInventoryRevision: number;
}

// mg/h * ms * 1024 / (mg/kg * ms/hour) = number of mass quanta.
// The persisted remainder is a safe integer; intermediate products use BigInt.
export const TURNOVER_CARRY_DENOMINATOR = 3_600_000_000_000;
const DENOMINATOR = BigInt(TURNOVER_CARRY_DENOMINATOR);
function safe(value: number, minimum: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < minimum) throw new RangeError('Invalid ' + label);
}
export function wasteWaterOwnerId(id: number): WasteWaterOwnerId {
  safe(id, 1, 'waste water ID');
  return `waste-water:${id}`;
}
export function validateWasteOwner(id: WasteWaterOwnerId): void {
  if (typeof id !== 'string') throw new TypeError('Invalid waste owner');
  const match = /^waste-water:([1-9][0-9]*)$/.exec(id);
  if (!match || wasteWaterOwnerId(Number(match[1])) !== id) throw new RangeError('Invalid waste owner');
}
export function copyTurnover(registration: WaterTurnoverRegistration,
  throughMs: number, carryNumerator: number): WaterTurnoverState {
  if (!registration || typeof registration !== 'object' || Array.isArray(registration)) {
    throw new TypeError('Invalid turnover registration');
  }
  const { agentId, wasteOwnerId, lossMilligramsPerHour } = registration;
  safe(agentId, 1, 'agent ID');
  validateWasteOwner(wasteOwnerId);
  safe(lossMilligramsPerHour, 0, 'water loss mg/hour');
  safe(throughMs, 0, 'turnover time');
  safe(carryNumerator, 0, 'turnover remainder');
  if (carryNumerator >= TURNOVER_CARRY_DENOMINATOR ||
      ((throughMs === 0 || lossMilligramsPerHour === 0) && carryNumerator !== 0)) {
    throw new RangeError('Invalid turnover remainder');
  }
  return Object.freeze({ agentId, wasteOwnerId,
    lossMilligramsPerHour: lossMilligramsPerHour === 0 ? 0 : lossMilligramsPerHour,
    throughMs: throughMs === 0 ? 0 : throughMs,
    carryNumerator: carryNumerator === 0 ? 0 : carryNumerator });
}
export interface TurnoverPlan {
  readonly movedQuanta: number;
  readonly limitedByAvailableWater: boolean;
  readonly next: WaterTurnoverState;
}

/** Clamp the exact accumulated demand to actual retained mass. No unmet
 * demand is banked when the reservoir is depleted, even for fractional loss. */
export function planTurnover(state: WaterTurnoverState,
  startMs: number, endMs: number, availableQuanta: number): TurnoverPlan {
  safe(startMs, 0, 'interval start');
  safe(endMs, 1, 'interval end');
  safe(availableQuanta, 0, 'available water quanta');
  if (startMs !== state.throughMs || endMs <= startMs) {
    throw new RangeError('Duplicate, noncontiguous or invalid turnover interval');
  }
  const demand = BigInt(state.carryNumerator) +
    BigInt(state.lossMilligramsPerHour) * BigInt(endMs - startMs) * 1024n;
  const available = BigInt(availableQuanta);
  const whole = demand / DENOMINATOR;
  const moved = whole < available ? whole : available;
  const remaining = available - moved;
  return Object.freeze({
    movedQuanta: Number(moved),
    limitedByAvailableWater: demand > available * DENOMINATOR,
    next: copyTurnover(state, endMs, remaining === 0n ? 0 : Number(demand % DENOMINATOR)),
  });
}
