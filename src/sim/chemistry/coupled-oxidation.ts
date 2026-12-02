/** Conditional reference-state oxidation with actual, disjoint water ballast.
 * Physics owns the budget. This adapter binds it to authorized inventory records.
 */
import { CARBON_OXIDATION, massKgToMoles } from './reactions.js';
import { referenceAccount, stageOxidationMatter } from './physical-oxidation.js';
import type { CarbonOxidationRequest, ReferenceChemistryAccount, ReferenceOxidationStage } from './physical-oxidation.js';
import { ENERGY_REFERENCE, planEnergyBudget } from '../physics/energy-accounting.js';
import { getMaterial } from '../materials/index.js';
import type { PersistentSample } from '../inventory/index.js';

export interface WaterThermalRequest {
  readonly sampleId: number;
  readonly ownerId: string;
  readonly finalTemperatureC: number;
}
export interface CoupledCarbonOxidationRequest extends Omit<CarbonOxidationRequest, 'kind'> {
  readonly kind: 'coupled-carbon-oxidation';
  readonly thermalParticipants: readonly WaterThermalRequest[];
  /** Explicit permission to send unused release to the existing receive-only sink. */
  readonly allowReferenceHeat: boolean;
}
export interface WaterThermalMovement {
  readonly before: PersistentSample;
  readonly after: PersistentSample;
  readonly sensibleChangeJ: number;
}
export interface CoupledOxidationStage extends ReferenceOxidationStage {
  readonly energyBudget: ReturnType<typeof planEnergyBudget>;
  readonly waterHeatingJ: number;
}
const MAX_PARTICIPANTS = 16;
const MIN_NORMAL = 2 ** -1022;
function fields(o: object, keys: readonly string[]): void {
  if (!o || typeof o !== 'object' || Array.isArray(o) ||
      Object.keys(o).some(k => !keys.includes(k))) throw new TypeError('Unsupported coupling input field');
}
function positive(n: number): void {
  if (!Number.isFinite(n) || n < MIN_NORMAL) throw new RangeError('Unrepresentable positive coupling quantity');
}
function addPositive(a: number,b: number): number {
  const n = a+b;
  if (!Number.isFinite(n) || (a>0 && b>0 && (n===a || n===b)))
    throw new RangeError('Unrepresentable coupling sum');
  return n;
}
function near(a: number,b: number,scale: number,label: string): void {
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(scale) ||
      Math.abs(a-b) > 64*Number.EPSILON*scale) throw new RangeError(label+' does not close');
}
function sampleId(n: number): void {
  if (!Number.isSafeInteger(n) || n<=0) throw new RangeError('Invalid thermal sample ID');
}
function temp(t: number): void {
  if (!Number.isFinite(t) || t<20 || t>30) throw new RangeError('Unsupported water temperature');
}

/** Detach and validate request primitives before reading authoritative state. */
export function copyCoupledRequest(request: CoupledCarbonOxidationRequest): CoupledCarbonOxidationRequest {
  fields(request,['kind','expectedRevision','graphiteSampleId','oxygenSampleId','graphiteOwnerId','oxygenOwnerId',
    'productOwnerId','heatAccountId','requestedExtentMol','thermalParticipants','allowReferenceHeat']);
  const q = {...request};
  if (q.kind!=='coupled-carbon-oxidation' || typeof q.allowReferenceHeat!=='boolean' ||
      !Array.isArray(q.thermalParticipants) || q.thermalParticipants.length===0 ||
      q.thermalParticipants.length>MAX_PARTICIPANTS) throw new RangeError('Invalid coupled oxidation request');
  const seen = new Set<number>([q.graphiteSampleId,q.oxygenSampleId]);
  const thermalParticipants = Array.from(q.thermalParticipants,p=>{
    fields(p,['sampleId','ownerId','finalTemperatureC']);
    const t = {...p};
    sampleId(t.sampleId);
    if (seen.has(t.sampleId)) throw new RangeError('Duplicate or reacting thermal participant');
    seen.add(t.sampleId);
    temp(t.finalTemperatureC);
    if (typeof t.ownerId!=='string') throw new RangeError('Invalid thermal owner');
    return Object.freeze(t);
  }).sort((a,b)=>a.sampleId-b.sampleId);
  return Object.freeze({...q,thermalParticipants:Object.freeze(thermalParticipants)});
}

function heating(before: PersistentSample, finalTemperatureC: number): number {
  temp(before.temperatureC); temp(finalTemperatureC);
  const cp = before.massKg*getMaterial('water').specificHeatJPerKgK;
  positive(cp);
  const gain = cp*(finalTemperatureC-before.temperatureC);
  positive(gain); // no cooling, no zero or rounded-away change, no heat as source
  return gain;
}

/** Replan from actual available masses and actual unchanged water records.
 * Does not allocate or mutate; inventory rechecks the staged physical endpoints.
 */
export function stageCoupledOxidation(q: CoupledCarbonOxidationRequest, account: ReferenceChemistryAccount,
  graphite: PersistentSample, oxygen: PersistentSample, waters: readonly PersistentSample[]): CoupledOxidationStage {
  if (account.thermalOwnerId===undefined) throw new RangeError('Thermal coupling not enabled');
  if (waters.length!==q.thermalParticipants.length) throw new RangeError('Missing water participant');
  const matter = stageOxidationMatter({...q,kind:'carbon-oxidation'},account,graphite,oxygen);
  let requestedHeatingJ=0;
  const thermal = q.thermalParticipants.map((p,i)=>{
    const w=waters[i]!;
    if (!w || w.sampleId!==p.sampleId || w.ownerId!==p.ownerId || w.ownerId!==account.thermalOwnerId ||
        w.materialId!=='water' || w.phase!=='liquid') throw new RangeError('Unauthorized or incompatible water participant');
    if (w.sampleId===graphite.sampleId || w.sampleId===oxygen.sampleId)
      throw new RangeError('Reacting thermal participant');
    requestedHeatingJ=addPositive(requestedHeatingJ,heating(w,p.finalTemperatureC));
    return {id:'sample:'+w.sampleId,sample:{materialId:w.materialId,phase:w.phase,massKg:w.massKg,
      temperatureC:w.temperatureC},finalTemperatureC:p.finalTemperatureC};
  });
  const release=matter.plan.referenceEnergyReleaseJ;
  positive(release);
  const remainingJ=release-requestedHeatingJ;
  if (!Number.isFinite(remainingJ) || remainingJ<0) throw new RangeError('Water heating exceeds reaction release');
  if (remainingJ>0 && !q.allowReferenceHeat) throw new RangeError('Insufficient permitted thermal capacity for release');
  const energyBudget=planEnergyBudget({
    boundary:'constant-pressure',pressurePa:account.referencePressurePa,
    reaction:{equation:CARBON_OXIDATION,available:[
      {speciesId:'carbon-graphite',amountMol:massKgToMoles('carbon-graphite',graphite.massKg)},
      {speciesId:'oxygen',amountMol:massKgToMoles('oxygen',oxygen.massKg)},
    ],extentMol:matter.plan.extentMol,reactantTemperatureC:ENERGY_REFERENCE.temperatureC,
    productTemperatureC:ENERGY_REFERENCE.temperatureC},
    thermal,
    accounts:remainingJ===0?[]:[{id:account.heatAccountId,channel:'heat',authorization:'receive',
      balanceJ:account.receivedJ,capacityJ:account.capacityJ,flowJ:-remainingJ}],
  });
  const nextAccount=referenceAccount(account,energyBudget.accounts[0]?.afterJ??account.receivedJ);
  const referenceHeatReceivedJ=nextAccount.receivedJ-account.receivedJ;
  if (referenceHeatReceivedJ<0) throw new RangeError('Reference heat is not spendable');
  return Object.freeze({...matter,nextAccount,referenceHeatReceivedJ,energyBudget,
    waterHeatingJ:energyBudget.thermalChangeJ});
}

/** Independent checks on actual staged records, not planner totals. Water's
 * unchanged mass/identity makes its C/H/O and formation terms cancel exactly.
 * The original matter stage also checks whole and reacted mass/element totals.
 */
export function verifyCoupledEndpoints(stage: CoupledOxidationStage, prior: ReferenceChemistryAccount,
  graphite: PersistentSample, oxygen: PersistentSample,
  graphiteAfter: PersistentSample|null, oxygenAfter: PersistentSample|null,
  product: PersistentSample, waters: readonly PersistentSample[], heated: readonly PersistentSample[]) {
  const remainder=(before:PersistentSample,after:PersistentSample|null)=>{
    if (!after) return 0;
    if (after.sampleId!==before.sampleId || after.ownerId!==before.ownerId || after.materialId!==before.materialId ||
        after.phase!==before.phase || after.temperatureC!==before.temperatureC)
      throw new RangeError('Reactant remainder identity changed');
    return after.massKg;
  };
  const cLeft=remainder(graphite,graphiteAfter),oLeft=remainder(oxygen,oxygenAfter);
  const cKg=graphite.massKg-cLeft,oKg=oxygen.massKg-oLeft;
  positive(cKg);positive(oKg);
  if (product.materialId!=='carbon-dioxide' || product.phase!=='gas' ||
      product.temperatureC!==ENERGY_REFERENCE.temperatureC || product.ownerId!==prior.productOwnerId)
    throw new RangeError('Invalid staged reaction product');
  const n=product.massKg/.044009;
  positive(n);
  near(cKg/.012011,n,n,'Staged carbon');
  near(2*oKg/.031998,2*n,2*n,'Staged oxygen');
  near(cKg+oKg,product.massKg,product.massKg,'Staged reacted mass');
  const beforeKg=graphite.massKg+oxygen.massKg,afterKg=cLeft+oLeft+product.massKg;
  near(beforeKg,afterKg,beforeKg,'Staged whole reacting mass');
  if (waters.length!==heated.length) throw new RangeError('Missing staged water participant');
  let waterHeatingJ=0;
  const movements=waters.map((w,i)=>{
    const h=heated[i]!;
    if (!h || h.sampleId!==w.sampleId || h.ownerId!==w.ownerId || h.massKg!==w.massKg ||
        h.materialId!==w.materialId || h.phase!==w.phase)
      throw new RangeError('Water identity or mass changed');
    const sensibleChangeJ=heating(w,h.temperatureC);
    const p=stage.energyBudget.thermal.find(p=>p.id==='sample:'+w.sampleId);
    if (!p || p.after.temperatureC!==h.temperatureC) throw new RangeError('Staged thermal endpoint mismatch');
    near(sensibleChangeJ,p.sensibleChangeJ,sensibleChangeJ,'Staged water heating');
    waterHeatingJ=addPositive(waterHeatingJ,sensibleChangeJ);
    return Object.freeze({before:w,after:h,sensibleChangeJ});
  });
  const actualRelease=n*393510,actualCredit=stage.nextAccount.receivedJ-prior.receivedJ;
  positive(actualRelease);
  if (actualCredit<0 || stage.nextAccount.receivedJ>prior.capacityJ)
    throw new RangeError('Invalid actual reference heat movement');
  near(actualRelease,stage.plan.referenceEnergyReleaseJ,actualRelease,'Staged reaction enthalpy');
  near(waterHeatingJ,stage.waterHeatingJ,waterHeatingJ,'Staged thermal total');
  near(actualCredit,stage.referenceHeatReceivedJ,actualCredit,'Staged account credit');
  const allocated=addPositive(waterHeatingJ,actualCredit);
  near(actualRelease,allocated,actualRelease,'Staged reference energy');
  return Object.freeze({thermalMovements:Object.freeze(movements),actualWaterHeatingJ:waterHeatingJ,
    referenceEnergyResidualJ:allocated-actualRelease});
}
