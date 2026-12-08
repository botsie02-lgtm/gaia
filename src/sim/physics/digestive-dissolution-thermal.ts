/** Isolated digestive thermal research. No inventory or World authority.
 * See docs/DIGESTIVE_DISSOLUTION_THERMAL_FOUNDATIONS.md. */
import { planVersionedCandidateBinary } from './reference-contract.js';
import type { ReferenceStamp } from './reference-contract.js';
import { describeSucroseSolution } from './solution.js';
import { getMaterial } from '../materials/index.js';

export const DILUTION_EVIDENCE=Object.freeze({
  id:'iupac-2001-sucrose-dilution-v1',
  source:'Wadso & Goldberg (2001), PAC 73:1625–1639, eqs 9–11',
  url:'https://old.iupac.org/publications/pac/2001/pdf/7310x1625.pdf',
  minTemperatureMilliK:293000,maxTemperatureMilliK:313000,
  initialMolalityMicroRange:Object.freeze([100000,2000000]),
  finalMolalityMicroRange:Object.freeze([10000,200000]),
  approximateReportedRelativeAccuracy:0.01,
  candidateReferenceReplacement:false as const,
});
function fields(o:object,required:readonly string[]):void {
  if(!o||typeof o!=='object'||Array.isArray(o)||
    required.some(k=>!Object.hasOwn(o,k))||Object.keys(o).some(k=>!required.includes(k)))
    throw new TypeError('Missing or unsupported thermal fields');
}
function int(x:number,min:number,max:number):number {
  if(!Number.isSafeInteger(x)||x<min||x>max)throw new RangeError('Thermal input outside supported domain');
  return x;
}
export interface DilutionEvidenceRequest {
  readonly temperatureMilliK:number;
  readonly initialMolalityMicro:number;
  readonly finalMolalityMicro:number;
}
/** Pure-water dilution evidence only, per mole of sucrose, not a crystalline
 * dissolution budget. Integer millionths of mol/kg water; no extrapolation. */
export function inspectBinaryDilution(r:DilutionEvidenceRequest) {
  fields(r,['temperatureMilliK','initialMolalityMicro','finalMolalityMicro']);
  const t=int(r.temperatureMilliK,293000,313000)/1000;
  const a=int(r.initialMolalityMicro,100000,2000000)/1e6;
  const b=int(r.finalMolalityMicro,10000,200000)/1e6;
  if(b>=a)throw new RangeError('Only positive solvent addition supported');
  const A=-834.95+4.719*t,B=-389.12+2.7362*t-.004469*t*t;
  // Factored difference avoids cancellation of almost equal squares.
  const dilutionJPerMol=(b-a)*(A-B*(b+a));
  if(!Number.isFinite(dilutionJPerMol)||dilutionJPerMol>=0)
    throw new RangeError('Unresolved dilution evidence');
  return Object.freeze({modelId:DILUTION_EVIDENCE.id,temperatureMilliK:r.temperatureMilliK,
    initialMolalityMicro:r.initialMolalityMicro,finalMolalityMicro:r.finalMolalityMicro,
    dilutionJPerMol,crystalDissolutionJPerMol:null,
    candidateReferenceReplacement:false as const,executable:false as const});
}
const MAX_NG=2**50;
type Feed=Readonly<{sampleId:number;materialId:'sucrose'|'water';phase:'solid'|'liquid';
  massNg:number;temperatureMilliC:number}>;
export interface DigestiveThermalRequest {
  readonly reference:ReferenceStamp;
  readonly crystal:Feed;
  readonly solvent:Feed;
  readonly donor:Feed;
  readonly selectedCrystalNg:number;
  readonly finalTemperatureMilliC:25000;
  readonly pressurePa:100000;
}
function feed(f:Feed,material:'sucrose'|'water',phase:'solid'|'liquid',lo:number,hi:number):void {
  fields(f,['sampleId','materialId','phase','massNg','temperatureMilliC']);
  int(f.sampleId,1,Number.MAX_SAFE_INTEGER);int(f.massNg,1,MAX_NG);
  int(f.temperatureMilliC,lo,hi);
  if(f.materialId!==material||f.phase!==phase)throw new RangeError('Unsupported thermal material or phase');
}
function pinCp():number {
  const cp=getMaterial('water').specificHeatJPerKgK;
  if(cp!==4182||getMaterial('sucrose').specificHeatJPerKgK!==1240)
    throw new RangeError('Inherited thermal catalog changed');
  return cp;
}
/** Conditional endpoint projection from declared distinct sample descriptors.
 * No ownership, coupling, registration, reserve, revision or rate validation.
 * A successful plan is never authorization or a committed heat movement. */
export type ContinuousDigestiveThermalRequest=Omit<DigestiveThermalRequest,'donor'> & {
  readonly donor:Readonly<Omit<Feed,'temperatureMilliC'> & {temperatureC:number}>;
};
/** Shared prospective settlement: preserve the exact binary64 donor Celsius.
 * Old integer-milliC API remains a strict adapter. No physical authority. */
export function planContinuousDigestiveThermalEndpoint(r:ContinuousDigestiveThermalRequest) {
  fields(r,['reference','crystal','solvent','donor','selectedCrystalNg','finalTemperatureMilliC','pressurePa']);
  if(r.finalTemperatureMilliC!==25000||r.pressurePa!==100000)
    throw new RangeError('Unsupported physical endpoint');
  feed(r.crystal,'sucrose','solid',25000,25000);
  feed(r.solvent,'water','liquid',25000,25000);
  fields(r.donor,['sampleId','materialId','phase','massNg','temperatureC']);
  int(r.donor.sampleId,1,Number.MAX_SAFE_INTEGER);int(r.donor.massNg,1,MAX_NG);
  if(r.donor.materialId!=='water'||r.donor.phase!=='liquid'||
    !Number.isFinite(r.donor.temperatureC)||r.donor.temperatureC<25||r.donor.temperatureC>30)
    throw new RangeError('Unsupported continuous donor state');
  if(new Set([r.crystal.sampleId,r.solvent.sampleId,r.donor.sampleId]).size!==3)
    throw new RangeError('Thermal feed identities must be disjoint');
  const s=int(r.selectedCrystalNg,1,r.crystal.massNg);
  const before=BigInt(r.crystal.massNg)+BigInt(r.solvent.massNg)+BigInt(r.donor.massNg);
  if(before>BigInt(MAX_NG))throw new RangeError('Thermal system outside mass bound');
  const cp=pinCp();
  const {reference,budget}=planVersionedCandidateBinary(r.reference,{
    kind:'pure-crystal-plus-pure-water',crystalNg:s,solventWaterNg:r.solvent.massNg,
    crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,
    finalTemperatureMilliC:25000,pressurePa:100000});
  const properties=describeSucroseSolution({solventWaterNg:r.solvent.massNg,
    dissolvedSucroseNg:s,temperatureMilliC:25000,pressurePa:100000});
  const demand=budget.requiredHeatIntoSystemJ;
  const donorCapacityJPerK=r.donor.massNg/1e12*cp,t0=r.donor.temperatureC;
  const donorAvailableJ=donorCapacityJPerK*(t0-25);
  if(!(demand>0)||!(donorAvailableJ>=demand))
    throw new RangeError('Insufficient finite donor heat');
  const t1=t0-demand/donorCapacityJPerK;
  const projectedDonorLossJ=donorCapacityJPerK*(t0-t1);
  const residualJ=projectedDonorLossJ-demand;
  if(!Number.isFinite(t1)||!(t1<t0)||t1<25||!(projectedDonorLossJ>0)||
    Math.abs(residualJ)>64*Number.EPSILON*Math.max(demand,projectedDonorLossJ))
    throw new RangeError('Unresolved representable thermal movement');
  const remainingCrystalNg=r.crystal.massNg-s;
  if(BigInt(remainingCrystalNg)+BigInt(properties.totalMassNg)+BigInt(r.donor.massNg)!==before)
    throw new RangeError('Projected mass does not close');
  return Object.freeze({reference,budget,properties,beforeMassNg:Number(before),
    afterMassNg:Number(before),remainingCrystalNg,
    crystalSampleId:r.crystal.sampleId,solventSampleId:r.solvent.sampleId,
    donorSampleId:r.donor.sampleId,donorMassNg:r.donor.massNg,
    donorBeforeC:t0,projectedDonorAfterC:t1,donorCapacityJPerK,donorAvailableJ,
    projectedDonorLossJ,residualJ,
    nonReferenceDissolutionHeatJ:null,finiteHydrolysisHeatJ:null,authorizedHeatJ:null,
    thermalConductanceWPerK:null,usableMetabolicEnergyJ:0,
    physicalContactVerified:false as const,executable:false as const});
}

/** Historical milliC input remains strictly validated, no rounding adapter. */
export function planDigestiveThermalEndpoint(r:DigestiveThermalRequest) {
  fields(r,['reference','crystal','solvent','donor','selectedCrystalNg','finalTemperatureMilliC','pressurePa']);
  feed(r.donor,'water','liquid',25000,30000);
  const {temperatureMilliC,...donor}=r.donor;
  return planContinuousDigestiveThermalEndpoint({...r,donor:{...donor,temperatureC:temperatureMilliC/1000}});
}
