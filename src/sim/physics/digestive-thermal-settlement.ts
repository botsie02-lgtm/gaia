/** Proposed shared Chemistry/Physics binary64 endpoint interface (Sprint 014).
 * Pure fixture calculation only; no owner registration, contact or publication.
 * Existing integer-milliC and legacy prospective contracts remain unchanged. */
import type { PersistentSample } from '../inventory/index.js';
import { getMaterial, validateSample } from '../materials/index.js';
import { transportKgToNg, validateTransportNg, isLegacyGridMassNg, MAX_TRANSPORT_MASS_NG } from '../biology/metabolism/transport-mass.js';
import { planVersionedCandidateBinary, CANDIDATE_REFERENCE_ID } from './reference-contract.js';
import type { ReferenceStamp } from './reference-contract.js';
import { describeSucroseSolution } from './solution.js';

export const BINARY64_DIGESTIVE_SETTLEMENT_MODEL=Object.freeze({
  id:'prospective-digestive-thermal-v1' as const,referenceId:CANDIDATE_REFERENCE_ID,
  temperatureC:25,temperatureMilliC:25000,pressurePa:100000,
  donorTemperatureRepresentation:'binary64-Celsius-without-quantization' as const,
  maxSelectedSystemMassNg:MAX_TRANSPORT_MASS_NG,productionCompatible:false as const});
export interface Binary64DigestiveSettlementRequest {
  readonly reference:ReferenceStamp;
  readonly crystal:PersistentSample;
  readonly solvent:PersistentSample;
  readonly donor:PersistentSample;
  readonly selectedCrystalNg:number;
}
function fields(o:object,keys:readonly string[]):void {
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||
    keys.some(k=>!Object.hasOwn(o,k)))throw new RangeError('Unsupported binary64 settlement fields');
}
function feed(h:PersistentSample,material:'water'|'sucrose',phase:'liquid'|'solid'):number {
  fields(h,['sampleId','ownerId','materialId','phase','massKg','temperatureC']);
  validateSample(h);
  if(!Number.isSafeInteger(h.sampleId)||h.sampleId<=0||typeof h.ownerId!=='string'||!h.ownerId.trim()||
    h.materialId!==material||h.phase!==phase)throw new RangeError('Unsupported binary64 feed identity');
  return validateTransportNg(transportKgToNg(h.massKg),1);
}
/** Shared narrow finite endpoint math. Owner authorization, contact, actual
 * revision, exact legacy split, capacities and stage remain caller gates. */
export function planBinary64DigestiveSettlement(q:Binary64DigestiveSettlementRequest) {
  fields(q,['reference','crystal','solvent','donor','selectedCrystalNg']);
  const c=feed(q.crystal,'sucrose','solid'),w=feed(q.solvent,'water','liquid'),d=feed(q.donor,'water','liquid');
  if(new Set([q.crystal.sampleId,q.solvent.sampleId,q.donor.sampleId]).size!==3||
    new Set([q.crystal.ownerId,q.solvent.ownerId,q.donor.ownerId]).size!==3)
    throw new RangeError('Aliased binary64 thermal participants');
  if(q.crystal.temperatureC!==25||q.solvent.temperatureC!==25||
    q.donor.temperatureC<25||q.donor.temperatureC>30)throw new RangeError('Unsupported binary64 thermal endpoint');
  const selected=validateTransportNg(q.selectedCrystalNg,1);
  if(selected>c||!isLegacyGridMassNg(c)||!isLegacyGridMassNg(selected))
    throw new RangeError('Unsupported selected crystal aliquot');
  const total=BigInt(c)+BigInt(w)+BigInt(d);
  if(total>BigInt(MAX_TRANSPORT_MASS_NG))throw new RangeError('Thermal participant mass exceeds common bound');
  const cp=getMaterial('water').specificHeatJPerKgK;
  if(cp!==4182||getMaterial('sucrose').specificHeatJPerKgK!==1240)
    throw new RangeError('Inherited thermal catalog changed');
  const {reference,budget}=planVersionedCandidateBinary(q.reference,{kind:'pure-crystal-plus-pure-water',
    crystalNg:selected,solventWaterNg:w,crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,
    finalTemperatureMilliC:25000,pressurePa:100000});
  const properties=describeSucroseSolution({solventWaterNg:w,dissolvedSucroseNg:selected,
    temperatureMilliC:25000,pressurePa:100000});
  if(budget.executable!==false||budget.productionCompatible!==false||budget.initialSensibleJ!==0||
    budget.finalSensibleJ!==0||properties.sensibleEnthalpyJ!==0||budget.totalMassNg!==properties.totalMassNg||
    !Number.isFinite(properties.heatCapacityJPerK)||properties.heatCapacityJPerK<=0||
    !Number.isFinite(properties.densityKgPerM3)||properties.densityKgPerM3<=0)
    throw new RangeError('Unsupported binary64 product property boundary');
  const requiredJ=budget.requiredHeatIntoSystemJ,capacity=q.donor.massKg*cp,t0=q.donor.temperatureC;
  const availableBeforeJ=capacity*(t0-25);
  if(!Number.isFinite(requiredJ)||requiredJ<=0||!Number.isFinite(capacity)||capacity<=0||
    !Number.isFinite(availableBeforeJ)||availableBeforeJ<requiredJ)throw new RangeError('Insufficient finite donor heat');
  const t1=t0-requiredJ/capacity,lossJ=capacity*(t0-t1),residualJ=lossJ-requiredJ;
  if(!Number.isFinite(t1)||t1<25||t1>=t0||!Number.isFinite(lossJ)||lossJ<=0||
    Math.abs(residualJ)>64*Number.EPSILON*Math.max(lossJ,requiredJ))
    throw new RangeError('Unresolved representable thermal movement');
  if(BigInt(c-selected)+BigInt(properties.totalMassNg)+BigInt(d)!==total)
    throw new RangeError('Thermal participant mass does not close');
  return Object.freeze({modelId:BINARY64_DIGESTIVE_SETTLEMENT_MODEL.id,reference,budget,properties,
    crystalSampleId:q.crystal.sampleId,solventSampleId:q.solvent.sampleId,donorSampleId:q.donor.sampleId,
    remainingCrystalNg:c-selected,selectedSystemMassNg:Number(total),donorMassNg:d,donorCapacityJPerK:capacity,
    donorBeforeC:t0,donorAfterC:t1,availableBeforeJ,availableAfterJ:capacity*(t1-25),
    requiredJ,lossJ,residualJ,referenceDissolutionJ:budget.diluteReferenceJ,finiteExcessJ:budget.excessEnthalpyJ,
    physicalContactVerified:false as const,authorizedHeatJ:null,thermalConductanceWPerK:null,
    nonReferenceDissolutionHeatJ:null,finiteHydrolysisHeatJ:null,usableMetabolicEnergyJ:0,executable:false as const});
}
