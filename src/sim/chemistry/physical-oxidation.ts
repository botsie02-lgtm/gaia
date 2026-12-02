import { CARBON_OXIDATION, planReaction, massKgToMoles } from './reactions.js';
import type { ReactionResult } from './reactions.js';
import type { SpeciesId } from './species.js';
import type { MaterialSample } from '../materials/index.js';

/** Narrow physical mapping. No heterogeneous fuel, solution or generic replacement. */
export const OXIDATION_MATERIAL_SPECIES = Object.freeze({
  graphite: 'carbon-graphite', oxygen: 'oxygen', 'carbon-dioxide': 'carbon-dioxide',
} as const);
export type OxidationMaterialId = keyof typeof OXIDATION_MATERIAL_SPECIES;
export interface ReferenceChemistryConfig {
  readonly graphiteOwnerId: string;
  readonly oxygenOwnerId: string;
  readonly productOwnerId: string;
  readonly heatAccountId: string;
  /** Controller declares pure reference-state compartments; no pressure solver. */
  readonly referencePressurePa: 100000;
  readonly capacityJ: number;
  /** Separate dedicated owner for unchanged liquid-water participants; absent disables coupling. */
  readonly thermalOwnerId?: string;
}
export interface ReferenceChemistryAccount extends ReferenceChemistryConfig {
  /** Recorded isothermal reference heat received, NOT spendable energy. */
  readonly receivedJ: number;
}
export interface CarbonOxidationRequest {
  readonly kind: 'carbon-oxidation';
  readonly expectedRevision: number;
  readonly graphiteSampleId: number;
  readonly oxygenSampleId: number;
  readonly graphiteOwnerId: string;
  readonly oxygenOwnerId: string;
  readonly productOwnerId: string;
  readonly heatAccountId: string;
  readonly requestedExtentMol: number;
}
type Input = MaterialSample & { readonly sampleId: number; readonly ownerId: string };
export interface OxidationMovement {
  readonly sampleId: number;
  readonly ownerId: string;
  readonly materialId: OxidationMaterialId;
  readonly beforeMassKg: number;
  readonly consumedMassKg: number;
  readonly remainingMassKg: number;
}
export interface OxidationMatterStage {
  readonly plan: ReactionResult;
  readonly movements: readonly OxidationMovement[];
  readonly productMassKg: number;
  readonly massResidualKg: number;
  readonly elementResidualMol: Readonly<{ C: number; H: number; O: number }>;
}
export interface ReferenceOxidationStage extends OxidationMatterStage {
  readonly nextAccount: ReferenceChemistryAccount;
  readonly referenceHeatReceivedJ: number;
}

/** Trusted bootstrap/restore boundary; restrict chemistry to dedicated owners.
 * Registration allocates neither matter nor energy. No callable setter exists. */
export function referenceAccount(config: ReferenceChemistryConfig, receivedJ: number): ReferenceChemistryAccount {
  if (!config || typeof config !== 'object') throw new TypeError('Reference chemistry configuration required');
  const { graphiteOwnerId, oxygenOwnerId, productOwnerId, heatAccountId, referencePressurePa, capacityJ } = config;
  const thermalOwnerId = config.thermalOwnerId;
  const ids = [graphiteOwnerId, oxygenOwnerId, productOwnerId, heatAccountId];
  if (thermalOwnerId !== undefined) ids.push(thermalOwnerId);
  if (ids.some(id => typeof id !== 'string' || !/^chemistry:[a-zA-Z0-9_-]+$/.test(id)) ||
      new Set(ids).size !== ids.length) throw new RangeError('Distinct dedicated chemistry owners/account required');
  if (referencePressurePa !== 100000 || !Number.isFinite(capacityJ) || capacityJ <= 0 ||
      !Number.isFinite(receivedJ) || receivedJ < 0 || receivedJ > capacityJ) {
    throw new RangeError('Invalid reference heat account');
  }
  return Object.freeze({ graphiteOwnerId, oxygenOwnerId, productOwnerId, heatAccountId,
    referencePressurePa, capacityJ, receivedJ: receivedJ === 0 ? 0 : receivedJ,
    ...(thermalOwnerId !== undefined ? { thermalOwnerId } : {}) });
}

const MIN_NORMAL = 2 ** -1022;
function close(a: number, b: number, label: string): void {
  if (!Number.isFinite(a) || !Number.isFinite(b) ||
      Math.abs(a-b) > 32 * Number.EPSILON * Math.max(Math.abs(a),Math.abs(b))) {
    throw new RangeError(label + ' not conserved');
  }
}
function positive(n: number): void {
  if (!Number.isFinite(n) || n < MIN_NORMAL) throw new RangeError('Unrepresentable positive quantity');
}
function checkInput(sample: Input, id: number, ownerId: string, materialId: OxidationMaterialId, phase: 'solid'|'gas'): void {
  if (!sample || sample.sampleId !== id || sample.ownerId !== ownerId ||
      sample.materialId !== materialId || sample.phase !== phase || sample.temperatureC !== 25) {
    throw new RangeError('Unauthorized or incompatible reference reactant');
  }
  positive(sample.massKg);
}
function movement(sample: Input, materialId: OxidationMaterialId, plannedMass: number): OxidationMovement {
  positive(plannedMass);
  // Never round up or top up a short physical sample, even at the last ulp.
  if (plannedMass > sample.massKg) throw new RangeError('Insufficient physical mass');
  const remainingMassKg = sample.massKg - plannedMass;
  const consumedMassKg = sample.massKg - remainingMassKg;
  positive(consumedMassKg);
  if (Math.abs(consumedMassKg-plannedMass)/plannedMass > 1e-9 ||
      (remainingMassKg > 0 && remainingMassKg < MIN_NORMAL)) {
    throw new RangeError('Unresolved physical mass movement');
  }
  close(consumedMassKg + remainingMassKg, sample.massKg, 'Input mass');
  return Object.freeze({ sampleId: sample.sampleId, ownerId: sample.ownerId, materialId,
    beforeMassKg: sample.massKg, consumedMassKg, remainingMassKg });
}

/** Internal pure stage builder. Never mutates samples, owners, or energy state.
 * Only PhysicalInventory can publish the recomputed stage.
 */
export function stageOxidationMatter(request: CarbonOxidationRequest, account: ReferenceChemistryAccount,
  graphite: Input, oxygen: Input): OxidationMatterStage {
  if (!request || request.kind !== 'carbon-oxidation' ||
      request.graphiteOwnerId !== account.graphiteOwnerId || request.oxygenOwnerId !== account.oxygenOwnerId ||
      request.productOwnerId !== account.productOwnerId || request.heatAccountId !== account.heatAccountId ||
      request.graphiteSampleId === request.oxygenSampleId) throw new RangeError('Unauthorized reference oxidation');
  checkInput(graphite, request.graphiteSampleId, account.graphiteOwnerId, 'graphite', 'solid');
  checkInput(oxygen, request.oxygenSampleId, account.oxygenOwnerId, 'oxygen', 'gas');
  positive(request.requestedExtentMol);
  const species = (id: OxidationMaterialId): SpeciesId => OXIDATION_MATERIAL_SPECIES[id];
  const plan = planReaction(CARBON_OXIDATION, [
    { speciesId: species('graphite'), amountMol: massKgToMoles(species('graphite'), graphite.massKg) },
    { speciesId: species('oxygen'), amountMol: massKgToMoles(species('oxygen'), oxygen.massKg) },
  ], request.requestedExtentMol);
  positive(plan.extentMol);
  const c = movement(graphite, 'graphite', plan.consumed.find(x=>x.speciesId==='carbon-graphite')!.massKg);
  const o = movement(oxygen, 'oxygen', plan.consumed.find(x=>x.speciesId==='oxygen')!.massKg);
  const productMassKg = plan.produced.find(x=>x.speciesId==='carbon-dioxide')!.massKg;
  positive(productMassKg);
  // Independent check from actual representable kg changes, not reported planner totals.
  // Fixed reference composition, kg/mol from the existing integer atomic weights.
  const consumedC = c.consumedMassKg / .012011;
  const consumedO = 2 * o.consumedMassKg / .031998;
  const producedC = productMassKg / .044009;
  const producedO = 2 * producedC;
  close(consumedC, producedC, 'Carbon atoms');
  close(consumedO, producedO, 'Oxygen atoms');
  close(c.consumedMassKg + o.consumedMassKg, productMassKg, 'Reacted mass');
  const before = graphite.massKg + oxygen.massKg;
  const after = c.remainingMassKg + o.remainingMassKg + productMassKg;
  close(before, after, 'Whole mass');
  close(graphite.massKg/.012011, c.remainingMassKg/.012011+producedC, 'Whole carbon');
  close(2*oxygen.massKg/.031998, 2*o.remainingMassKg/.031998+producedO, 'Whole oxygen');
  // H is exactly zero in every supported material. At 25 C, sensible
  // enthalpy increments relative to 298.15 K are zero on both sides.
  const referenceHeatReceivedJ = producedC * 393510;
  positive(referenceHeatReceivedJ);
  close(referenceHeatReceivedJ, plan.referenceEnergyReleaseJ, 'Reference enthalpy');
  if (plan.referenceEnergyRequiredJ !== 0) throw new RangeError('Unsupported energy debit');
  return Object.freeze({ plan, movements: Object.freeze([c,o]), productMassKg,
    massResidualKg: after-before,
    elementResidualMol: Object.freeze({ C: producedC-consumedC, H: 0, O: producedO-consumedO }) });
}

/** Legacy reference-only path retains its original energy destination and result shape. */
export function stageReferenceOxidation(request: CarbonOxidationRequest, account: ReferenceChemistryAccount,
  graphite: Input, oxygen: Input): ReferenceOxidationStage {
  const matter = stageOxidationMatter(request, account, graphite, oxygen);
  const referenceHeatReceivedJ = matter.productMassKg / .044009 * 393510;
  const next = account.receivedJ + referenceHeatReceivedJ;
  if (!Number.isFinite(next) || next > account.capacityJ || next === account.receivedJ ||
      Math.abs((next-account.receivedJ)-referenceHeatReceivedJ)/referenceHeatReceivedJ > 1e-9) {
    throw new RangeError('Reference heat account capacity or resolution exceeded');
  }
  close(next-account.receivedJ, referenceHeatReceivedJ, 'Reference heat credit');
  const { plan, movements, productMassKg, massResidualKg, elementResidualMol } = matter;
  return Object.freeze({ plan, movements, productMassKg,
    nextAccount: referenceAccount(account,next), referenceHeatReceivedJ,
    massResidualKg, elementResidualMol });
}
