/** Quarantined candidate-reference physical experiment. No production migration.
 * The merged Physics budget is the sole authority for candidate heat terms. */
import { planBinaryDissolutionReferenceBudget, SOLUTION_THERMOCHEMISTRY_REFERENCE } from '../physics/solution-thermochemistry.js';
import { describeSucroseSolution, SOLUTION_REFERENCE } from '../physics/solution.js';
import { getMaterial } from '../materials/index.js';
import { transportKgToNg, transportSplitKg, validateTransportNg } from '../biology/metabolism/transport-mass.js';
import { exactFields, validateExperimentPure } from './physical-dissolution.js';
import type { AtomicDissolutionRequest, PersistentSolutionSample, SolutionExperimentConfig } from './physical-dissolution.js';
import type { OwnedMaterial, PersistentSample } from '../inventory/index.js';

export const CANDIDATE_SOLUTION_REFERENCE = SOLUTION_THERMOCHEMISTRY_REFERENCE.id;
export interface CandidateSolutionConfig extends SolutionExperimentConfig {
  readonly referenceId: typeof CANDIDATE_SOLUTION_REFERENCE;
}
export interface CandidateSolutionSample extends Omit<PersistentSolutionSample,'version'|'energyConvention'> {
  readonly version: 2;
  readonly energyConvention: typeof CANDIDATE_SOLUTION_REFERENCE;
}
export type CandidateExperimentSample = PersistentSample | CandidateSolutionSample;
export interface CandidateSolutionSnapshot {
  readonly version: 3;
  readonly kind: 'isolated-candidate-sucrose-dissolution';
  readonly config: CandidateSolutionConfig;
  readonly revision: number;
  readonly nextSampleId: number;
  readonly samples: readonly CandidateExperimentSample[];
}
export interface CandidateDissolutionRequest extends Omit<AtomicDissolutionRequest,'kind'> {
  readonly kind: 'dissolve-sucrose-candidate';
  readonly referenceId: typeof CANDIDATE_SOLUTION_REFERENCE;
}
const namespace=/^solution-candidate:[a-zA-Z0-9_-]+$/;
function id(n:number):void {
  if(!Number.isSafeInteger(n)||n<=0) throw new RangeError('Invalid candidate sample ID');
}
export function candidateConfig(input:CandidateSolutionConfig):CandidateSolutionConfig {
  exactFields(input,['referenceId','crystalOwnerId','solventOwnerId','heatOwnerId','productOwnerId','productCapacityNg','pressurePa']);
  const c={...input};
  const owners=[c.crystalOwnerId,c.solventOwnerId,c.heatOwnerId,c.productOwnerId];
  if(c.referenceId!==CANDIDATE_SOLUTION_REFERENCE) throw new RangeError('Incompatible candidate reference');
  if(owners.some(o=>typeof o!=='string'||!namespace.test(o))||new Set(owners).size!==4)
    throw new RangeError('Distinct candidate solution owners required');
  validateTransportNg(c.productCapacityNg,1);
  if(c.pressurePa!==100000) throw new RangeError('Unsupported candidate pressure');
  return Object.freeze(c);
}
export function validateCandidatePure(s:OwnedMaterial,c:CandidateSolutionConfig):number {
  // Same deliberately narrow 25 C feed and 25–30 C source restrictions.
  return validateExperimentPure(s,c);
}
export function copyCandidateRequest(input:CandidateDissolutionRequest):CandidateDissolutionRequest {
  exactFields(input,['kind','referenceId','expectedRevision','crystalSampleId','solventSampleId','heatSampleId',
    'crystalOwnerId','solventOwnerId','heatOwnerId','productOwnerId','requestedDissolvedNg']);
  const q={...input};
  if(q.kind!=='dissolve-sucrose-candidate'||q.referenceId!==CANDIDATE_SOLUTION_REFERENCE)
    throw new RangeError('Incompatible candidate request reference');
  const ids=[q.crystalSampleId,q.solventSampleId,q.heatSampleId];
  ids.forEach(id);
  if(new Set(ids).size!==3) throw new RangeError('Duplicate dissolution participant');
  validateTransportNg(q.requestedDissolvedNg,1);
  return Object.freeze(q);
}
export function isCandidateSolution(s:CandidateExperimentSample):s is CandidateSolutionSample {
  return 'kind' in s && s.kind==='binary-sucrose-water' && s.version===2 &&
    s.energyConvention===CANDIDATE_SOLUTION_REFERENCE;
}
function budget(crystalNg:number,solventWaterNg:number) {
  return planBinaryDissolutionReferenceBudget({kind:'pure-crystal-plus-pure-water',
    crystalNg,solventWaterNg,crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,
    finalTemperatureMilliC:25000,pressurePa:100000});
}
/** Derive properties and candidate enthalpy state from the one composite.
 * No independently stored total, heat credit or pure-material alias. */
export function describeCandidateSolution(s:CandidateSolutionSample) {
  exactFields(s,['version','kind','model','energyConvention','sampleId','ownerId','solventWaterNg',
    'dissolvedSucroseNg','temperatureMilliC','pressurePa']);
  id(s.sampleId);
  if(s.version!==2||s.kind!=='binary-sucrose-water'||s.model!==SOLUTION_REFERENCE.model||
    s.energyConvention!==CANDIDATE_SOLUTION_REFERENCE||s.temperatureMilliC!==25000||s.pressurePa!==100000||
    typeof s.ownerId!=='string'||!namespace.test(s.ownerId))
    throw new RangeError('Unsupported candidate solution identity/reference');
  validateTransportNg(s.solventWaterNg,1);validateTransportNg(s.dissolvedSucroseNg,1);
  const referenceBudget=budget(s.dissolvedSucroseNg,s.solventWaterNg);
  const properties=describeSucroseSolution({solventWaterNg:s.solventWaterNg,dissolvedSucroseNg:s.dissolvedSucroseNg,
    temperatureMilliC:s.temperatureMilliC,pressurePa:s.pressurePa});
  validateTransportNg(properties.totalMassNg,1);
  if(properties.totalMassNg!==referenceBudget.totalMassNg||properties.sensibleEnthalpyJ!==0||
    !Number.isFinite(properties.heatCapacityJPerK)||properties.heatCapacityJPerK<=0||
    !Number.isFinite(properties.densityKgPerM3)||properties.densityKgPerM3<=0)
    throw new RangeError('Invalid candidate solution properties');
  return Object.freeze({properties,referenceBudget});
}
export function candidateRecord(input:CandidateSolutionSample,c:CandidateSolutionConfig):CandidateSolutionSample {
  const s=Object.freeze({...input});
  describeCandidateSolution(s);
  if(s.ownerId!==c.productOwnerId) throw new RangeError('Unauthorized candidate product owner');
  return s;
}
export function candidateProductMass(samples:readonly CandidateExperimentSample[],c:CandidateSolutionConfig):number {
  let total=0n;
  for(const s of samples) {
    if(!isCandidateSolution(s)||s.ownerId!==c.productOwnerId) throw new RangeError('Invalid candidate product holding');
    total+=BigInt(describeCandidateSolution(s).properties.totalMassNg);
    if(total>BigInt(c.productCapacityNg)) throw new RangeError('Candidate product capacity exceeded');
  }
  return Number(total);
}
function near(a:number,b:number,label:string):void {
  if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>64*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b)))
    throw new RangeError(label+' does not close at physical resolution');
}
export function stageCandidateDissolution(q:CandidateDissolutionRequest,c:CandidateSolutionConfig,
  crystal:PersistentSample,solvent:PersistentSample,heat:PersistentSample,occupiedNg:number,nextId:number) {
  if(q.referenceId!==c.referenceId||q.crystalOwnerId!==c.crystalOwnerId||q.solventOwnerId!==c.solventOwnerId||
    q.heatOwnerId!==c.heatOwnerId||q.productOwnerId!==c.productOwnerId||
    crystal.sampleId!==q.crystalSampleId||solvent.sampleId!==q.solventSampleId||heat.sampleId!==q.heatSampleId||
    crystal.ownerId!==q.crystalOwnerId||solvent.ownerId!==q.solventOwnerId||heat.ownerId!==q.heatOwnerId)
    throw new RangeError('Unauthorized candidate dissolution participant');
  const available=validateCandidatePure(crystal,c),waterNg=validateCandidatePure(solvent,c);
  validateCandidatePure(heat,c);
  const selected=validateTransportNg(q.requestedDissolvedNg,1);
  // Candidate planner dissolves the entire selected aliquot. No clipping.
  if(selected>available) throw new RangeError('Insufficient crystal for selected aliquot');
  const solution=candidateRecord({version:2,kind:'binary-sucrose-water',model:SOLUTION_REFERENCE.model,
    energyConvention:CANDIDATE_SOLUTION_REFERENCE,sampleId:nextId,ownerId:c.productOwnerId,
    solventWaterNg:waterNg,dissolvedSucroseNg:selected,temperatureMilliC:25000,pressurePa:c.pressurePa},c);
  const {properties,referenceBudget:plan}=describeCandidateSolution(solution);
  if(plan.referenceId!==c.referenceId||plan.productionCompatible!==false||plan.executable!==false||
    plan.initialSensibleJ!==0||plan.finalSensibleJ!==0) throw new RangeError('Unsupported candidate energy boundary');
  if(BigInt(occupiedNg)+BigInt(properties.totalMassNg)>BigInt(c.productCapacityNg))
    throw new RangeError('Candidate product capacity exceeded');
  const remainingKg=available===selected?0:crystal.massKg-transportSplitKg(crystal.massKg,selected);
  if(transportKgToNg(remainingKg)!==available-selected) throw new RangeError('Noncanonical crystal remainder');
  const requiredJ=plan.requiredHeatIntoSystemJ;
  if(!(requiredJ>0)||!Number.isFinite(requiredJ)) throw new RangeError('Unsupported candidate heat demand');
  const capacity=heat.massKg*getMaterial('water').specificHeatJPerKgK;
  if(!Number.isFinite(capacity)||capacity<=0||requiredJ>capacity*(heat.temperatureC-25))
    throw new RangeError('Insufficient finite heat source capacity');
  const finalHeatTemperatureC=heat.temperatureC-requiredJ/capacity;
  if(finalHeatTemperatureC<25||finalHeatTemperatureC>=heat.temperatureC)
    throw new RangeError('Unrepresentable heat source endpoint');
  near(capacity*(heat.temperatureC-finalHeatTemperatureC),requiredJ,'Candidate source heat');
  return Object.freeze({plan,solution,properties,remainingKg,finalHeatTemperatureC,requiredJ});
}
export type CandidateDissolutionStage=ReturnType<typeof stageCandidateDissolution>;

/** Independently reconstruct actual mass and source sensible loss, and replan
 * candidate enthalpy from the staged composite. No new thermochemistry formula. */
export function verifyCandidateEndpoints(stage:CandidateDissolutionStage,crystal:PersistentSample,
  solvent:PersistentSample,heat:PersistentSample,remaining:PersistentSample|null,
  cooled:PersistentSample,solution:CandidateSolutionSample) {
  const rem=remaining?transportKgToNg(remaining.massKg):0;
  if(remaining&&(remaining.sampleId!==crystal.sampleId||remaining.ownerId!==crystal.ownerId||
    remaining.materialId!==crystal.materialId||remaining.phase!==crystal.phase||remaining.temperatureC!==crystal.temperatureC))
    throw new RangeError('Crystal remainder identity changed');
  if(cooled.sampleId!==heat.sampleId||cooled.ownerId!==heat.ownerId||cooled.massKg!==heat.massKg||
    cooled.materialId!==heat.materialId||cooled.phase!==heat.phase||cooled.temperatureC!==stage.finalHeatTemperatureC||
    cooled.temperatureC<25||cooled.temperatureC>=heat.temperatureC)
    throw new RangeError('Heat source identity/endpoint changed');
  if(solution!==stage.solution) throw new RangeError('Candidate solution staging identity changed');
  const {properties,referenceBudget:actualBudget}=describeCandidateSolution(solution);
  const beforeCrystal=transportKgToNg(crystal.massKg),beforeWater=transportKgToNg(solvent.massKg);
  if(BigInt(beforeCrystal)!==BigInt(rem)+BigInt(solution.dissolvedSucroseNg)||
    beforeWater!==solution.solventWaterNg||
    BigInt(beforeCrystal)+BigInt(beforeWater)!==BigInt(rem)+BigInt(properties.totalMassNg))
    throw new RangeError('Actual component mass does not close');
  const actualHeatLossJ=cooled.massKg*getMaterial('water').specificHeatJPerKgK*(heat.temperatureC-cooled.temperatureC);
  // All feeds and the product are at Tref; reconstruct actual sensible terms
  // from records, not a nominal transfer or the planner's output totals.
  const actualFeedSensibleJ=(beforeCrystal-rem)/1e12*getMaterial('sucrose').specificHeatJPerKgK*(crystal.temperatureC-25)
    +solvent.massKg*getMaterial('water').specificHeatJPerKgK*(solvent.temperatureC-25);
  const actualProductSensibleJ=properties.heatCapacityJPerK*(solution.temperatureMilliC/1000-25);
  near(actualFeedSensibleJ,actualBudget.initialSensibleJ,'Actual feed sensible');
  near(actualProductSensibleJ,actualBudget.finalSensibleJ,'Actual product sensible');
  const actualDemandJ=actualBudget.diluteReferenceJ+actualBudget.excessEnthalpyJ+actualProductSensibleJ-actualFeedSensibleJ;
  near(actualBudget.diluteReferenceJ,stage.plan.diluteReferenceJ,'Candidate dilute reference');
  near(actualBudget.excessEnthalpyJ,stage.plan.excessEnthalpyJ,'Candidate finite excess');
  near(actualDemandJ,stage.requiredJ,'Candidate staged demand');
  near(actualHeatLossJ,actualDemandJ,'Actual candidate heat settlement');
  return Object.freeze({actualHeatLossJ,actualDemandJ,actualFeedSensibleJ,actualProductSensibleJ,
    actualDiluteReferenceJ:actualBudget.diluteReferenceJ,actualExcessEnthalpyJ:actualBudget.excessEnthalpyJ,
    candidateEnergyResidualJ:actualHeatLossJ-actualDemandJ,componentResidualNg:Object.freeze({sucrose:0,water:0})});
}
export type CandidateEndpointVerification=ReturnType<typeof verifyCandidateEndpoints>;
