import { PhysicalInventory } from '../../inventory/index.js';
import type { InventoryOperation, SampleId } from '../../inventory/index.js';
import type { MaterialId, MaterialPhase } from '../../materials/index.js';
import { compartmentOwnerId, MS_PER_HOUR } from '../metabolism/compartments.js';
import { transportKgToNg, transportSplitKg } from '../metabolism/transport-mass.js';
import { copyProvisioning, solventMassNg, MAX_PROVISIONING_SELECTIONS } from '../metabolism/provisioning.js';
import type { SolventProvisioningRegistration, SolventProvisioningState, SolventProvisioningSnapshot,
  SolventProvisioningRequest, SolventProvisioningReceipt, SolventProvisioningMovement,
  RetainedWaterBalances } from '../metabolism/provisioning.js';
export type { SolventProvisioningRegistration, SolventProvisioningState, SolventProvisioningSnapshot,
  SolventProvisioningRequest, SolventProvisioningReceipt, SolventProvisioningMovement,
  RetainedWaterBalances } from '../metabolism/provisioning.js';
import { digestiveFoodOwnerId, getFoodProfile, SUCROSE_FOOD_PROFILE } from '../nutrition/index.js';
import type { DigestiveOwnerId, NutritionOptions, NutritionRegistration, NutritionSnapshot,
  NutritionState } from '../nutrition/index.js';
export { digestiveFoodOwnerId, getFoodProfile, SUCROSE_FOOD_PROFILE } from '../nutrition/index.js';
export type { DigestiveOwnerId, NutritionOptions, NutritionRegistration, NutritionSnapshot,
  NutritionState, FoodProfile, FoodSourceRegistration } from '../nutrition/index.js';
import { resourceOwnerId } from '../../resource-actions/index.js';
import type { OwnerKind, ResourceOwnerId } from '../../resource-actions/index.js';
import { advanceBiology, applyConsumptionOutcome, restoreBiologicalState } from '../index.js';
import type { ActivityOutcome, BiologicalState, BiologyConfig } from '../index.js';
import { copyTurnover, planTurnover, validateWasteOwner } from './turnover.js';
import type { WasteWaterOwnerId, WaterTurnoverOptions, WaterTurnoverRequest,
  WaterTurnoverSnapshot, WaterTurnoverState } from './turnover.js';
export { wasteWaterOwnerId, TURNOVER_CARRY_DENOMINATOR } from './turnover.js';
export type { WasteWaterOwnerId, WaterTurnoverOptions, WaterTurnoverRequest,
  WaterTurnoverRegistration, WaterTurnoverSnapshot, WaterTurnoverState } from './turnover.js';

/** Exact binary mass grid, matching the current physical World's calibration.
 * All public masses are kg, never prototype units or physiological scores. */
export const CONSUMPTION_MASS_QUANTUM_KG = 1 / 1024;
export type BodyWaterOwnerId = `body-water:${number}`;

export interface DrinkingConfig {
  readonly capacityKg: number;
  /** Abstract normalized thirst score reduction per kg of liquid water. */
  readonly thirstReliefPerKg: number;
}
export interface BodyRegistration {
  readonly agentId: number;
  readonly config: DrinkingConfig;
  readonly physiology: BiologicalState;
}
export interface BodyConsumptionState extends BodyRegistration {
  readonly reservoirOwnerId: BodyWaterOwnerId;
  /** Last committed drinking sequence; zero before the first drink. */
  readonly lastSequence: number;
}
export interface ConsumptionSnapshot {
  readonly version: 1;
  readonly inventoryRevision: number;
  readonly sourceOwners: readonly ResourceOwnerId[];
  readonly bodies: readonly BodyConsumptionState[];
  /** Absent in legacy/disabled snapshots, preserving their exact shape. */
  readonly waterTurnover?: WaterTurnoverSnapshot;
  /** Opt-in feeding metadata; old disabled snapshots have no new fields. */
  readonly nutrition?: NutritionSnapshot;
  /** Opt-in internal water provisioning; absent in legacy saves. */
  readonly solventProvisioning?: SolventProvisioningSnapshot;
}
interface ConsumptionRequest {
  readonly agentId: number;
  readonly sourceOwnerId: ResourceOwnerId;
  readonly expectedInventoryRevision: number;
  /** Next sequence for this request kind; retry a failed request with the same sequence. */
  readonly sequence: number;
  readonly massKg: number;
}
export interface DrinkingRequest extends ConsumptionRequest {
  readonly kind: 'drink';
  readonly materialId: 'water';
  readonly phase: 'liquid';
}
/** Food identity and phase are specified by the immutable food profile. */
export interface FeedingRequest extends ConsumptionRequest {
  readonly kind: 'feed';
  readonly foodProfileId: string;
}
export interface DrinkingMovement {
  readonly sourceSampleId: SampleId;
  readonly transferredSampleId: SampleId;
  readonly massKg: number;
}
export interface FeedingReceipt {
  readonly version: 1;
  readonly kind: 'feed';
  readonly status: 'succeeded';
  readonly agentId: number;
  readonly sequence: number;
  readonly inventoryRevision: number;
  readonly sourceOwnerId: ResourceOwnerId;
  readonly digestiveOwnerId: DigestiveOwnerId;
  readonly foodProfileId: string;
  readonly biologicalProfileId: string;
  readonly materialId: 'sucrose';
  readonly phase: 'solid';
  readonly massKg: number;
  readonly digestiveMassKgAfter: number;
  readonly carbohydrateKg: number;
  /** Reference metadata of ingested matter, not released heat or usable energy. */
  readonly ingestedGrossCombustionEnergyJ: number;
  readonly referenceFoodEnergyJ: number;
  readonly metabolicEnergyCreditedJ: 0;
  readonly mappedRelief: number;
  readonly hungerRelief: number;
  readonly movements: readonly DrinkingMovement[];
  readonly physiology: BiologicalState;
}
export interface WaterTurnoverReceipt {
  readonly version: 1;
  readonly kind: 'water-turnover';
  readonly agentId: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly inventoryRevision: number;
  readonly bodyOwnerId: BodyWaterOwnerId;
  readonly wasteOwnerId: WasteWaterOwnerId;
  readonly materialId: 'water';
  readonly phase: 'liquid';
  readonly massKg: number;
  readonly bodyMassKgAfter: number;
  readonly wasteMassKgAfter: number;
  readonly limitedByAvailableWater: boolean;
  readonly carryNumerator: number;
  readonly movements: readonly DrinkingMovement[];
}
export interface DrinkingReceipt {
  readonly version: 1;
  readonly kind: 'drink';
  readonly status: 'succeeded';
  readonly agentId: number;
  readonly sequence: number;
  readonly inventoryRevision: number;
  readonly sourceOwnerId: ResourceOwnerId;
  readonly reservoirOwnerId: BodyWaterOwnerId;
  readonly materialId: 'water';
  readonly phase: 'liquid';
  readonly massKg: number;
  readonly reservoirMassKgAfter: number;
  /** Mapped relief, capped at one, before clamping to the individual's thirst. */
  readonly mappedRelief: number;
  /** Actual normalized thirst reduction, not a physical quantity. */
  readonly thirstRelief: number;
  readonly movements: readonly DrinkingMovement[];
  readonly physiology: BiologicalState;
}

function object(value: unknown, label: string): void {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError('Invalid ' + label);
  }
}
function integer(value: number, minimum: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < minimum) throw new RangeError('Invalid ' + label);
}
function units(massKg: number, allowZero: boolean): number {
  if (typeof massKg !== 'number' || !Number.isFinite(massKg) || massKg < 0 ||
      (!allowZero && massKg === 0)) throw new RangeError('Invalid consumption mass in kg');
  const count = massKg * 1024;
  if (!Number.isSafeInteger(count)) throw new RangeError('Mass outside exact consumption grid');
  return count === 0 ? 0 : count;
}
const kg = (count: number): number => count / 1024;

export function bodyWaterOwnerId(agentId: number): BodyWaterOwnerId {
  integer(agentId, 1, 'agent ID');
  return `body-water:${agentId}`;
}
function validateSourceOwner(id: ResourceOwnerId): void {
  if (typeof id !== 'string') throw new TypeError('Invalid source owner');
  const match = /^(deposit|agent|hub|structure):([1-9][0-9]*)$/.exec(id);
  if (!match || resourceOwnerId(match[1] as OwnerKind, Number(match[2])) !== id) {
    throw new RangeError('Invalid source owner');
  }
}
function copyConfig(config: DrinkingConfig): DrinkingConfig {
  object(config, 'drinking configuration');
  const capacityKg = kg(units(config.capacityKg, true));
  const rate = config.thirstReliefPerKg;
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0) {
    throw new RangeError('Invalid thirst relief per kg');
  }
  // Ensure any admissible drink within this body's capacity maps to finite relief.
  if (!Number.isFinite(capacityKg * rate)) throw new RangeError('Relief mapping overflows');
  return Object.freeze({ capacityKg, thirstReliefPerKg: rate === 0 ? 0 : rate });
}
function copyBody(body: BodyRegistration, sequence: number): BodyConsumptionState {
  object(body, 'body registration');
  const agentId = body.agentId;
  const reservoirOwnerId = bodyWaterOwnerId(agentId);
  integer(sequence, 0, 'consumption sequence');
  return Object.freeze({ agentId, reservoirOwnerId, config: copyConfig(body.config),
    physiology: restoreBiologicalState(body.physiology), lastSequence: sequence });
}

function copyNutrition(entry: NutritionRegistration, sequence: number): NutritionState {
  object(entry, 'nutrition registration');
  const { agentId, biologicalProfileId } = entry;
  const digestiveOwnerId = digestiveFoodOwnerId(agentId);
  if (biologicalProfileId !== SUCROSE_FOOD_PROFILE.biologicalProfileId) {
    throw new RangeError('Unsupported biological nutrition profile');
  }
  const capacityKg = kg(units(entry.capacityKg, true));
  const rate = entry.hungerReliefPerKg;
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 ||
      !Number.isFinite(capacityKg * rate)) throw new RangeError('Invalid hunger relief per kg');
  integer(sequence, 0, 'feeding sequence');
  return Object.freeze({ agentId, biologicalProfileId, digestiveOwnerId, capacityKg,
    hungerReliefPerKg: rate === 0 ? 0 : rate, lastFeedingSequence: sequence });
}

// One live consumption authority per inventory object. Weak keys do not retain
// abandoned worlds. This is a lifecycle guard, not a security or save signature.
const authorities = new WeakSet<PhysicalInventory>();

/** Privileged, independent controller. Inventory remains the sole mass store;
 * this controller owns physiological states and their replay cursors.
 * Do not also maintain a writable copy of those states elsewhere. */
export class PhysicalConsumption {
  readonly #inventory: PhysicalInventory;
  readonly #sources: Set<ResourceOwnerId>;
  readonly #bodies = new Map<number, BodyConsumptionState>();
  readonly #wasteOwners = new Set<WasteWaterOwnerId>();
  readonly #turnover = new Map<number, WaterTurnoverState>();
  readonly #turnoverEnabled: boolean;
  readonly #nutritionEnabled: boolean;
  readonly #foodSources = new Map<ResourceOwnerId, string>();
  readonly #nutrition = new Map<number, NutritionState>();
  readonly #provisioning = new Map<number, SolventProvisioningState>();
  readonly #provisioningEnabled: boolean;

  private constructor(inventory: PhysicalInventory, sourceOwners: readonly ResourceOwnerId[],
    bodies: readonly BodyConsumptionState[], turnover?: WaterTurnoverSnapshot, nutrition?: NutritionSnapshot, provisioning?: SolventProvisioningSnapshot) {
    if (!(inventory instanceof PhysicalInventory)) throw new TypeError('Expected physical inventory');
    if (authorities.has(inventory)) throw new RangeError('Consumption authority already exists');
    if (!Array.isArray(sourceOwners) || !Array.isArray(bodies)) throw new TypeError('Invalid owner registry');
    this.#inventory = inventory;
    this.#sources = new Set();
    for (const source of sourceOwners) {
      validateSourceOwner(source);
      if (this.#sources.has(source)) throw new RangeError('Duplicate source owner');
      this.#sources.add(source);
    }
    for (const body of bodies) {
      if (this.#bodies.has(body.agentId)) throw new RangeError('Duplicate body registration');
      this.#reservoirUnits(body);
      this.#bodies.set(body.agentId, body);
    }
    this.#turnoverEnabled = turnover !== undefined;
    if (turnover !== undefined) {
      object(turnover, 'water turnover snapshot');
      if (!Array.isArray(turnover.wasteOwners) || !Array.isArray(turnover.individuals)) {
        throw new TypeError('Invalid water turnover registry');
      }
      for (const owner of turnover.wasteOwners as readonly WasteWaterOwnerId[]) {
        validateWasteOwner(owner);
        if (this.#wasteOwners.has(owner)) throw new RangeError('Duplicate waste owner');
        this.#wasteOwners.add(owner);
        this.#wasteUnits(owner);
      }
      for (const entry of turnover.individuals as readonly WaterTurnoverState[]) {
        object(entry, 'water turnover state');
        const state = copyTurnover(entry, entry.throughMs, entry.carryNumerator);
        const body = this.getBody(state.agentId);
        if (!this.#wasteOwners.has(state.wasteOwnerId)) throw new RangeError('Unregistered waste owner');
        if (this.#turnover.has(state.agentId)) throw new RangeError('Duplicate turnover registration');
        if (state.carryNumerator !== 0 && this.#reservoirUnits(body) === 0) {
          throw new RangeError('Empty reservoir cannot carry unmet water loss');
        }
        this.#turnover.set(state.agentId, state);
      }
    }
    this.#nutritionEnabled = nutrition !== undefined;
    if (nutrition !== undefined) {
      object(nutrition, 'nutrition snapshot');
      if (nutrition.version !== 1 || !Array.isArray(nutrition.sources) || !Array.isArray(nutrition.individuals)) {
        throw new RangeError('Invalid nutrition registry or version');
      }
      for (const source of nutrition.sources) {
        object(source, 'food source registration');
        validateSourceOwner(source.sourceOwnerId);
        const profile = getFoodProfile(source.foodProfileId);
        if (this.#foodSources.has(source.sourceOwnerId)) throw new RangeError('Duplicate food source');
        this.#foodSources.set(source.sourceOwnerId, profile.id);
      }
      let remainingRevisions = inventory.revision;
      for (const body of bodies) remainingRevisions -= body.lastSequence;
      for (const entry of nutrition.individuals) {
        object(entry, 'nutrition state');
        const state = copyNutrition(entry, entry.lastFeedingSequence);
        this.getBody(state.agentId);
        if (state.digestiveOwnerId !== entry.digestiveOwnerId) throw new RangeError('Invalid digestive owner');
        if (this.#nutrition.has(state.agentId)) throw new RangeError('Duplicate nutrition registration');
        if (state.lastFeedingSequence > remainingRevisions) throw new RangeError('Impossible total consumption sequences');
        remainingRevisions -= state.lastFeedingSequence;
        this.#digestiveUnits(state);
        this.#nutrition.set(state.agentId, state);
      }
    }
    this.#provisioningEnabled = provisioning !== undefined;
    if (provisioning !== undefined) {
      object(provisioning,'solvent provisioning snapshot');
      if (provisioning.version !== 1 || !Array.isArray(provisioning.individuals)) {
        throw new RangeError('Invalid provisioning registry or version');
      }
      for (const entry of provisioning.individuals as readonly SolventProvisioningState[]) {
        object(entry,'solvent provisioning state');
        const state = copyProvisioning(entry,entry.throughMs);
        const body = this.getBody(state.agentId);
        this.getNutrition(state.agentId);
        if (this.#provisioning.has(state.agentId)) throw new RangeError('Duplicate provisioning registration');
        if (transportKgToNg(body.config.capacityKg) > state.totalWaterCapacityNg) {
          throw new RangeError('Body capacity exceeds total retained water capacity');
        }
        this.#retainedWater(state);
        this.#provisioning.set(state.agentId,state);
      }
    }
    authorities.add(inventory);
  }

  /** Trusted bootstrap only; no samples are created, including body water. */
  static initialize(inventory: PhysicalInventory, sourceOwners: readonly ResourceOwnerId[],
    registrations: readonly BodyRegistration[], turnover?: WaterTurnoverOptions, nutrition?: NutritionOptions,
    provisioning?: readonly SolventProvisioningRegistration[]): PhysicalConsumption {
    if (!Array.isArray(registrations)) throw new TypeError('Expected body registrations');
    let initialTurnover: WaterTurnoverSnapshot | undefined;
    if (turnover !== undefined) {
      object(turnover, 'water turnover options');
      if (!Array.isArray(turnover.individuals)) throw new TypeError('Expected turnover registrations');
      initialTurnover = { wasteOwners: turnover.wasteOwners,
        individuals: turnover.individuals.map(entry => copyTurnover(entry, 0, 0)) };
    }
    let initialNutrition: NutritionSnapshot | undefined;
    if (nutrition !== undefined) {
      object(nutrition, 'nutrition options');
      if (!Array.isArray(nutrition.individuals)) throw new TypeError('Expected nutrition registrations');
      initialNutrition = { version: 1, sources: nutrition.sources,
        individuals: nutrition.individuals.map(entry => copyNutrition(entry, 0)) };
    }
    if (provisioning !== undefined && !Array.isArray(provisioning)) throw new TypeError('Expected provisioning registrations');
    const initialProvisioning: SolventProvisioningSnapshot | undefined = provisioning === undefined ? undefined :
      {version:1,individuals:provisioning.map(entry=>copyProvisioning(entry,0))};
    return new PhysicalConsumption(inventory, sourceOwners,
      registrations.map(body => copyBody(body, 0)), initialTurnover, initialNutrition, initialProvisioning);
  }

  /** Restore alongside the matching trusted inventory snapshot, not by
   * reinitializing replay cursors. No receipt can be applied separately. */
  static restore(inventory: PhysicalInventory, snapshot: ConsumptionSnapshot): PhysicalConsumption {
    object(snapshot, 'consumption snapshot');
    if (!(inventory instanceof PhysicalInventory)) throw new TypeError('Expected physical inventory');
    if (snapshot.version !== 1 || snapshot.inventoryRevision !== inventory.revision ||
        !Array.isArray(snapshot.bodies)) throw new RangeError('Incompatible consumption snapshot');
    const bodies = snapshot.bodies.map(body => {
      object(body, 'body snapshot');
      const copy = copyBody(body, body.lastSequence);
      if (copy.reservoirOwnerId !== body.reservoirOwnerId ||
          copy.lastSequence > inventory.revision) throw new RangeError('Invalid body snapshot cursor or owner');
      return copy;
    });
    // Every committed drink consumes one distinct inventory revision.
    let remainingRevisions = inventory.revision;
    for (const body of bodies) {
      if (body.lastSequence > remainingRevisions) throw new RangeError('Impossible total consumption sequences');
      remainingRevisions -= body.lastSequence;
    }
    return new PhysicalConsumption(inventory, snapshot.sourceOwners, bodies, snapshot.waterTurnover, snapshot.nutrition, snapshot.solventProvisioning);
  }

  getBody(agentId: number): BodyConsumptionState {
    integer(agentId, 1, 'agent ID');
    const body = this.#bodies.get(agentId);
    if (!body) throw new RangeError('Unregistered body');
    return body;
  }

  #reservoirUnits(body: BodyConsumptionState): number {
    let remaining = units(body.config.capacityKg, true);
    const capacity = remaining;
    for (const sample of this.#inventory.forOwner(body.reservoirOwnerId)) {
      if (sample.materialId !== 'water' || sample.phase !== 'liquid') {
        throw new RangeError('Body water reservoir contains incompatible material');
      }
      const count = units(sample.massKg, false);
      if (count > remaining) throw new RangeError('Body water reservoir exceeds capacity');
      remaining -= count;
    }
    return capacity - remaining;
  }

  reservoirMassKg(agentId: number): number {
    return kg(this.#reservoirUnits(this.getBody(agentId)));
  }

  snapshot(): ConsumptionSnapshot {
    const bodies = [...this.#bodies.values()].sort((a, b) => a.agentId - b.agentId);
    for (const body of bodies) this.#reservoirUnits(body);
    const base = { version: 1 as const, inventoryRevision: this.#inventory.revision,
      sourceOwners: Object.freeze([...this.#sources].sort()), bodies: Object.freeze(bodies) };
    const withProvisioning = (snapshot: ConsumptionSnapshot): ConsumptionSnapshot => {
      if (!this.#provisioningEnabled) return Object.freeze(snapshot);
      const individuals = Object.freeze([...this.#provisioning.values()].sort((a,b)=>a.agentId-b.agentId));
      for (const state of individuals) this.#retainedWater(state);
      return Object.freeze({...snapshot,solventProvisioning:Object.freeze({version:1 as const,individuals})});
    };
    const withNutrition = (snapshot: ConsumptionSnapshot): ConsumptionSnapshot => {
      if (!this.#nutritionEnabled) return withProvisioning(snapshot);
      const sources = Object.freeze([...this.#foodSources.entries()]
        .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
        .map(([sourceOwnerId, foodProfileId]) => Object.freeze({ sourceOwnerId, foodProfileId })));
      const individuals = Object.freeze([...this.#nutrition.values()].sort((a, b) => a.agentId - b.agentId));
      for (const state of individuals) this.#digestiveUnits(state);
      return withProvisioning({ ...snapshot, nutrition: Object.freeze({ version: 1 as const, sources, individuals }) });
    };
    if (!this.#turnoverEnabled) return withNutrition(base);
    const wasteOwners = Object.freeze([...this.#wasteOwners].sort());
    for (const owner of wasteOwners) this.#wasteUnits(owner);
    const individuals = Object.freeze([...this.#turnover.values()].sort((a, b) => a.agentId - b.agentId));
    for (const state of individuals) {
      if (state.carryNumerator !== 0 && this.reservoirMassKg(state.agentId) === 0) {
        throw new RangeError('Empty reservoir cannot carry unmet water loss');
      }
    }
    return withNutrition({ ...base, waterTurnover: Object.freeze({ wasteOwners, individuals }) });
  }

  /** Read-only optional registration, for independent biological scheduling. */
  findWaterTurnover(agentId: number): WaterTurnoverState | undefined {
    this.getBody(agentId);
    return this.#turnover.get(agentId);
  }

  getWaterTurnover(agentId: number): WaterTurnoverState {
    this.getBody(agentId);
    const state = this.#turnover.get(agentId);
    if (!state) throw new RangeError('Water turnover not registered for individual');
    return state;
  }

  #wasteUnits(owner: WasteWaterOwnerId): number {
    validateWasteOwner(owner);
    if (!this.#wasteOwners.has(owner)) throw new RangeError('Unregistered waste owner');
    let remaining = Number.MAX_SAFE_INTEGER;
    for (const sample of this.#inventory.forOwner(owner)) {
      if (sample.materialId !== 'water' || sample.phase !== 'liquid') {
        throw new RangeError('Waste water reservoir contains incompatible material');
      }
      const count = units(sample.massKg, false);
      if (count > remaining) throw new RangeError('Waste reservoir exceeds numerical capacity');
      remaining -= count;
    }
    return Number.MAX_SAFE_INTEGER - remaining;
  }

  wasteMassKg(owner: WasteWaterOwnerId): number {
    return kg(this.#wasteUnits(owner));
  }

  #planWaterTransfer(sourceOwnerId: ResourceOwnerId | BodyWaterOwnerId,
    toOwnerId: BodyWaterOwnerId | WasteWaterOwnerId, requested: number) {
    return this.#planMaterialTransfer(sourceOwnerId, toOwnerId, requested, 'water', 'liquid', 'Insufficient liquid water');
  }

  #planMaterialTransfer(sourceOwnerId: ResourceOwnerId | BodyWaterOwnerId,
    toOwnerId: BodyWaterOwnerId | WasteWaterOwnerId | DigestiveOwnerId, requested: number,
    materialId: MaterialId, phase: MaterialPhase, insufficient: string) {
    // The owner view is already sorted by stable sample ID. At most one split
    // is necessary. Other material/phase samples are never selected.
    let remaining = requested;
    const operations: InventoryOperation[] = [];
    const movements: DrinkingMovement[] = [];
    for (const sample of this.#inventory.forOwner(sourceOwnerId)) {
      if (remaining === 0) break;
      if (sample.materialId !== materialId || sample.phase !== phase) continue;
      const available = units(sample.massKg, false);
      const take = Math.min(available, remaining);
      let id = sample.sampleId;
      if (take < available) {
        id = this.#inventory.nextSampleId;
        operations.push({ kind: 'split', sampleId: sample.sampleId, massKg: kg(take) });
      }
      operations.push({ kind: 'transfer', sampleId: id, fromOwnerId: sourceOwnerId,
        toOwnerId: toOwnerId });
      movements.push(Object.freeze({ sourceSampleId: sample.sampleId,
        transferredSampleId: id, massKg: kg(take) }));
      remaining -= take;
    }
    if (remaining !== 0) throw new RangeError(insufficient);

    return { operations, movements };
  }

  /** Physical loss only. Even zero movement commits the interval cursor;
   * only positive movement commits an inventory revision. No physiology,
   * drinking sequence or biological time progression is changed. */
  advanceWaterTurnover(request: WaterTurnoverRequest): WaterTurnoverReceipt {
    object(request, 'water turnover request');
    const { agentId, startMs, endMs, expectedInventoryRevision } = request;
    const state = this.getWaterTurnover(agentId);
    const body = this.getBody(agentId);
    integer(expectedInventoryRevision, 0, 'inventory revision');
    if (expectedInventoryRevision !== this.#inventory.revision) throw new RangeError('Stale inventory revision');
    const before = this.#reservoirUnits(body);
    const wasteBefore = this.#wasteUnits(state.wasteOwnerId);
    const plan = planTurnover(state, startMs, endMs, before);
    const moved = plan.movedQuanta;
    if (moved > Number.MAX_SAFE_INTEGER - wasteBefore) {
      throw new RangeError('Waste reservoir exceeds numerical capacity');
    }
    const revision = expectedInventoryRevision + (moved > 0 ? 1 : 0);
    integer(revision, 0, 'next inventory revision');
    const { operations, movements } = this.#planWaterTransfer(body.reservoirOwnerId, state.wasteOwnerId, moved);
    const receipt: WaterTurnoverReceipt = Object.freeze({
      version: 1, kind: 'water-turnover', agentId, startMs, endMs,
      inventoryRevision: revision, bodyOwnerId: body.reservoirOwnerId, wasteOwnerId: state.wasteOwnerId,
      materialId: 'water', phase: 'liquid', massKg: kg(moved),
      bodyMassKgAfter: kg(before - moved), wasteMassKgAfter: kg(wasteBefore + moved),
      limitedByAvailableWater: plan.limitedByAvailableWater,
      carryNumerator: plan.next.carryNumerator, movements: Object.freeze(movements),
    });
    if (moved > 0) this.#inventory.transact(expectedInventoryRevision, operations);
    this.#turnover.set(agentId, plan.next);
    return receipt;
  }

  getSolventProvisioning(agentId: number): SolventProvisioningState {
    this.getBody(agentId);
    const state = this.#provisioning.get(agentId);
    if (!state) throw new RangeError('Solvent provisioning not registered for individual');
    return state;
  }

  #retainedWater(state: SolventProvisioningState): RetainedWaterBalances {
    const bodyNg = transportKgToNg(this.reservoirMassKg(state.agentId));
    const digestiveNg = solventMassNg(this.#inventory,state.agentId,'digestive-solvent',state.digestiveCapacityNg);
    const absorbedNg = solventMassNg(this.#inventory,state.agentId,'absorbed-nutrients',state.absorbedCapacityNg);
    // Each value is <= 2^50, so this sum is an exact safe integer.
    const totalNg = bodyNg + digestiveNg + absorbedNg;
    if (totalNg > state.totalWaterCapacityNg) throw new RangeError('Total retained water exceeds capacity');
    return Object.freeze({bodyNg,digestiveNg,absorbedNg,totalNg});
  }

  retainedWaterBalances(agentId: number): RetainedWaterBalances {
    return this.#retainedWater(this.getSolventProvisioning(agentId));
  }

  /** Read-only pairing/capacity guard for the existing solvent transport.
   * One provisioning registration owns the capacity policy; no independent
   * executor can configure a conflicting capacity for the same owners. */
  assertSolventTransportRegistration(inventory: PhysicalInventory, agentId: number,
    digestiveCapacityNg: number, absorbedCapacityNg: number): void {
    if (inventory !== this.#inventory) throw new RangeError('Mismatched paired inventory');
    this.getBody(agentId);
    const state = this.#provisioning.get(agentId);
    if (state && (state.digestiveCapacityNg !== digestiveCapacityNg || state.absorbedCapacityNg !== absorbedCapacityNg)) {
      throw new RangeError('Mismatched registered solvent capacities');
    }
    if (state) this.#retainedWater(state);
  }

  /** Sole authorized body-water -> digestive-solvent operation. Only exact
   * legacy grid portions leave this owner; no physiology or turnover change. */
  provisionDigestiveSolvent(request: SolventProvisioningRequest): SolventProvisioningReceipt {
    object(request,'solvent provisioning request');
    const {kind,agentId,startMs,endMs,expectedInventoryRevision,selections} = request;
    if (kind !== 'provision-digestive-solvent') throw new RangeError('Invalid provisioning kind');
    const state = this.getSolventProvisioning(agentId);
    const body = this.getBody(agentId);
    integer(startMs,0,'interval start');
    integer(endMs,1,'interval end');
    if (startMs !== state.throughMs || endMs <= startMs) throw new RangeError('Duplicate or noncontiguous provisioning interval');
    integer(expectedInventoryRevision,0,'inventory revision');
    if (expectedInventoryRevision !== this.#inventory.revision) throw new RangeError('Stale inventory revision');
    if (!Array.isArray(selections) || selections.length > MAX_PROVISIONING_SELECTIONS) throw new RangeError('Invalid provisioning selection budget');
    const selected: {sampleId: number; massKg: number}[] = [];
    const seen = new Set<number>();
    for (const entry of selections) {
      object(entry,'provisioning selection');
      integer(entry.sampleId,1,'sample ID');
      if (seen.has(entry.sampleId)) throw new RangeError('Duplicate selected sample');
      seen.add(entry.sampleId);
      selected.push({sampleId:entry.sampleId,massKg:kg(units(entry.massKg,false))});
    }
    selected.sort((a,b)=>a.sampleId-b.sampleId);
    const before = this.#retainedWater(state);
    const sourceOwnerId = body.reservoirOwnerId;
    const destinationOwnerId = compartmentOwnerId(agentId,'digestive-solvent');
    let sourceRemaining = before.bodyNg;
    let destinationRemaining = state.digestiveCapacityNg-before.digestiveNg;
    let nextId = this.#inventory.nextSampleId;
    const operations: InventoryOperation[] = [];
    const movements: SolventProvisioningMovement[] = [];
    for (const entry of selected) {
      const sample = this.#inventory.get(entry.sampleId);
      if (!sample || sample.ownerId !== sourceOwnerId || sample.materialId !== 'water' || sample.phase !== 'liquid') {
        throw new RangeError('Unknown or unauthorized body-water sample');
      }
      const available = units(sample.massKg,false);
      const requested = units(entry.massKg,false);
      const movedNg = transportKgToNg(entry.massKg);
      if (requested > available || movedNg > sourceRemaining) throw new RangeError('Insufficient selected body water');
      if (movedNg > destinationRemaining) throw new RangeError('Insufficient digestive solvent capacity');
      sourceRemaining -= movedNg;
      destinationRemaining -= movedNg;
      const remainingMassKg = kg(available-requested);
      let transferredSampleId = entry.sampleId;
      if (remainingMassKg > 0) {
        transportSplitKg(sample.massKg,movedNg);
        transferredSampleId = nextId++;
        operations.push({kind:'split',sampleId:entry.sampleId,massKg:entry.massKg});
      }
      operations.push({kind:'transfer',sampleId:transferredSampleId,fromOwnerId:sourceOwnerId,toOwnerId:destinationOwnerId});
      movements.push(Object.freeze({...entry,transferredSampleId,beforeMassKg:sample.massKg,remainingMassKg,temperatureC:sample.temperatureC}));
    }
    const movedNg = before.bodyNg-sourceRemaining;
    // Preserve existing turnover state exactly. A nonzero carry cannot be
    // restored with an empty reservoir; do not silently discard it here.
    if (sourceRemaining === 0 && (this.#turnover.get(agentId)?.carryNumerator ?? 0) !== 0) {
      throw new RangeError('Cannot empty body water with pending turnover carry');
    }
    if (BigInt(movedNg)*BigInt(MS_PER_HOUR) > BigInt(state.rateNgPerHour)*BigInt(endMs-startMs)) {
      throw new RangeError('Provisioning exceeds interval rate budget');
    }
    const revision = expectedInventoryRevision+(movedNg>0?1:0);
    integer(revision,0,'next inventory revision');
    const next = Object.freeze({...state,throughMs:endMs});
    const after = Object.freeze({bodyNg:sourceRemaining,digestiveNg:state.digestiveCapacityNg-destinationRemaining,
      absorbedNg:before.absorbedNg,totalNg:before.totalNg});
    const base = Object.freeze({version:1 as const,kind:'provision-digestive-solvent' as const,
      status:movedNg>0?'committed' as const:'no-op' as const,agentId,startMs,endMs,sourceOwnerId,destinationOwnerId,
      materialId:'water' as const,phase:'liquid' as const,massNg:movedNg,massKg:movedNg/1e12,after,
      inventoryRevision:revision,movements:Object.freeze(movements)});
    const inventoryReceipt = movedNg>0 ? this.#inventory.transact(expectedInventoryRevision,operations) : null;
    this.#provisioning.set(agentId,next);
    return Object.freeze({...base,inventoryReceipt});
  }

  /** Optional pure-biological time progression, retaining the consumption
   * cursor. Caller owns logical interval ordering, as in advanceBiology. */
  advanceIndividual(agentId: number, durationSeconds: number, activity: ActivityOutcome,
    config?: BiologyConfig): BodyConsumptionState {
    const body = this.getBody(agentId);
    const next = Object.freeze({ ...body,
      physiology: advanceBiology(body.physiology, durationSeconds, activity, config) });
    this.#bodies.set(agentId, next);
    return next;
  }

  getNutrition(agentId: number): NutritionState {
    this.getBody(agentId);
    const state = this.#nutrition.get(agentId);
    if (!state) throw new RangeError('Nutrition not registered for individual');
    return state;
  }

  #digestiveUnits(state: NutritionState): number {
    const capacity = units(state.capacityKg, true);
    let remaining = capacity;
    for (const sample of this.#inventory.forOwner(state.digestiveOwnerId)) {
      if (sample.materialId !== SUCROSE_FOOD_PROFILE.materialId || sample.phase !== SUCROSE_FOOD_PROFILE.phase) {
        throw new RangeError('Digestive reservoir contains incompatible material');
      }
      const count = units(sample.massKg, false);
      if (count > remaining) throw new RangeError('Digestive reservoir exceeds capacity');
      remaining -= count;
    }
    return capacity - remaining;
  }

  digestiveMassKg(agentId: number): number {
    return kg(this.#digestiveUnits(this.getNutrition(agentId)));
  }

  /** Feed only explicitly registered food and individual profiles. Separate
   * per-kind sequences preserve existing drinking receipt semantics.
   * No digestion, energy credit, heat, or elapsed biology. */
  feed(request: FeedingRequest): FeedingReceipt {
    object(request, 'feeding request');
    const { kind, foodProfileId, agentId, sequence, expectedInventoryRevision, sourceOwnerId, massKg } = request;
    if (kind !== 'feed') throw new RangeError('Expected feeding request');
    const body = this.getBody(agentId);
    const state = this.getNutrition(agentId);
    const profile = getFoodProfile(foodProfileId);
    if (state.biologicalProfileId !== profile.biologicalProfileId) throw new RangeError('Incompatible biological profile');
    integer(sequence, 1, 'feeding sequence');
    if (sequence !== state.lastFeedingSequence + 1) throw new RangeError('Duplicate or out-of-order feeding sequence');
    integer(expectedInventoryRevision, 0, 'inventory revision');
    if (expectedInventoryRevision !== this.#inventory.revision) throw new RangeError('Stale inventory revision');
    integer(expectedInventoryRevision + 1, 1, 'next inventory revision');
    validateSourceOwner(sourceOwnerId);
    if (this.#foodSources.get(sourceOwnerId) !== profile.id) throw new RangeError('Unregistered food source or profile');
    const requested = units(massKg, false);
    const before = this.#digestiveUnits(state);
    if (requested > units(state.capacityKg, true) - before) throw new RangeError('Insufficient digestive reservoir capacity');
    const { operations, movements } = this.#planMaterialTransfer(sourceOwnerId, state.digestiveOwnerId,
      requested, profile.materialId, profile.phase, 'Insufficient food material');
    const mass = kg(requested);
    const rawRelief = mass * state.hungerReliefPerKg;
    if (!Number.isFinite(rawRelief) || (rawRelief === 0 && state.hungerReliefPerKg > 0)) {
      throw new RangeError('Unrepresentable hunger relief');
    }
    const mappedRelief = Math.min(1, rawRelief);
    const physiology = applyConsumptionOutcome(body.physiology, { kind: 'feed', status: 'succeeded', relief: mappedRelief });
    const nextBody = Object.freeze({ ...body, physiology });
    const nextNutrition = Object.freeze({ ...state, lastFeedingSequence: sequence });
    const receipt: FeedingReceipt = Object.freeze({
      version: 1, kind: 'feed', status: 'succeeded', agentId, sequence,
      inventoryRevision: expectedInventoryRevision + 1, sourceOwnerId,
      digestiveOwnerId: state.digestiveOwnerId, foodProfileId: profile.id, biologicalProfileId: state.biologicalProfileId,
      materialId: profile.materialId, phase: profile.phase, massKg: mass,
      digestiveMassKgAfter: kg(before + requested), carbohydrateKg: mass * profile.carbohydrateKgPerKg,
      ingestedGrossCombustionEnergyJ: mass * profile.grossCombustionEnergyJPerKg,
      referenceFoodEnergyJ: mass * profile.referenceFoodEnergyJPerKg,
      metabolicEnergyCreditedJ: 0, mappedRelief, hungerRelief: body.physiology.hunger - physiology.hunger,
      movements: Object.freeze(movements), physiology,
    });
    this.#inventory.transact(expectedInventoryRevision, operations);
    this.#bodies.set(agentId, nextBody);
    this.#nutrition.set(agentId, nextNutrition);
    return receipt;
  }

  /** Execute, do not merely intend, a drink. Full requested mass or no change.
   * Source authorization (reach, potable supply, permissions) is the caller's
   * responsibility. Registered reservoir owners are never eligible sources.
   * All validation and successor construction precede the single transaction.
   * Only after it commits is the physiological successor/cursor published. */
  drink(request: DrinkingRequest): DrinkingReceipt {
    object(request, 'drinking request');
    const { kind, materialId, phase, agentId, sourceOwnerId,
      expectedInventoryRevision, sequence, massKg } = request;
    if (kind !== 'drink' || materialId !== 'water' || phase !== 'liquid') {
      throw new RangeError('Only liquid water drinking is supported');
    }
    const body = this.getBody(agentId);
    integer(sequence, 1, 'consumption sequence');
    if (sequence !== body.lastSequence + 1) throw new RangeError('Duplicate or out-of-order consumption sequence');
    integer(expectedInventoryRevision, 0, 'inventory revision');
    if (expectedInventoryRevision !== this.#inventory.revision) throw new RangeError('Stale inventory revision');
    integer(expectedInventoryRevision + 1, 1, 'next inventory revision');
    validateSourceOwner(sourceOwnerId);
    if (!this.#sources.has(sourceOwnerId)) throw new RangeError('Unregistered source owner');
    const requested = units(massKg, false);
    const before = this.#reservoirUnits(body);
    if (requested > units(body.config.capacityKg, true) - before) {
      throw new RangeError('Insufficient body reservoir capacity');
    }

    const provisioning = this.#provisioning.get(agentId);
    if (provisioning) {
      const retained = this.#retainedWater(provisioning);
      if (transportKgToNg(kg(requested)) > provisioning.totalWaterCapacityNg-retained.totalNg) {
        throw new RangeError('Insufficient total retained water capacity');
      }
    }
    const { operations, movements } = this.#planWaterTransfer(sourceOwnerId, body.reservoirOwnerId, requested);

    const rawRelief = kg(requested) * body.config.thirstReliefPerKg;
    if (!Number.isFinite(rawRelief) ||
        (rawRelief === 0 && body.config.thirstReliefPerKg > 0)) {
      throw new RangeError('Unrepresentable thirst relief');
    }
    const mappedRelief = Math.min(1, rawRelief);
    // Pure preflight: this candidate has no effect unless the physical commit succeeds.
    const physiology = applyConsumptionOutcome(body.physiology, {
      kind: 'drink', status: 'succeeded', relief: mappedRelief,
    });
    const next = Object.freeze({ ...body, physiology, lastSequence: sequence });
    const receipt: DrinkingReceipt = Object.freeze({
      version: 1, kind: 'drink', status: 'succeeded', agentId, sequence,
      inventoryRevision: expectedInventoryRevision + 1, sourceOwnerId,
      reservoirOwnerId: body.reservoirOwnerId, materialId: 'water', phase: 'liquid',
      massKg: kg(requested), reservoirMassKgAfter: kg(before + requested),
      mappedRelief, thirstRelief: body.physiology.thirst - physiology.thirst,
      movements: Object.freeze(movements), physiology,
    });

    // A failed split/transfer publishes neither records nor physiological state.
    // No callbacks, user code or further validation between commit/publication.
    this.#inventory.transact(expectedInventoryRevision, operations);
    this.#bodies.set(agentId, next);
    return receipt;
  }
}
