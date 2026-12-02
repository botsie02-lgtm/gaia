/** Independently invoked deterministic demand planner. No matter or time
 * authority beyond the existing PhysicalConsumption provisioning operation. */
import type { PhysicalInventory } from '../../inventory/index.js';
import type { PhysicalConsumption } from '../consumption/index.js';
import { CONSUMPTION_QUANTUM_NG, MS_PER_HOUR, record, safeInteger } from './compartments.js';
import { MAX_PROVISIONING_SELECTIONS } from './provisioning.js';
import type { SolventProvisioningRequest, SolventProvisioningReceipt, SolventProvisioningSelection,
  RetainedWaterBalances } from './provisioning.js';
import { MAX_TRANSPORT_MASS_NG, validateTransportNg, transportKgToNg } from './transport-mass.js';

const Q = BigInt(CONSUMPTION_QUANTUM_NG);
const MAX_QUANTA = Math.floor(MAX_TRANSPORT_MASS_NG / CONSUMPTION_QUANTUM_NG);
export interface DigestiveSolventPolicy {
  readonly version: 1;
  readonly agentId: number;
  /** Target pure solvent mass per mass of retained crystalline food, /1000. */
  readonly solventToFoodPermille: number;
  readonly maxTargetNg: number;
  /** Leave at least this many body-water grid quanta when available. */
  readonly bodyReserveQuanta: number;
  readonly maxSelections: number;
}
export interface DigestiveSolventInterval {
  readonly startMs: number;
  readonly endMs: number;
  readonly expectedInventoryRevision: number;
}
export interface DigestiveSolventPlan {
  readonly kind: 'scheduled-solvent-proposal';
  readonly policy: DigestiveSolventPolicy;
  readonly before: RetainedWaterBalances;
  readonly digestiveFoodKg: number;
  readonly targetNg: number;
  readonly pendingTurnoverCarry: number;
  readonly effectiveReserveQuanta: number;
  readonly boundsQuanta: Readonly<{ demand: number; destination: number; body: number; rate: number }>;
  readonly plannedNg: number;
  readonly limitingFactors: readonly string[];
  readonly request: SolventProvisioningRequest;
}
export interface ScheduledSolventResult {
  readonly proposal: DigestiveSolventPlan;
  readonly receipt: SolventProvisioningReceipt;
}

export function createDigestiveSolventPolicy(input: DigestiveSolventPolicy): DigestiveSolventPolicy {
  record(input,'digestive solvent policy');
  if (input.version !== 1) throw new RangeError('Unsupported solvent policy version');
  const agentId = safeInteger(input.agentId,'agent ID',1);
  const solventToFoodPermille = safeInteger(input.solventToFoodPermille,'solvent ratio');
  const maxTargetNg = validateTransportNg(input.maxTargetNg);
  const bodyReserveQuanta = safeInteger(input.bodyReserveQuanta,'body reserve quanta');
  const maxSelections = safeInteger(input.maxSelections,'selection budget',1);
  if (solventToFoodPermille > 10000 || bodyReserveQuanta > MAX_QUANTA ||
      maxSelections > MAX_PROVISIONING_SELECTIONS) throw new RangeError('Solvent policy exceeds supported bounds');
  return Object.freeze({version:1,agentId,solventToFoodPermille,maxTargetNg,bodyReserveQuanta,maxSelections});
}

/** Pure observation + bounded proposal. It is not a receipt or a reservation.
 * Re-evaluate against the live paired boundary immediately before execution. */
export function planDigestiveSolventInterval(inventory: PhysicalInventory, consumption: PhysicalConsumption,
  policyInput: DigestiveSolventPolicy, interval: DigestiveSolventInterval): DigestiveSolventPlan {
  const policy = createDigestiveSolventPolicy(policyInput);
  record(interval,'solvent scheduling interval');
  const {agentId} = policy;
  const registration = consumption.getSolventProvisioning(agentId);
  consumption.assertSolventTransportRegistration(inventory,agentId,
    registration.digestiveCapacityNg,registration.absorbedCapacityNg);
  const startMs = safeInteger(interval.startMs,'interval start');
  const endMs = safeInteger(interval.endMs,'interval end',1);
  const revision = safeInteger(interval.expectedInventoryRevision,'inventory revision');
  if (startMs !== registration.throughMs || endMs <= startMs) throw new RangeError('Duplicate or noncontiguous scheduling interval');
  if (revision !== inventory.revision) throw new RangeError('Stale scheduling revision');
  const turnover = consumption.findWaterTurnover(agentId);
  // Competing turnover must already have committed for this exact end.
  // Caller owns stage ordering and time origin, not a second clock here.
  if (turnover && turnover.throughMs !== endMs) throw new RangeError('Turnover must complete the scheduling interval first');
  const pendingTurnoverCarry = turnover?.carryNumerator ?? 0;
  const before = consumption.retainedWaterBalances(agentId);
  const digestiveFoodKg = consumption.digestiveMassKg(agentId);
  const foodQuanta = safeInteger(digestiveFoodKg * 1024,'digestive food quanta');
  const rawTarget = BigInt(foodQuanta) * Q * BigInt(policy.solventToFoodPermille) / 1000n;
  const cap = Math.min(policy.maxTargetNg,registration.digestiveCapacityNg);
  const targetNg = Number(rawTarget < BigInt(cap) ? rawTarget : BigInt(cap));
  const effectiveReserveQuanta = Math.max(policy.bodyReserveQuanta,pendingTurnoverCarry > 0 ? 1 : 0);
  const rateBudget = BigInt(registration.rateNgPerHour)*BigInt(endMs-startMs)/(BigInt(MS_PER_HOUR)*Q);
  const rate = Number(rateBudget < BigInt(MAX_QUANTA) ? rateBudget : BigInt(MAX_QUANTA));
  const boundsQuanta = Object.freeze({
    demand:Math.floor(Math.max(0,targetNg-before.digestiveNg)/CONSUMPTION_QUANTUM_NG),
    destination:Math.floor((registration.digestiveCapacityNg-before.digestiveNg)/CONSUMPTION_QUANTUM_NG),
    body:Math.max(0,safeInteger(before.bodyNg/CONSUMPTION_QUANTUM_NG,'body water quanta')-effectiveReserveQuanta),
    rate,
  });
  const requested = Math.min(boundsQuanta.demand,boundsQuanta.destination,boundsQuanta.body,boundsQuanta.rate);
  let remaining = requested;
  const selections: SolventProvisioningSelection[] = [];
  if (remaining > 0) {
    const ownerId = consumption.getBody(agentId).reservoirOwnerId;
    // Existing owner index returns stable ascending IDs. No scan of other
    // owners and no alternative sample selection or stock ledger.
    for (const sample of inventory.forOwner(ownerId)) {
      if (remaining === 0 || selections.length === policy.maxSelections) break;
      if (sample.ownerId !== ownerId || sample.materialId !== 'water' || sample.phase !== 'liquid' ||
          inventory.get(sample.sampleId) !== sample) throw new RangeError('Incompatible indexed body sample');
      const available = safeInteger(transportKgToNg(sample.massKg)/CONSUMPTION_QUANTUM_NG,'sample quanta',1);
      const take = Math.min(remaining,available);
      selections.push(Object.freeze({sampleId:sample.sampleId,massKg:take/1024}));
      remaining -= take;
    }
    if (remaining > 0 && selections.length < policy.maxSelections) throw new RangeError('Incomplete body owner index');
  }
  const limitingFactors: string[] = [];
  if (foodQuanta === 0) limitingFactors.push('no-food');
  if (before.digestiveNg >= targetNg) limitingFactors.push('target-met');
  else if (boundsQuanta.demand === 0) limitingFactors.push('sub-grid-deficit');
  if (boundsQuanta.destination === requested) limitingFactors.push('destination-capacity');
  if (boundsQuanta.body === requested) limitingFactors.push('body-availability-or-reserve');
  if (boundsQuanta.rate === requested) limitingFactors.push('rate-budget');
  if (remaining > 0) limitingFactors.push('selection-budget');
  const request = Object.freeze({kind:'provision-digestive-solvent' as const,agentId,startMs,endMs,
    expectedInventoryRevision:revision,selections:Object.freeze(selections)});
  return Object.freeze({kind:'scheduled-solvent-proposal',policy,before,digestiveFoodKg,targetNg,
    pendingTurnoverCarry,effectiveReserveQuanta,boundsQuanta,
    plannedNg:(requested-remaining)*CONSUMPTION_QUANTUM_NG,
    limitingFactors:Object.freeze(limitingFactors),request});
}

/** Fresh planning + the sole existing executor. No proposal replay method.
 * The executor owns the scheduling cursor, including explicit no-ops. */
export function scheduleDigestiveSolventInterval(inventory: PhysicalInventory, consumption: PhysicalConsumption,
  policy: DigestiveSolventPolicy, interval: DigestiveSolventInterval): ScheduledSolventResult {
  const proposal = planDigestiveSolventInterval(inventory,consumption,policy,interval);
  const receipt = consumption.provisionDigestiveSolvent(proposal.request);
  return Object.freeze({proposal,receipt});
}
