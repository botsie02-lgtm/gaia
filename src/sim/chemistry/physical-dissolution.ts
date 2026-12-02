/** Isolated local calorimetric dissolution experiment. No global chemical ledger. */
import { describeSucroseSolution, planSucroseDissolution, SOLUTION_REFERENCE } from '../physics/solution.js';
import { getMaterial } from '../materials/index.js';
import { transportKgToNg, transportNgToKg, transportSplitKg, validateTransportNg } from '../biology/metabolism/transport-mass.js';
import type { OwnedMaterial, PersistentSample } from '../inventory/index.js';

export const LOCAL_SOLUTION_ENERGY = 'local-direct-dissolution-reference' as const;
export interface SolutionExperimentConfig {
  readonly crystalOwnerId: string;
  readonly solventOwnerId: string;
  readonly heatOwnerId: string;
  readonly productOwnerId: string;
  readonly productCapacityNg: number;
  readonly pressurePa: 100000;
}
/** One composite holding. No independent total mass or duplicate pure records.
 * The local reference tag deliberately cannot be interpreted as formation H. */
export interface PersistentSolutionSample {
  readonly version: 1;
  readonly kind: 'binary-sucrose-water';
  readonly model: 'binary-sucrose-water-v1';
  readonly energyConvention: typeof LOCAL_SOLUTION_ENERGY;
  readonly sampleId: number;
  readonly ownerId: string;
  readonly solventWaterNg: number;
  readonly dissolvedSucroseNg: number;
  readonly temperatureMilliC: 25000;
  readonly pressurePa: 100000;
}
export type ExperimentSample = PersistentSample | PersistentSolutionSample;
export interface SolutionExperimentSnapshot {
  readonly version: 2;
  readonly kind: 'isolated-sucrose-dissolution';
  readonly revision: number;
  readonly nextSampleId: number;
  readonly config: SolutionExperimentConfig;
  readonly samples: readonly ExperimentSample[];
}
export interface AtomicDissolutionRequest {
  readonly kind: 'dissolve-sucrose-local';
  readonly expectedRevision: number;
  readonly crystalSampleId: number;
  readonly solventSampleId: number;
  readonly heatSampleId: number;
  readonly crystalOwnerId: string;
  readonly solventOwnerId: string;
  readonly heatOwnerId: string;
  readonly productOwnerId: string;
  readonly requestedDissolvedNg: number;
}
const CONFIG_KEYS=['crystalOwnerId','solventOwnerId','heatOwnerId','productOwnerId','productCapacityNg','pressurePa'];
const SAMPLE_KEYS=['version','kind','model','energyConvention','sampleId','ownerId','solventWaterNg',
  'dissolvedSucroseNg','temperatureMilliC','pressurePa'];
export function exactFields(value: object, keys: readonly string[]): void {
  if (!value || typeof value!=='object' || Array.isArray(value) ||
      Object.keys(value).length!==keys.length || keys.some(k=>!Object.hasOwn(value,k)))
    throw new TypeError('Unsupported solution experiment fields');
}
function id(n: number): void {
  if(!Number.isSafeInteger(n)||n<=0) throw new RangeError('Invalid solution sample ID');
}
export function solutionExperimentConfig(input: SolutionExperimentConfig): SolutionExperimentConfig {
  exactFields(input,CONFIG_KEYS);
  const c={...input};
  const owners=[c.crystalOwnerId,c.solventOwnerId,c.heatOwnerId,c.productOwnerId];
  if(owners.some(o=>typeof o!=='string'||!/^solution:[a-zA-Z0-9_-]+$/.test(o)) ||
    new Set(owners).size!==4) throw new RangeError('Distinct isolated solution owners required');
  validateTransportNg(c.productCapacityNg,1);
  if(c.pressurePa!==SOLUTION_REFERENCE.pressurePa) throw new RangeError('Unsupported solution experiment pressure');
  return Object.freeze(c);
}
export function validateExperimentPure(sample: OwnedMaterial, c: SolutionExperimentConfig): number {
  const crystal=sample.ownerId===c.crystalOwnerId;
  const heat=sample.ownerId===c.heatOwnerId;
  if(!crystal&&!heat&&sample.ownerId!==c.solventOwnerId) throw new RangeError('Unauthorized isolated pure sample owner');
  if(sample.materialId!==(crystal?'sucrose':'water') || sample.phase!==(crystal?'solid':'liquid'))
    throw new RangeError('Unsupported isolated pure sample material/phase');
  if(heat?(!Number.isFinite(sample.temperatureC)||sample.temperatureC<25||sample.temperatureC>30):sample.temperatureC!==25)
    throw new RangeError('Unsupported isolated pure sample temperature');
  return validateTransportNg(transportKgToNg(sample.massKg),1);
}
export function isSolutionSample(sample: ExperimentSample): sample is PersistentSolutionSample {
  return 'kind' in sample && sample.kind==='binary-sucrose-water';
}
export function describePhysicalSolution(sample: PersistentSolutionSample) {
  exactFields(sample,SAMPLE_KEYS);
  id(sample.sampleId);
  if(sample.version!==1 || sample.kind!=='binary-sucrose-water' || sample.model!==SOLUTION_REFERENCE.model ||
      sample.energyConvention!==LOCAL_SOLUTION_ENERGY || sample.temperatureMilliC!==25000 ||
      typeof sample.ownerId!=='string'||!/^solution:[a-zA-Z0-9_-]+$/.test(sample.ownerId))
    throw new RangeError('Unsupported physical solution identity/reference');
  validateTransportNg(sample.solventWaterNg,1);
  validateTransportNg(sample.dissolvedSucroseNg,1);
  const d=describeSucroseSolution({solventWaterNg:sample.solventWaterNg,dissolvedSucroseNg:sample.dissolvedSucroseNg,
    temperatureMilliC:sample.temperatureMilliC,pressurePa:sample.pressurePa});
  validateTransportNg(d.totalMassNg,1);
  if(!d.diluteEnergySupported || !(d.specificHeatJPerKgK>0) || !(d.heatCapacityJPerK>0) ||
    !Number.isFinite(d.heatCapacityJPerK) || !(d.densityKgPerM3>0) || !Number.isFinite(d.densityKgPerM3))
    throw new RangeError('Unsupported physical solution properties/concentration');
  return d;
}
export function solutionRecord(input: PersistentSolutionSample, c: SolutionExperimentConfig): PersistentSolutionSample {
  const sample=Object.freeze({...input});
  describePhysicalSolution(sample);
  if(sample.ownerId!==c.productOwnerId) throw new RangeError('Unauthorized solution product owner');
  return sample;
}
export function copyDissolutionRequest(input: AtomicDissolutionRequest): AtomicDissolutionRequest {
  exactFields(input,['kind','expectedRevision','crystalSampleId','solventSampleId','heatSampleId','crystalOwnerId',
    'solventOwnerId','heatOwnerId','productOwnerId','requestedDissolvedNg']);
  const q={...input};
  if(q.kind!=='dissolve-sucrose-local') throw new RangeError('Unsupported dissolution kind');
  for(const n of [q.crystalSampleId,q.solventSampleId,q.heatSampleId]) id(n);
  if(new Set([q.crystalSampleId,q.solventSampleId,q.heatSampleId]).size!==3)
    throw new RangeError('Duplicate dissolution participant');
  validateTransportNg(q.requestedDissolvedNg,1);
  return Object.freeze(q);
}
export function productMassNg(samples: readonly ExperimentSample[], c: SolutionExperimentConfig): number {
  let total=0n;
  for(const sample of samples) {
    if(!isSolutionSample(sample)||sample.ownerId!==c.productOwnerId) throw new RangeError('Invalid product owner holding');
    total+=BigInt(describePhysicalSolution(sample).totalMassNg);
    if(total>BigInt(c.productCapacityNg)) throw new RangeError('Solution product capacity exceeded');
  }
  return Number(total);
}
function near(a:number,b:number,label:string):void {
  if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>64*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b)))
    throw new RangeError(label+' does not close at physical resolution');
}
export function stageLocalDissolution(q: AtomicDissolutionRequest,c:SolutionExperimentConfig,
  crystal:PersistentSample, solvent:PersistentSample, heat:PersistentSample, occupiedNg:number, nextId:number) {
  if(q.crystalOwnerId!==c.crystalOwnerId||q.solventOwnerId!==c.solventOwnerId||
      q.heatOwnerId!==c.heatOwnerId||q.productOwnerId!==c.productOwnerId||
      crystal.ownerId!==q.crystalOwnerId||solvent.ownerId!==q.solventOwnerId||heat.ownerId!==q.heatOwnerId||
      crystal.sampleId!==q.crystalSampleId||solvent.sampleId!==q.solventSampleId||heat.sampleId!==q.heatSampleId)
    throw new RangeError('Unauthorized dissolution participant');
  const crystalNg=validateExperimentPure(crystal,c), waterNg=validateExperimentPure(solvent,c);
  validateExperimentPure(heat,c);
  const plan=planSucroseDissolution({mode:'energy-budget',pressurePa:c.pressurePa,
    crystal:{materialId:'sucrose',phase:'solid',massNg:crystalNg,temperatureMilliC:25000},
    solvent:{materialId:'water',phase:'liquid',massNg:waterNg,temperatureMilliC:25000},
    requestedDissolvedNg:q.requestedDissolvedNg,finalTemperatureMilliC:25000});
  if(!plan.solution||!plan.energy||plan.dissolvedNg<=0||plan.freeWaterNg!==0||
    plan.energy.convention!==LOCAL_SOLUTION_ENERGY||plan.energy.couplingSupported!==false||
    plan.executable!==false||!plan.solution.diluteEnergySupported)
    throw new RangeError('Unsupported local dissolution plan');
  // The pure planner is explicitly non-executable and global coupling is
  // unsupported. Only THIS isolated authority can settle a local experiment.
  const solution=solutionRecord({version:1,kind:'binary-sucrose-water',model:SOLUTION_REFERENCE.model,
    energyConvention:LOCAL_SOLUTION_ENERGY,sampleId:nextId,ownerId:c.productOwnerId,
    solventWaterNg:waterNg,dissolvedSucroseNg:plan.dissolvedNg,temperatureMilliC:25000,pressurePa:c.pressurePa},c);
  const properties=describePhysicalSolution(solution);
  if(BigInt(occupiedNg)+BigInt(properties.totalMassNg)>BigInt(c.productCapacityNg))
    throw new RangeError('Solution product capacity exceeded');
  const remainingKg=plan.remainingCrystalNg===0?0:crystal.massKg-transportSplitKg(crystal.massKg,plan.dissolvedNg);
  if(transportKgToNg(remainingKg)!==plan.remainingCrystalNg)
    throw new RangeError('Noncanonical crystal remainder');
  // Only isothermal 25 C crystal/solvent/solution is supported; the heat
  // source is separate actual warmer water. No heat account or formation H.
  if(plan.energy.reactantSensibleJ!==0||properties.sensibleEnthalpyJ!==0||plan.energy.solutionSensibleJ!==0)
    throw new RangeError('Unsupported local sensible boundary');
  const requiredJ=plan.energy.netHeatIntoSystemJ;
  const independentJ=(transportNgToKg(solution.dissolvedSucroseNg)/.342297)*6140;
  near(requiredJ,independentJ,'Local calorimetric enthalpy');
  if(!(requiredJ>0)) throw new RangeError('Positive local heat demand required');
  const capacity=heat.massKg*getMaterial('water').specificHeatJPerKgK;
  if(!Number.isFinite(capacity)||capacity<=0||requiredJ>capacity*(heat.temperatureC-25))
    throw new RangeError('Insufficient finite heat source capacity');
  const finalHeatTemperatureC=heat.temperatureC-requiredJ/capacity;
  if(finalHeatTemperatureC<25||finalHeatTemperatureC>=heat.temperatureC)
    throw new RangeError('Unrepresentable heat source endpoint');
  near(capacity*(heat.temperatureC-finalHeatTemperatureC),requiredJ,'Local source heat');
  return Object.freeze({plan,solution,properties,remainingKg,finalHeatTemperatureC,requiredJ});
}
export type LocalDissolutionStage = ReturnType<typeof stageLocalDissolution>;
/** Validate actual staged records, not just reported plan totals. Exact component
 * ng conservation implies C/H/O conservation (no chemical composition change). */
export function verifyLocalEndpoints(stage:LocalDissolutionStage,crystal:PersistentSample,
  solvent:PersistentSample,heat:PersistentSample,remaining:PersistentSample|null,
  cooled:PersistentSample,solution:PersistentSolutionSample) {
  const rem=remaining?transportKgToNg(remaining.massKg):0;
  if(remaining&&(remaining.sampleId!==crystal.sampleId||remaining.ownerId!==crystal.ownerId||
    remaining.materialId!==crystal.materialId||remaining.phase!==crystal.phase||remaining.temperatureC!==crystal.temperatureC))
    throw new RangeError('Crystal remainder identity changed');
  if(cooled.sampleId!==heat.sampleId||cooled.ownerId!==heat.ownerId||cooled.massKg!==heat.massKg||
    cooled.materialId!==heat.materialId||cooled.phase!==heat.phase||cooled.temperatureC!==stage.finalHeatTemperatureC||
    cooled.temperatureC<25||cooled.temperatureC>=heat.temperatureC)
    throw new RangeError('Heat source identity/endpoint changed');
  const props=describePhysicalSolution(solution);
  if(solution!==stage.solution) throw new RangeError('Solution staging identity changed');
  const crystalBefore=transportKgToNg(crystal.massKg),solventBefore=transportKgToNg(solvent.massKg);
  if(BigInt(crystalBefore)!==BigInt(rem)+BigInt(solution.dissolvedSucroseNg)||
     solventBefore!==solution.solventWaterNg||
     BigInt(crystalBefore)+BigInt(solventBefore)!==BigInt(rem)+BigInt(props.totalMassNg))
    throw new RangeError('Actual component mass does not close');
  const actualHeatLossJ=heat.massKg*getMaterial('water').specificHeatJPerKgK*(heat.temperatureC-cooled.temperatureC);
  const actualDemandJ=transportNgToKg(solution.dissolvedSucroseNg)/.342297*6140;
  near(actualDemandJ,stage.requiredJ,'Staged local demand');
  near(actualHeatLossJ,actualDemandJ,'Actual local heat settlement');
  return Object.freeze({actualHeatLossJ,actualDemandJ,localEnergyResidualJ:actualHeatLossJ-actualDemandJ,
    componentResidualNg:Object.freeze({sucrose:0,water:0})});
}
