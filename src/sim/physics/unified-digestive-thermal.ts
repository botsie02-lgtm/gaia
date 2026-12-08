/** Sprint 014 prospective thermal cross-check. No live inventory or stage authority. */
import { restoreCompositeProposal, proposeDigestiveDissolution } from '../chemistry/biological-composite-proposal.js';
import type { CompositeSnapshotProposal, FormationRequest } from '../chemistry/biological-composite-proposal.js';
import { transportKgToNg, transportNgToKg, validateTransportNg, isLegacyGridMassNg, MAX_TRANSPORT_MASS_NG } from '../biology/metabolism/transport-mass.js';
import { CANDIDATE_REFERENCE_ID, referenceStamp, planVersionedCandidateBinary } from './reference-contract.js';
import { getMaterial } from '../materials/index.js';

export const UNIFIED_DIGESTIVE_THERMAL_MODEL=Object.freeze({
  id:'prospective-digestive-thermal-v1',referenceId:CANDIDATE_REFERENCE_ID,
  temperatureC:25,temperatureMilliC:25000,pressurePa:100000,
  donorTemperatureRepresentation:'binary64-Celsius-without-quantization',
  maxDonorTemperatureC:30,maxSelectedSystemMassNg:MAX_TRANSPORT_MASS_NG,
  productionCompatible:false as const,
});
export interface DeclaredThermalContact {
  readonly kind:'hypothetical-direct-contact';
  readonly donorSampleId:number;
  readonly solventSampleId:number;
  readonly donorOwnerId:string;
  readonly productOwnerId:string;
}
export interface UnifiedThermalEvidence {
  readonly schemaVersion:1;
  readonly referenceId:typeof CANDIDATE_REFERENCE_ID;
  readonly scopeKey:string;
  readonly requestKey:string;
  readonly contact:DeclaredThermalContact;
}
function fields(o:object,keys:readonly string[]):void {
  if(!o||typeof o!=='object'||Array.isArray(o)||
    keys.some(k=>!Object.hasOwn(o,k))||Object.keys(o).some(k=>!keys.includes(k)))
    throw new TypeError('Unsupported unified thermal fields');
}
// Deterministic structural equality for validated plain data; not a digest,
// signature, authority token or another inventory. Property order irrelevant.
function key(x:unknown):string {
  return JSON.stringify(x,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
}
function pure(s:CompositeSnapshotProposal,id:number,owner:string) {
  const h=s.samples.find(v=>v.sampleId===id);
  if(!h||'kind' in h||h.ownerId!==owner)throw new RangeError('Wrong thermal participant or owner');
  return h;
}
function participants(s:CompositeSnapshotProposal,q:FormationRequest,c:DeclaredThermalContact) {
  fields(q,['lifecycleId','expectedRevision','crystalId','solventId','heatId','dissolvedNg']);
  fields(c,['kind','donorSampleId','solventSampleId','donorOwnerId','productOwnerId']);
  if(q.lifecycleId!==s.lifecycleId||q.expectedRevision!==s.revision)
    throw new RangeError('Stale or foreign thermal boundary');
  if(![q.crystalId,q.solventId,q.heatId].every(v=>Number.isSafeInteger(v)&&v>0)||
    new Set([q.crystalId,q.solventId,q.heatId]).size!==3)
    throw new RangeError('Aliased or invalid thermal participants');
  if(c.kind!=='hypothetical-direct-contact'||c.donorSampleId!==q.heatId||
    c.solventSampleId!==q.solventId||c.donorOwnerId!==s.policy.heatOwnerId||
    c.productOwnerId!=='metabolism-digestive-solution:'+s.policy.individualId)
    throw new RangeError('Missing or incompatible declared fixture contact');
  const crystal=pure(s,q.crystalId,'digestive-food:'+s.policy.individualId);
  const solvent=pure(s,q.solventId,'metabolism-digestive-solvent:'+s.policy.individualId);
  const donor=pure(s,q.heatId,s.policy.heatOwnerId);
  const crystalNg=transportKgToNg(crystal.massKg),waterNg=transportKgToNg(solvent.massKg),
    donorNg=transportKgToNg(donor.massKg),selected=validateTransportNg(q.dissolvedNg,1);
  if(selected>crystalNg||!isLegacyGridMassNg(selected))
    throw new RangeError('Unsupported selected crystal aliquot');
  const total=BigInt(crystalNg)+BigInt(waterNg)+BigInt(donorNg);
  if(total>BigInt(MAX_TRANSPORT_MASS_NG))throw new RangeError('Thermal participant mass exceeds common bound');
  return {crystal,solvent,donor,crystalNg,waterNg,donorNg,selected,total};
}
/** Evidence binds complete detached scoped fixture and request. The explicit
 * contact declaration is not proof of physical contact, route or permission. */
export function captureUnifiedThermalEvidence(input:CompositeSnapshotProposal,q:FormationRequest,c:DeclaredThermalContact):UnifiedThermalEvidence {
  const s=restoreCompositeProposal(input);
  participants(s,q,c);
  return Object.freeze({schemaVersion:1,referenceId:CANDIDATE_REFERENCE_ID,scopeKey:key(s),
    requestKey:key(q),contact:Object.freeze({...c})});
}
function agrees(a:number,b:number):boolean {
  return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=64*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
}
/** Revalidate a fresh scoped boundary, independently compute finite donor
 * endpoint, and compare with Chemistry's actual hypothetical adjacent records.
 * The only allowed contact is a declared external fixture. No live execution. */
export function validateUnifiedDigestiveThermal(input:CompositeSnapshotProposal,q:FormationRequest,e:UnifiedThermalEvidence) {
  fields(e,['schemaVersion','referenceId','scopeKey','requestKey','contact']);
  const s=restoreCompositeProposal(input);
  if(e.schemaVersion!==1||e.referenceId!==CANDIDATE_REFERENCE_ID||
    e.scopeKey!==key(s)||e.requestKey!==key(q))
    throw new RangeError('Stale or incompatible thermal evidence');
  const p=participants(s,q,e.contact);
  const waterCp=getMaterial('water').specificHeatJPerKgK;
  if(waterCp!==4182||getMaterial('sucrose').specificHeatJPerKgK!==1240)
    throw new RangeError('Inherited thermal catalog changed');
  const {reference,budget}=planVersionedCandidateBinary(referenceStamp(CANDIDATE_REFERENCE_ID),{
    kind:'pure-crystal-plus-pure-water',crystalNg:p.selected,solventWaterNg:p.waterNg,
    crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,
    finalTemperatureMilliC:25000,pressurePa:100000});
  if(budget.initialSensibleJ!==0||budget.finalSensibleJ!==0)
    throw new RangeError('Unsupported sensible endpoint');
  const demand=budget.requiredHeatIntoSystemJ,capacity=transportNgToKg(p.donorNg)*waterCp;
  const t0=p.donor.temperatureC,availableBeforeJ=capacity*(t0-25);
  if(!(demand>0)||!(capacity>0)||!Number.isFinite(availableBeforeJ)||availableBeforeJ<demand)
    throw new RangeError('Insufficient finite donor heat');
  const predicted=t0-demand/capacity;
  const predictedLoss=capacity*(t0-predicted);
  if(!Number.isFinite(predicted)||predicted<25||predicted>=t0||!agrees(predictedLoss,demand))
    throw new RangeError('Unresolved representable thermal movement');
  const proposal=proposeDigestiveDissolution(s,q);
  const cooled=pure(proposal.after,q.heatId,p.donor.ownerId);
  const actualLoss=capacity*(t0-cooled.temperatureC);
  const availableAfterJ=capacity*(cooled.temperatureC-25);
  const product=proposal.after.samples.find(h=>h.sampleId===s.nextSampleId);
  if(!product||!('kind' in product)||product.referenceId!==reference.referenceId||
    product.temperatureMilliC!==25000||product.pressurePa!==100000||
    product.ownerId!==e.contact.productOwnerId||product.solventWaterNg!==p.waterNg||
    product.dissolvedSucroseNg!==p.selected||
    cooled.temperatureC!==predicted||key({...cooled,temperatureC:t0})!==key(p.donor)||
    !agrees(proposal.heat.requiredJ,demand)||!agrees(proposal.heat.prospectiveLossJ,actualLoss)||
    !agrees(actualLoss,demand)||proposal.executable!==false||proposal.committedRevision!==null)
    throw new RangeError('Chemistry thermal endpoint mismatch');
  const rem=proposal.after.samples.find(h=>h.sampleId===q.crystalId);
  const remainingNg=p.crystalNg-p.selected;
  if((remainingNg===0?rem!==undefined:
    (!rem||'kind' in rem||transportKgToNg(rem.massKg)!==remainingNg))||
    proposal.after.samples.some(h=>h.sampleId===q.solventId)||
    BigInt(remainingNg)+BigInt(product.solventWaterNg)+BigInt(product.dissolvedSucroseNg)+
      BigInt(transportKgToNg(cooled.massKg))!==p.total)
    throw new RangeError('Thermal participant mass mismatch');
  return Object.freeze({modelId:UNIFIED_DIGESTIVE_THERMAL_MODEL.id,reference,proposal,
    thermal:Object.freeze({donorMassNg:p.donorNg,donorCapacityJPerK:capacity,
      donorBeforeC:t0,donorAfterC:cooled.temperatureC,availableBeforeJ,availableAfterJ,
      requiredJ:demand,lossJ:actualLoss,residualJ:actualLoss-demand,
      referenceDissolutionJ:budget.diluteReferenceJ,finiteExcessJ:budget.excessEnthalpyJ,
      selectedSystemMassNg:Number(p.total)}),
    contactDeclared:true as const,physicalContactVerified:false as const,
    authorizedHeatJ:null,thermalConductanceWPerK:null,nonReferenceDissolutionHeatJ:null,
    finiteHydrolysisHeatJ:null,usableMetabolicEnergyJ:0,executable:false as const});
}
