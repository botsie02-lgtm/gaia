import { combineSamples, validateQuantity, validateSample } from '../materials/index.js';
import type { MaterialSample } from '../materials/index.js';
import { createResourceConverter } from '../physics/index.js';
import type { ResourceCalibration } from '../physics/index.js';
import { sensibleEnergyJ, stepThermalContact } from '../thermal/index.js';
import type { ThermalContact } from '../thermal/index.js';
import { referenceAccount, stageReferenceOxidation } from '../chemistry/physical-oxidation.js';
import type { CarbonOxidationRequest, ReferenceChemistryConfig, ReferenceChemistryAccount,
  ReferenceOxidationStage } from '../chemistry/physical-oxidation.js';
import { copyDissolutionRequest, exactFields, isSolutionSample, productMassNg, solutionExperimentConfig,
  solutionRecord, stageLocalDissolution, validateExperimentPure, verifyLocalEndpoints } from '../chemistry/physical-dissolution.js';
import type { AtomicDissolutionRequest, ExperimentSample, PersistentSolutionSample, SolutionExperimentConfig,
  SolutionExperimentSnapshot, LocalDissolutionStage } from '../chemistry/physical-dissolution.js';
import { candidateConfig, candidateRecord, candidateProductMass, copyCandidateRequest, isCandidateSolution,
  stageCandidateDissolution, validateCandidatePure, verifyCandidateEndpoints } from '../chemistry/candidate-dissolution.js';
import type { CandidateDissolutionRequest, CandidateDissolutionStage, CandidateEndpointVerification,
  CandidateExperimentSample, CandidateSolutionConfig, CandidateSolutionSample, CandidateSolutionSnapshot } from '../chemistry/candidate-dissolution.js';
import { copyCoupledRequest, stageCoupledOxidation, verifyCoupledEndpoints } from '../chemistry/coupled-oxidation.js';
import type { CoupledCarbonOxidationRequest, CoupledOxidationStage, WaterThermalMovement } from '../chemistry/coupled-oxidation.js';

/** World-scoped monotonic ID. Owner IDs are caller-defined, namespaced strings. */
export type SampleId = number;
export type OwnerId = string;

export interface OwnedMaterial extends MaterialSample {
  readonly ownerId: OwnerId;
}
export interface PersistentSample extends OwnedMaterial {
  readonly sampleId: SampleId;
}
export interface LegacyMaterial {
  readonly ownerId: OwnerId;
  readonly resourceId: string;
  readonly units: number;
  readonly temperatureC: number;
}
export interface InventorySnapshot {
  readonly version: 1;
  readonly revision: number;
  readonly nextSampleId: SampleId;
  readonly samples: readonly PersistentSample[];
  readonly referenceChemistry?: ReferenceChemistryAccount;
}
export type InventoryOperation =
  | { readonly kind: 'transfer'; readonly sampleId: SampleId; readonly fromOwnerId: OwnerId; readonly toOwnerId: OwnerId }
  | { readonly kind: 'split'; readonly sampleId: SampleId; readonly massKg: number }
  | { readonly kind: 'combine'; readonly a: SampleId; readonly b: SampleId }
  | { readonly kind: 'heat'; readonly a: SampleId; readonly b: SampleId; readonly contact: ThermalContact };

export interface CarbonOxidationReceipt extends ReferenceOxidationStage {
  readonly revision: number;
  readonly product: PersistentSample;
  readonly createdIds: readonly SampleId[];
  readonly retiredIds: readonly SampleId[];
  /** Diagnostic only: old absolute-zero cp bookkeeping changes with identity. */
  readonly legacySensibleEnergyChangeJ: number;
}
export interface CoupledCarbonOxidationReceipt extends CarbonOxidationReceipt, CoupledOxidationStage {
  readonly thermalMovements: readonly WaterThermalMovement[];
  readonly actualWaterHeatingJ: number;
  readonly referenceEnergyResidualJ: number;
}
export interface AtomicDissolutionReceipt extends LocalDissolutionStage {
  readonly revision: number;
  readonly crystalBefore: PersistentSample;
  readonly crystalAfter: PersistentSample | null;
  readonly solventBefore: PersistentSample;
  readonly heatBefore: PersistentSample;
  readonly heatAfter: PersistentSample;
  readonly createdIds: readonly SampleId[];
  readonly retiredIds: readonly SampleId[];
  readonly actualHeatLossJ: number;
  readonly actualDemandJ: number;
  readonly localEnergyResidualJ: number;
  readonly componentResidualNg: Readonly<{sucrose:number;water:number}>;
}
export interface CandidateDissolutionReceipt extends CandidateDissolutionStage, CandidateEndpointVerification {
  readonly revision: number;
  readonly crystalBefore: PersistentSample;
  readonly crystalAfter: PersistentSample | null;
  readonly solventBefore: PersistentSample;
  readonly heatBefore: PersistentSample;
  readonly heatAfter: PersistentSample;
  readonly createdIds: readonly SampleId[];
  readonly retiredIds: readonly SampleId[];
}
export interface HeatReceipt {
  readonly a: SampleId;
  readonly b: SampleId;
  readonly transferredEnergyJ: number;
}
export interface InventoryReceipt {
  readonly revision: number;
  readonly createdIds: readonly SampleId[];
  readonly retiredIds: readonly SampleId[];
  readonly heat: readonly HeatReceipt[];
}

function integer(value: number, minimum: number): void {
  if (!Number.isSafeInteger(value) || value < minimum) throw new RangeError('Invalid inventory integer');
}
function owner(value: OwnerId): void {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('Invalid owner ID');
}
function record(sample: OwnedMaterial, sampleId: SampleId): PersistentSample {
  validateSample(sample);
  owner(sample.ownerId);
  integer(sampleId, 1);
  if (sample.massKg === 0) throw new RangeError('Persistent samples must have positive mass');
  sensibleEnergyJ(sample); // Reject unrepresentable modeled energy/capacity at entry.
  return Object.freeze({
    sampleId, ownerId: sample.ownerId, materialId: sample.materialId,
    massKg: sample.massKg, temperatureC: sample.temperatureC === 0 ? 0 : sample.temperatureC,
    phase: sample.phase,
  });
}
function conserved(before: number, after: number, name: string): void {
  validateQuantity(before);
  validateQuantity(after);
  const tolerance = Math.max(8 * Number.MIN_VALUE, 16 * Number.EPSILON * Math.max(before, after));
  if (Math.abs(before - after) > tolerance) throw new RangeError(name + ' not conserved');
}
function pairEnergy(a: MaterialSample, b: MaterialSample): number {
  const total = sensibleEnergyJ(a) + sensibleEnergyJ(b);
  validateQuantity(total);
  return total;
}
// In addition to pair conservation, reject severely distorted small mass
// movements even when the total's floating-point tolerance would hide them.
function resolvedMass(actual: number, requested: number): void {
  if (actual <= 0 || Math.abs(actual - requested) / requested > 1e-9) {
    throw new RangeError('Mass movement below numerical resolution');
  }
}

/**
 * One authoritative registry per simulation world. Owners are views of this
 * registry, not independent stockpiles. Mutation is only via a synchronous,
 * revision-checked, all-or-nothing transaction. No creation after bootstrap
 * except by splitting/combining or explicitly authorized reference oxidation.
 */
export class PhysicalInventory {
  #samples = new Map<SampleId, PersistentSample>();
  // Derived membership only: the registry remains the sole physical authority.
  #ownerSamples = new Map<OwnerId, Set<SampleId>>();
  #nextSampleId = 1;
  #revision = 0;
  #referenceChemistry?: ReferenceChemistryAccount;
  #solutionConfig?: SolutionExperimentConfig;
  #candidateConfig?: CandidateSolutionConfig;
  #candidateSolutions = new Map<SampleId, CandidateSolutionSample>();
  #solutions = new Map<SampleId, PersistentSolutionSample>();
  private constructor() {}

  /** Publish validated final records only, after the entire transaction stages.
   * Membership is changed only when an ID enters, leaves or changes owner. */
  #publish(id: SampleId, sample: PersistentSample | null): void {
    const previous = this.#samples.get(id);
    if (previous && previous.ownerId !== sample?.ownerId) {
      const ids = this.#ownerSamples.get(previous.ownerId)!;
      ids.delete(id);
      if (ids.size === 0) this.#ownerSamples.delete(previous.ownerId);
    }
    if (sample) {
      if (previous?.ownerId !== sample.ownerId) {
        let ids = this.#ownerSamples.get(sample.ownerId);
        if (!ids) {
          ids = new Set<SampleId>();
          this.#ownerSamples.set(sample.ownerId, ids);
        }
        ids.add(id);
      }
      this.#samples.set(id, sample);
    } else {
      this.#samples.delete(id);
    }
  }

  static initialize(samples: readonly OwnedMaterial[] = [], chemistry?: ReferenceChemistryConfig): PhysicalInventory {
    if (!Array.isArray(samples)) throw new TypeError('Expected initial samples');
    const store = new PhysicalInventory();
    if (chemistry !== undefined) store.#referenceChemistry = referenceAccount(chemistry, 0);
    for (const sample of samples) {
      const id = store.#nextSampleId;
      integer(id + 1, 1);
      store.#publish(id, record(sample, id));
      store.#nextSampleId++;
    }
    return store;
  }

  /** Trusted isolated laboratory bootstrap. Uses the same ID allocator,
   * owner index and revision authority, but never exposes a legacy projection. */
  static initializeSolutionExperiment(samples: readonly OwnedMaterial[], config: SolutionExperimentConfig): PhysicalInventory {
    if(!Array.isArray(samples)) throw new TypeError('Expected actual pure samples');
    const c=solutionExperimentConfig(config);
    const store=new PhysicalInventory();
    store.#solutionConfig=c;
    for(const input of samples) {
      exactFields(input,['ownerId','materialId','phase','massKg','temperatureC']);
      const s=record(input,store.#nextSampleId);
      validateExperimentPure(s,c);
      integer(store.#nextSampleId+1,1);
      store.#publish(s.sampleId,s);
      store.#nextSampleId++;
    }
    return store;
  }

  /** Trusted versioned restore; legacy restore rejects this entire schema. */
  static restoreSolutionExperiment(snapshot: SolutionExperimentSnapshot): PhysicalInventory {
    exactFields(snapshot,['version','kind','revision','nextSampleId','config','samples']);
    if(snapshot.version!==2||snapshot.kind!=='isolated-sucrose-dissolution'||!Array.isArray(snapshot.samples))
      throw new TypeError('Invalid solution experiment snapshot');
    integer(snapshot.revision,0);integer(snapshot.nextSampleId,1);
    const store=new PhysicalInventory(),c=solutionExperimentConfig(snapshot.config);
    store.#solutionConfig=c;
    for(const input of snapshot.samples) {
      if(!input||typeof input!=='object') throw new TypeError('Invalid experiment sample');
      integer(input.sampleId,1);
      if(input.sampleId>=snapshot.nextSampleId||store.#samples.has(input.sampleId)||store.#solutions.has(input.sampleId))
        throw new RangeError('Duplicate or unallocated experiment sample ID');
      if(isSolutionSample(input)) store.#publishSolution(solutionRecord(input,c));
      else {
        exactFields(input,['sampleId','ownerId','materialId','phase','massKg','temperatureC']);
        const s=record(input,input.sampleId);
        validateExperimentPure(s,c);
        store.#publish(s.sampleId,s);
      }
    }
    if(store.#solutions.size!==snapshot.revision) throw new RangeError('Invalid isolated solution history count');
    productMassNg(store.forExperimentOwner(c.productOwnerId),c);
    store.#revision=snapshot.revision;store.#nextSampleId=snapshot.nextSampleId;
    return store;
  }

  #publishSolution(s: PersistentSolutionSample): void {
    this.#solutions.set(s.sampleId,s);
    let ids=this.#ownerSamples.get(s.ownerId);
    if(!ids) {ids=new Set<SampleId>();this.#ownerSamples.set(s.ownerId,ids);}
    ids.add(s.sampleId);
  }
  #requireLegacy(): void {
    if(this.#solutionConfig||this.#candidateConfig) throw new RangeError('Unsupported legacy operation on isolated solution experiment');
  }
  #requireExperiment(): SolutionExperimentConfig {
    if(!this.#solutionConfig) throw new RangeError('Isolated solution experiment not enabled');
    return this.#solutionConfig;
  }
  getExperimentSample(sampleId: SampleId): ExperimentSample | undefined {
    this.#requireExperiment();
    integer(sampleId,1);
    return this.#samples.get(sampleId)??this.#solutions.get(sampleId);
  }
  forExperimentOwner(ownerId: OwnerId): readonly ExperimentSample[] {
    this.#requireExperiment();
    owner(ownerId);
    const ids=this.#ownerSamples.get(ownerId);
    return Object.freeze(ids?[...ids].sort((a,b)=>a-b)
      .map(id=>(this.#samples.get(id)??this.#solutions.get(id))!):[]);
  }
  solutionSnapshot(): SolutionExperimentSnapshot {
    const config=this.#requireExperiment();
    return Object.freeze({version:2,kind:'isolated-sucrose-dissolution',revision:this.#revision,
      nextSampleId:this.#nextSampleId,config,
      samples:Object.freeze([...this.#samples.values(),...this.#solutions.values()].sort((a,b)=>a.sampleId-b.sampleId))});
  }

  /** One conditional local calorimetric experiment: actual warm water pays
   * the direct dilute dissolution demand. No global formation-enthalpy coupling. */
  dissolveSucroseLocal(request: AtomicDissolutionRequest): AtomicDissolutionReceipt {
    const config=this.#requireExperiment(),q=copyDissolutionRequest(request);
    integer(q.expectedRevision,0);
    if(q.expectedRevision!==this.#revision) throw new RangeError('Stale inventory revision');
    integer(this.#revision+1,0);
    const read=(id:SampleId):PersistentSample=>{
      const s=this.#samples.get(id);
      if(!s) throw new RangeError('Missing or unsupported pure participant');
      return s;
    };
    const crystal=read(q.crystalSampleId),solvent=read(q.solventSampleId),heat=read(q.heatSampleId);
    const occupiedNg=productMassNg(this.forExperimentOwner(config.productOwnerId),config);
    const nextId=this.#nextSampleId;
    integer(nextId+1,1);
    const stage=stageLocalDissolution(q,config,crystal,solvent,heat,occupiedNg,nextId);
    const remaining=stage.remainingKg===0?null:record({...crystal,massKg:stage.remainingKg},crystal.sampleId);
    const cooled=record({...heat,temperatureC:stage.finalHeatTemperatureC},heat.sampleId);
    const verification=verifyLocalEndpoints(stage,crystal,solvent,heat,remaining,cooled,stage.solution);
    const retiredIds=Object.freeze(remaining?[solvent.sampleId]:[crystal.sampleId,solvent.sampleId]);
    const receipt=Object.freeze({...stage,...verification,revision:q.expectedRevision+1,
      crystalBefore:crystal,crystalAfter:remaining,solventBefore:solvent,heatBefore:heat,heatAfter:cooled,
      createdIds:Object.freeze([nextId]),retiredIds});
    if(this.#revision!==q.expectedRevision) throw new RangeError('Stale inventory revision');
    // No failure-capable validation or external callback after publication begins.
    this.#publish(crystal.sampleId,remaining);
    this.#publish(solvent.sampleId,null);
    this.#publish(heat.sampleId,cooled);
    this.#publishSolution(stage.solution);
    this.#nextSampleId=nextId+1;this.#revision=receipt.revision;
    return receipt;
  }

  /** Distinct trusted bootstrap: no local-direct or production reference
   * mode is installed on this inventory. No conversion/migration method. */
  static initializeCandidateSolutionExperiment(samples:readonly OwnedMaterial[],config:CandidateSolutionConfig):PhysicalInventory {
    if(!Array.isArray(samples)) throw new TypeError('Expected actual pure samples');
    const c=candidateConfig(config),store=new PhysicalInventory();
    store.#candidateConfig=c;
    for(const input of samples) {
      exactFields(input,['ownerId','materialId','phase','massKg','temperatureC']);
      const s=record(input,store.#nextSampleId);
      validateCandidatePure(s,c);
      integer(store.#nextSampleId+1,1);
      store.#publish(s.sampleId,s);
      store.#nextSampleId++;
    }
    return store;
  }

  static restoreCandidateSolutionExperiment(snapshot:CandidateSolutionSnapshot):PhysicalInventory {
    exactFields(snapshot,['version','kind','revision','nextSampleId','config','samples']);
    if(snapshot.version!==3||snapshot.kind!=='isolated-candidate-sucrose-dissolution'||!Array.isArray(snapshot.samples))
      throw new TypeError('Invalid candidate solution snapshot');
    integer(snapshot.revision,0);integer(snapshot.nextSampleId,1);
    const store=new PhysicalInventory(),c=candidateConfig(snapshot.config);
    store.#candidateConfig=c;
    for(const input of snapshot.samples) {
      if(!input||typeof input!=='object') throw new TypeError('Invalid candidate experiment sample');
      integer(input.sampleId,1);
      if(input.sampleId>=snapshot.nextSampleId||store.#samples.has(input.sampleId)||store.#candidateSolutions.has(input.sampleId))
        throw new RangeError('Duplicate or unallocated candidate sample ID');
      if(isCandidateSolution(input)) store.#publishCandidateSolution(candidateRecord(input,c));
      else {
        exactFields(input,['sampleId','ownerId','materialId','phase','massKg','temperatureC']);
        const s=record(input,input.sampleId);
        validateCandidatePure(s,c);
        store.#publish(s.sampleId,s);
      }
    }
    if(store.#candidateSolutions.size!==snapshot.revision) throw new RangeError('Invalid candidate solution history count');
    candidateProductMass(store.forCandidateOwner(c.productOwnerId),c);
    store.#revision=snapshot.revision;store.#nextSampleId=snapshot.nextSampleId;
    return store;
  }
  #publishCandidateSolution(s:CandidateSolutionSample):void {
    this.#candidateSolutions.set(s.sampleId,s);
    let ids=this.#ownerSamples.get(s.ownerId);
    if(!ids) {ids=new Set<SampleId>();this.#ownerSamples.set(s.ownerId,ids);}
    ids.add(s.sampleId);
  }
  #requireCandidate():CandidateSolutionConfig {
    if(!this.#candidateConfig) throw new RangeError('Candidate solution experiment not enabled');
    return this.#candidateConfig;
  }
  getCandidateSample(sampleId:SampleId):CandidateExperimentSample|undefined {
    this.#requireCandidate();integer(sampleId,1);
    return this.#samples.get(sampleId)??this.#candidateSolutions.get(sampleId);
  }
  forCandidateOwner(ownerId:OwnerId):readonly CandidateExperimentSample[] {
    this.#requireCandidate();owner(ownerId);
    const ids=this.#ownerSamples.get(ownerId);
    return Object.freeze(ids?[...ids].sort((a,b)=>a-b)
      .map(id=>(this.#samples.get(id)??this.#candidateSolutions.get(id))!):[]);
  }
  candidateSolutionSnapshot():CandidateSolutionSnapshot {
    const config=this.#requireCandidate();
    return Object.freeze({version:3,kind:'isolated-candidate-sucrose-dissolution',revision:this.#revision,
      nextSampleId:this.#nextSampleId,config,
      samples:Object.freeze([...this.#samples.values(),...this.#candidateSolutions.values()].sort((a,b)=>a.sampleId-b.sampleId))});
  }

  /** Actual isolated binary candidate experiment. Only the merged candidate
   * budget may define reference/excess heat; no production or local account. */
  dissolveSucroseCandidate(request:CandidateDissolutionRequest):CandidateDissolutionReceipt {
    const config=this.#requireCandidate(),q=copyCandidateRequest(request);
    integer(q.expectedRevision,0);
    if(q.expectedRevision!==this.#revision) throw new RangeError('Stale inventory revision');
    integer(this.#revision+1,0);
    const read=(id:SampleId):PersistentSample=>{
      const s=this.#samples.get(id);
      if(!s) throw new RangeError('Missing or unsupported pure participant');
      return s;
    };
    const crystal=read(q.crystalSampleId),solvent=read(q.solventSampleId),heat=read(q.heatSampleId);
    const occupiedNg=candidateProductMass(this.forCandidateOwner(config.productOwnerId),config);
    const nextId=this.#nextSampleId;integer(nextId+1,1);
    const stage=stageCandidateDissolution(q,config,crystal,solvent,heat,occupiedNg,nextId);
    const remaining=stage.remainingKg===0?null:record({...crystal,massKg:stage.remainingKg},crystal.sampleId);
    const cooled=record({...heat,temperatureC:stage.finalHeatTemperatureC},heat.sampleId);
    const verification=verifyCandidateEndpoints(stage,crystal,solvent,heat,remaining,cooled,stage.solution);
    const retiredIds=Object.freeze(remaining?[solvent.sampleId]:[crystal.sampleId,solvent.sampleId]);
    const receipt=Object.freeze({...stage,...verification,revision:q.expectedRevision+1,
      crystalBefore:crystal,crystalAfter:remaining,solventBefore:solvent,heatBefore:heat,heatAfter:cooled,
      createdIds:Object.freeze([nextId]),retiredIds});
    if(this.#revision!==q.expectedRevision) throw new RangeError('Stale inventory revision');
    // All validation, allocations and receipt creation precede publication.
    this.#publish(crystal.sampleId,remaining);
    this.#publish(solvent.sampleId,null);
    this.#publish(heat.sampleId,cooled);
    this.#publishCandidateSolution(stage.solution);
    this.#nextSampleId=nextId+1;this.#revision=receipt.revision;
    return receipt;
  }

  /** One-time migration of explicitly calibrated, positive legacy quantities. */
  static initializeLegacy(
    entries: readonly LegacyMaterial[], calibrations: readonly ResourceCalibration[],
  ): PhysicalInventory {
    if (!Array.isArray(entries)) throw new TypeError('Expected legacy entries');
    const converter = createResourceConverter(calibrations);
    return PhysicalInventory.initialize(entries.map(entry => ({
      ...converter.toSample(entry.resourceId, entry.units, entry.temperatureC),
      ownerId: entry.ownerId,
    })));
  }

  static restore(snapshot: InventorySnapshot): PhysicalInventory {
    if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.samples)) {
      throw new TypeError('Invalid inventory snapshot version or samples');
    }
    integer(snapshot.revision, 0);
    integer(snapshot.nextSampleId, 1);
    const store = new PhysicalInventory();
    for (const sample of snapshot.samples) {
      const copy = record(sample, sample.sampleId);
      if (copy.sampleId >= snapshot.nextSampleId || store.#samples.has(copy.sampleId)) {
        throw new RangeError('Duplicate or unallocated sample ID');
      }
      store.#publish(copy.sampleId, copy);
    }
    if (snapshot.referenceChemistry !== undefined) {
      const account = referenceAccount(snapshot.referenceChemistry, snapshot.referenceChemistry.receivedJ);
      if (snapshot.revision === 0 && account.receivedJ !== 0) throw new RangeError('Unbacked reference heat at bootstrap');
      store.#referenceChemistry = account;
    }
    store.#revision = snapshot.revision;
    store.#nextSampleId = snapshot.nextSampleId;
    return store;
  }

  get revision(): number { return this.#revision; }
  /** Read-only allocation cursor for revision-checked transaction planning. */
  get nextSampleId(): SampleId { return this.#nextSampleId; }
  get(sampleId: SampleId): PersistentSample | undefined {
    this.#requireLegacy();
    integer(sampleId, 1);
    return this.#samples.get(sampleId);
  }
  forOwner(ownerId: OwnerId): readonly PersistentSample[] {
    this.#requireLegacy();
    owner(ownerId);
    const ids = this.#ownerSamples.get(ownerId);
    return Object.freeze(ids ? [...ids].sort((a, b) => a - b)
      .map(id => this.#samples.get(id)!) : []);
  }
  snapshot(): InventorySnapshot {
    this.#requireLegacy();
    return Object.freeze({
      version: 1, revision: this.#revision, nextSampleId: this.#nextSampleId,
      samples: Object.freeze([...this.#samples.values()].sort((a, b) => a.sampleId - b.sampleId)),
      ...(this.#referenceChemistry ? { referenceChemistry: this.#referenceChemistry } : {}),
    });
  }

  /** Privileged, opt-in single-reaction transaction. The controller must certify
   * purity, actual access, isothermal/standard-pressure boundaries and owner
   * authority. No callbacks, generic replacement, or external energy setter. */
  transformCarbon(request: CarbonOxidationRequest): CarbonOxidationReceipt {
    this.#requireLegacy();
    if (!request || typeof request !== 'object') throw new TypeError('Expected carbon oxidation request');
    // Detach primitive inputs before reading the store or building a stage.
    const q = { ...request };
    integer(q.expectedRevision, 0);
    if (q.expectedRevision !== this.#revision) throw new RangeError('Stale inventory revision');
    integer(this.#revision + 1, 0);
    const account = this.#referenceChemistry;
    if (!account) throw new RangeError('Reference chemistry not enabled');
    const graphite = this.get(q.graphiteSampleId);
    const oxygen = this.get(q.oxygenSampleId);
    if (!graphite || !oxygen) throw new RangeError('Unknown or retired reactant');
    const stage = stageReferenceOxidation(q, account, graphite, oxygen);
    const { nextId, staged, retiredIds, product } = this.#stageCarbonRecords(stage, graphite, oxygen);
    const before = pairEnergy(graphite, oxygen);
    let after = 0;
    for (const s of staged.values()) if (s) after += sensibleEnergyJ(s);
    validateQuantity(after);
    const legacySensibleEnergyChangeJ = after - before;
    if (!Number.isFinite(legacySensibleEnergyChangeJ)) throw new RangeError('Unrepresentable diagnostic energy');
    const receipt = Object.freeze({ ...stage, revision: q.expectedRevision + 1, product,
      createdIds: Object.freeze([nextId]), retiredIds: Object.freeze(retiredIds),
      legacySensibleEnergyChangeJ });
    if (this.#revision !== q.expectedRevision) throw new RangeError('Stale inventory revision');
    // Same touched-record publication boundary as ordinary transactions.
    // No failure-capable validation or external calls after this point.
    for (const [id,sample] of staged) this.#publish(id,sample);
    this.#nextSampleId = nextId + 1;
    this.#referenceChemistry = stage.nextAccount;
    this.#revision = receipt.revision;
    return receipt;
  }

  /** Shared touched-record staging, without publication or allocation side effects. */
  #stageCarbonRecords(stage: ReferenceOxidationStage, graphite: PersistentSample, oxygen: PersistentSample) {
    const nextId = this.#nextSampleId;
    integer(nextId + 1, 1);
    const staged = new Map<SampleId, PersistentSample | null>();
    const retiredIds: SampleId[] = [];
    for (const m of stage.movements) {
      const original = m.sampleId === graphite.sampleId ? graphite : oxygen;
      if (m.remainingMassKg === 0) {
        staged.set(m.sampleId, null);
        retiredIds.push(m.sampleId);
      } else {
        staged.set(m.sampleId, record({ ...original, massKg: m.remainingMassKg }, m.sampleId));
      }
    }
    const product = record({ ownerId: stage.nextAccount.productOwnerId, materialId: 'carbon-dioxide',
      phase: 'gas', temperatureC: 25, massKg: stage.productMassKg }, nextId);
    staged.set(nextId, product);
    return { nextId, staged, retiredIds, product };
  }

  /** Explicit conditional constant-pressure reference reaction plus finite
   * unchanged water samples. Only a valid Physics budget can publish heat. */
  transformCarbonCoupled(request: CoupledCarbonOxidationRequest): CoupledCarbonOxidationReceipt {
    this.#requireLegacy();
    const q=copyCoupledRequest(request);
    integer(q.expectedRevision,0);
    if(q.expectedRevision!==this.#revision) throw new RangeError('Stale inventory revision');
    integer(this.#revision+1,0);
    const account=this.#referenceChemistry;
    if(!account || account.thermalOwnerId===undefined) throw new RangeError('Thermal coupling not enabled');
    const read=(id:SampleId):PersistentSample=>{
      integer(id,1);
      const s=this.#samples.get(id);
      if(!s) throw new RangeError('Unknown or retired coupling sample');
      return s;
    };
    const graphite=read(q.graphiteSampleId),oxygen=read(q.oxygenSampleId);
    const waters=q.thermalParticipants.map(p=>read(p.sampleId));
    const stage=stageCoupledOxidation(q,account,graphite,oxygen,waters);
    const {nextId,staged,retiredIds,product}=this.#stageCarbonRecords(stage,graphite,oxygen);
    const heated=waters.map(w=>{
      const p=stage.energyBudget.thermal.find(x=>x.id==='sample:'+w.sampleId);
      if(!p) throw new RangeError('Missing validated thermal endpoint');
      const h=record({...w,temperatureC:p.after.temperatureC},w.sampleId);
      staged.set(w.sampleId,h);
      return h;
    });
    const verification=verifyCoupledEndpoints(stage,account,graphite,oxygen,
      staged.get(graphite.sampleId)??null,staged.get(oxygen.sampleId)??null,product,waters,heated);
    let before=pairEnergy(graphite,oxygen),after=0;
    for(const w of waters) before+=sensibleEnergyJ(w);
    for(const s of staged.values()) if(s) after+=sensibleEnergyJ(s);
    validateQuantity(before);validateQuantity(after);
    const legacySensibleEnergyChangeJ=after-before;
    if(!Number.isFinite(legacySensibleEnergyChangeJ)) throw new RangeError('Unrepresentable diagnostic energy');
    const receipt=Object.freeze({...stage,...verification,revision:q.expectedRevision+1,product,
      createdIds:Object.freeze([nextId]),retiredIds:Object.freeze(retiredIds),legacySensibleEnergyChangeJ});
    if(this.#revision!==q.expectedRevision) throw new RangeError('Stale inventory revision');
    // Same synchronous publication boundary; no caller callbacks or validation
    // after publication begins. All temperatures and the sink commit together.
    for(const [id,s] of staged) this.#publish(id,s);
    this.#nextSampleId=nextId+1;
    this.#referenceChemistry=stage.nextAccount;
    this.#revision=receipt.revision;
    return receipt;
  }

  /** Execute operations in supplied order. Only touched IDs are staged; failure
   * changes neither records, revision nor allocation cursor. A successful call
   * advances revision once, even for a valid no-op heat contact. */
  transact(expectedRevision: number, operations: readonly InventoryOperation[]): InventoryReceipt {
    this.#requireLegacy();
    integer(expectedRevision, 0);
    if (expectedRevision !== this.#revision) throw new RangeError('Stale inventory revision');
    integer(this.#revision + 1, 0);
    if (!Array.isArray(operations) || operations.length === 0) throw new TypeError('Expected operations');

    const staged = new Map<SampleId, PersistentSample | null>();
    const createdIds: SampleId[] = [];
    const retiredIds: SampleId[] = [];
    const heat: HeatReceipt[] = [];
    let nextId = this.#nextSampleId;
    const read = (id: SampleId): PersistentSample => {
      integer(id, 1);
      const sample = staged.has(id) ? staged.get(id) : this.#samples.get(id);
      if (!sample) throw new RangeError('Unknown or retired sample ID: ' + id);
      return sample;
    };
    const create = (sample: OwnedMaterial): void => {
      integer(nextId + 1, 1);
      staged.set(nextId, record(sample, nextId));
      createdIds.push(nextId++);
    };
    const retire = (id: SampleId): void => {
      staged.set(id, null);
      retiredIds.push(id);
    };
    for (const op of operations as readonly InventoryOperation[]) {
      if (!op || typeof op !== 'object') throw new TypeError('Invalid inventory operation');
      switch (op.kind) {
        case 'transfer': {
          const sample = read(op.sampleId);
          owner(op.fromOwnerId);
          owner(op.toOwnerId);
          if (sample.ownerId !== op.fromOwnerId || op.fromOwnerId === op.toOwnerId) {
            throw new RangeError('Invalid transfer ownership');
          }
          staged.set(sample.sampleId, record({ ...sample, ownerId: op.toOwnerId }, sample.sampleId));
          break;
        }
        case 'split': {
          const sample = read(op.sampleId);
          validateQuantity(op.massKg);
          if (op.massKg === 0 || op.massKg >= sample.massKg) throw new RangeError('Invalid split mass');
          const remainder = sample.massKg - op.massKg;
          if (remainder <= 0 || remainder === sample.massKg) throw new RangeError('Unrepresentable split');
          resolvedMass(sample.massKg - remainder, op.massKg);
          resolvedMass(sample.massKg - op.massKg, remainder);
          const left = record({ ...sample, massKg: remainder }, sample.sampleId);
          const right = { ...sample, massKg: op.massKg };
          conserved(sample.massKg, left.massKg + right.massKg, 'Mass');
          conserved(sensibleEnergyJ(sample), pairEnergy(left, right), 'Sensible energy');
          staged.set(left.sampleId, left);
          create(right);
          break;
        }
        case 'combine': {
          if (op.a === op.b) throw new RangeError('Cannot combine a sample with itself');
          const a = read(op.a), b = read(op.b);
          if (a.ownerId !== b.ownerId) throw new RangeError('Transfer to a common owner before combining');
          const merged = combineSamples(a, b);
          resolvedMass(merged.massKg - Math.max(a.massKg, b.massKg), Math.min(a.massKg, b.massKg));
          conserved(a.massKg + b.massKg, merged.massKg, 'Mass');
          conserved(pairEnergy(a, b), sensibleEnergyJ(merged), 'Sensible energy');
          retire(a.sampleId);
          retire(b.sampleId);
          create({ ...merged, ownerId: a.ownerId });
          break;
        }
        case 'heat': {
          if (op.a === op.b) throw new RangeError('Cannot heat a sample with itself');
          const a = read(op.a), b = read(op.b);
          const result = stepThermalContact(a, b, op.contact);
          // Retain identity, ownership, mass, material and phase.
          const left = record({ ...a, temperatureC: result.a.temperatureC }, a.sampleId);
          const right = record({ ...b, temperatureC: result.b.temperatureC }, b.sampleId);
          conserved(pairEnergy(a, b), pairEnergy(left, right), 'Sensible energy');
          staged.set(a.sampleId, left);
          staged.set(b.sampleId, right);
          heat.push(Object.freeze({ a: a.sampleId, b: b.sampleId, transferredEnergyJ: result.transferredEnergyJ }));
          break;
        }
        default: throw new TypeError('Unsupported inventory operation');
      }
    }
    // Prepare receipt before publication; no user callbacks during commit.
    const receipt = Object.freeze({
      revision: expectedRevision + 1,
      createdIds: Object.freeze(createdIds),
      retiredIds: Object.freeze(retiredIds),
      heat: Object.freeze(heat),
    });
    if (this.#revision !== expectedRevision) throw new RangeError('Stale inventory revision');
    for (const [id, sample] of staged) {
      this.#publish(id, sample);
    }
    this.#nextSampleId = nextId;
    this.#revision = receipt.revision;
    return receipt;
  }
}
