import type { PhysicalInventory, InventoryReceipt } from '../../inventory/index.js';
import { compartmentOwnerId, record, safeInteger } from './compartments.js';
import { transportKgToNg, validateTransportNg } from './transport-mass.js';

export interface SolventProvisioningRegistration {
  readonly agentId: number;
  readonly digestiveCapacityNg: number;
  readonly absorbedCapacityNg: number;
  /** Total retained water across body-water and both solvent owners. */
  readonly totalWaterCapacityNg: number;
  /** Explicit permission and upper rate for body -> digestive solvent only. */
  readonly rateNgPerHour: number;
}
export interface SolventProvisioningState extends SolventProvisioningRegistration {
  readonly throughMs: number;
}
export interface SolventProvisioningSnapshot {
  readonly version: 1;
  readonly individuals: readonly SolventProvisioningState[];
}
export interface SolventProvisioningSelection {
  readonly sampleId: number;
  readonly massKg: number;
}
export interface SolventProvisioningRequest {
  readonly kind: 'provision-digestive-solvent';
  readonly agentId: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly expectedInventoryRevision: number;
  readonly selections: readonly SolventProvisioningSelection[];
}
export interface SolventProvisioningMovement extends SolventProvisioningSelection {
  readonly transferredSampleId: number;
  readonly beforeMassKg: number;
  readonly remainingMassKg: number;
  readonly temperatureC: number;
}
export interface RetainedWaterBalances {
  readonly bodyNg: number;
  readonly digestiveNg: number;
  readonly absorbedNg: number;
  readonly totalNg: number;
}
export interface SolventProvisioningReceipt {
  readonly version: 1;
  readonly kind: 'provision-digestive-solvent';
  readonly status: 'committed' | 'no-op';
  readonly agentId: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly sourceOwnerId: string;
  readonly destinationOwnerId: string;
  readonly materialId: 'water';
  readonly phase: 'liquid';
  readonly massKg: number;
  readonly massNg: number;
  readonly after: RetainedWaterBalances;
  readonly inventoryRevision: number;
  readonly movements: readonly SolventProvisioningMovement[];
  readonly inventoryReceipt: InventoryReceipt | null;
}
export const MAX_PROVISIONING_SELECTIONS = 64;

export function copyProvisioning(entry: SolventProvisioningRegistration, throughMs: number): SolventProvisioningState {
  record(entry,'solvent provisioning registration');
  const agentId = safeInteger(entry.agentId,'agent ID',1);
  const digestiveCapacityNg = validateTransportNg(entry.digestiveCapacityNg);
  const absorbedCapacityNg = validateTransportNg(entry.absorbedCapacityNg);
  const totalWaterCapacityNg = validateTransportNg(entry.totalWaterCapacityNg);
  const rateNgPerHour = validateTransportNg(entry.rateNgPerHour);
  if (digestiveCapacityNg > totalWaterCapacityNg || absorbedCapacityNg > totalWaterCapacityNg) {
    throw new RangeError('Compartment capacity exceeds total retained water capacity');
  }
  return Object.freeze({agentId,digestiveCapacityNg,absorbedCapacityNg,totalWaterCapacityNg,rateNgPerHour,
    throughMs:safeInteger(throughMs,'provisioning time')});
}

/** Read actual pure water only. Never a stored compartment balance. */
export function solventMassNg(inventory: PhysicalInventory, agentId: number,
  role: 'digestive-solvent' | 'absorbed-nutrients', capacityNg: number): number {
  const ownerId = compartmentOwnerId(agentId,role);
  let remaining = validateTransportNg(capacityNg);
  for (const sample of inventory.forOwner(ownerId)) {
    if (sample.ownerId !== ownerId || sample.materialId !== 'water' || sample.phase !== 'liquid' ||
        inventory.get(sample.sampleId) !== sample) throw new RangeError('Incompatible solvent sample');
    const n = validateTransportNg(transportKgToNg(sample.massKg),1);
    if (n > remaining) throw new RangeError('Solvent compartment exceeds capacity');
    remaining -= n;
  }
  return capacityNg-remaining;
}
