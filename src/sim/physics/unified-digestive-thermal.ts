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


// Schema-v2 observation contract, structurally compatible with Chemistry PR #92.
// Deliberately no import of an unmerged branch and no second scope authority.
// The older API above is retained solely for Sprint 013 fixture compatibility.
import type { PersistentSample } from '../inventory/index.js';
import type { AqueousComposition } from '../chemistry/compositional-reactions.js';
import { compositionRecord } from '../chemistry/compositional-reactions.js';
import { compartmentOwnerId } from '../biology/metabolism/compartments.js';
import { transportSplitKg } from '../biology/metabolism/transport-mass.js';
import type { ReferenceStamp } from './reference-contract.js';

export interface LumenCompositeView {
  readonly schemaVersion:1;
  readonly kind:'prospective-unified-digestive-composite';
  readonly sampleId:number;
  readonly ownerId:string;
  readonly propertyModel:'binary-sucrose-water-v1';
  readonly composition:AqueousComposition;
  readonly lineage:Readonly<{crystalId:number;solventId:number;donorId:number;formedAtRevision:number}>;
}
export interface LumenScopeView {
  readonly schemaVersion:2;
  readonly kind:'prospective-unified-digestive-scope';
  readonly lifecycleId:string;
  readonly revision:number;
  readonly nextSampleId:number;
  readonly policy:Readonly<{individualId:number;donorOwnerId:string}>;
  readonly samples:readonly (PersistentSample|LumenCompositeView)[];
}
export interface LumenFormationRequestView {
  readonly kind:'propose-digestive-binary-formation';
  readonly lifecycleId:string;
  readonly expectedRevision:number;
  readonly expectedNextSampleId:number;
  readonly individualId:number;
  readonly reference:ReferenceStamp;
  readonly propertyModel:'binary-sucrose-water-v1';
  readonly crystalId:number;
  readonly solventId:number;
  readonly donorId:number;
  readonly selectedCrystalNg:number;
}
export interface LumenFormationView {
  readonly before:LumenScopeView;
  readonly after:LumenScopeView;
  readonly executable:false;
  readonly witness:Readonly<{
    request:LumenFormationRequestView;
    before:readonly (PersistentSample|LumenCompositeView)[];
    after:readonly (PersistentSample|LumenCompositeView)[];
    createdIds:readonly number[];
    retiredIds:readonly number[];
    proposedRevision:number;
    proposedNextSampleId:number;
    policy:LumenScopeView['policy'];
    heat:Readonly<{modelId:'prospective-digestive-thermal-v1';requiredJ:number;projectedLossJ:number;residualJ:number;
      donorSampleId:number;donorMassNg:number;donorCapacityJPerK:number;donorBeforeC:number;donorAfterC:number;
      availableBeforeJ:number;availableAfterJ:number;referenceDissolutionJ:number;finiteExcessJ:number;selectedSystemMassNg:number}>;
    executable:false;committedRevision:null;authorizedHeatJ:null;metabolicEnergyCreditedJ:0;
  }>;
}
export interface LumenThermalEvidence {
  readonly schemaVersion:2;
  readonly referenceId:typeof CANDIDATE_REFERENCE_ID;
  readonly scopeKey:string;
  readonly requestKey:string;
  readonly contact:DeclaredThermalContact;
}
function ordered(s:LumenScopeView) {
  if(s.schemaVersion!==2||s.kind!=='prospective-unified-digestive-scope'||
    !Array.isArray(s.samples)||typeof s.lifecycleId!=='string'||!s.lifecycleId||
    !Number.isSafeInteger(s.revision)||s.revision<0||
    !Number.isSafeInteger(s.nextSampleId)||s.nextSampleId<1||
    !Number.isSafeInteger(s.policy.individualId)||s.policy.individualId<1||
    !/^prospective-heat:[a-zA-Z0-9_-]+$/.test(s.policy.donorOwnerId))
    throw new RangeError('Invalid lumen thermal scope');
  const samples=[...s.samples].sort((a,b)=>a.sampleId-b.sampleId);
  if(new Set(samples.map(h=>h.sampleId)).size!==samples.length||
    samples.some(h=>!Number.isSafeInteger(h.sampleId)||h.sampleId<1||h.sampleId>=s.nextSampleId))
    throw new RangeError('Invalid lumen allocation or duplicate ID');
  return {...s,samples};
}
function lumenPure(s:LumenScopeView,id:number,ownerId:string):PersistentSample {
  const h=s.samples.find(v=>v.sampleId===id);
  if(!h||'kind' in h||h.ownerId!==ownerId)throw new RangeError('Wrong lumen thermal participant');
  fields(h,['sampleId','ownerId','materialId','massKg','temperatureC','phase']);
  return h;
}
function lumenParticipants(s:LumenScopeView,q:LumenFormationRequestView,c:DeclaredThermalContact) {
  fields(q,['kind','lifecycleId','expectedRevision','expectedNextSampleId','individualId','reference',
    'propertyModel','crystalId','solventId','donorId','selectedCrystalNg']);
  fields(c,['kind','donorSampleId','solventSampleId','donorOwnerId','productOwnerId']);
  if(q.kind!=='propose-digestive-binary-formation'||q.propertyModel!=='binary-sucrose-water-v1'||
    key(q.reference)!==key(referenceStamp(CANDIDATE_REFERENCE_ID))||
    q.lifecycleId!==s.lifecycleId||q.expectedRevision!==s.revision||
    q.expectedNextSampleId!==s.nextSampleId||q.individualId!==s.policy.individualId)
    throw new RangeError('Stale or incompatible lumen request');
  const ids=[q.crystalId,q.solventId,q.donorId];
  if(new Set(ids).size!==3||ids.some(n=>!Number.isSafeInteger(n)||n<1))
    throw new RangeError('Aliased lumen thermal participants');
  const productOwner=compartmentOwnerId(q.individualId,'digestive-lumen');
  if(c.kind!=='hypothetical-direct-contact'||c.donorSampleId!==q.donorId||
    c.solventSampleId!==q.solventId||c.donorOwnerId!==s.policy.donorOwnerId||
    c.productOwnerId!==productOwner)throw new RangeError('Missing or incompatible lumen contact');
  const crystal=lumenPure(s,q.crystalId,compartmentOwnerId(q.individualId,'digestive-food'));
  const solvent=lumenPure(s,q.solventId,compartmentOwnerId(q.individualId,'digestive-solvent'));
  const donor=lumenPure(s,q.donorId,s.policy.donorOwnerId);
  if(crystal.materialId!=='sucrose'||crystal.phase!=='solid'||crystal.temperatureC!==25||
    solvent.materialId!=='water'||solvent.phase!=='liquid'||solvent.temperatureC!==25||
    donor.materialId!=='water'||donor.phase!=='liquid')throw new RangeError('Unsupported lumen feed state');
  const crystalNg=transportKgToNg(crystal.massKg),waterNg=transportKgToNg(solvent.massKg),
    donorNg=transportKgToNg(donor.massKg),selected=validateTransportNg(q.selectedCrystalNg,1);
  if(!isLegacyGridMassNg(crystalNg)||!isLegacyGridMassNg(selected)||selected>crystalNg)
    throw new RangeError('Invalid lumen crystal partition');
  return {crystal,solvent,donor,crystalNg,waterNg,donorNg,selected,productOwner,ids};
}
/** Bind the complete Chemistry-validated scope and request, not an authorization.
 * Caller must first use Chemistry's validateUnifiedScope; this is not a substitute. */
export function captureLumenThermalEvidence(input:LumenScopeView,q:LumenFormationRequestView,c:DeclaredThermalContact):LumenThermalEvidence {
  const s=ordered(input);lumenParticipants(s,q,c);
  return Object.freeze({schemaVersion:2,referenceId:CANDIDATE_REFERENCE_ID,scopeKey:key(s),
    requestKey:key(q),contact:Object.freeze({...c})});
}
/** Validate actual hypothetical adjacent schema-v2 records from Chemistry.
 * No staging callback, no mutation, no execution, no receipt application. */
export function validateLumenThermalSettlement(input:LumenScopeView,q:LumenFormationRequestView,
  e:LumenThermalEvidence,proposal:LumenFormationView) {
  fields(e,['schemaVersion','referenceId','scopeKey','requestKey','contact']);
  const s=ordered(input);
  if(e.schemaVersion!==2||e.referenceId!==CANDIDATE_REFERENCE_ID||
    e.scopeKey!==key(s)||e.requestKey!==key(q)||key(ordered(proposal.before))!==key(s))
    throw new RangeError('Stale or incompatible lumen thermal evidence');
  const p=lumenParticipants(s,q,e.contact);
  // PR #92 owns the sole shared prospective kernel planBinary64DigestiveSettlement.
  // This is a read-only independent reconstruction of its witness, not a planner.
  const total=BigInt(p.crystalNg)+BigInt(p.waterNg)+BigInt(p.donorNg);
  if(total>BigInt(MAX_TRANSPORT_MASS_NG)||p.waterNg<=0||p.donorNg<=0||
    !Number.isFinite(p.donor.temperatureC)||p.donor.temperatureC<25||p.donor.temperatureC>30||
    getMaterial('water').specificHeatJPerKgK!==4182||getMaterial('sucrose').specificHeatJPerKgK!==1240)
    throw new RangeError('Unsupported lumen thermal boundary');
  const {budget}=planVersionedCandidateBinary(q.reference,{kind:'pure-crystal-plus-pure-water',
    crystalNg:p.selected,solventWaterNg:p.waterNg,crystalTemperatureMilliC:25000,
    waterTemperatureMilliC:25000,finalTemperatureMilliC:25000,pressurePa:100000});
  if(budget.initialSensibleJ!==0||budget.finalSensibleJ!==0)
    throw new RangeError('Unsupported lumen sensible endpoint');
  // Literal independent candidate reconstruction, no duplicated spendable energy.
  const n=p.selected/342297000000,m=n/(p.waterNg/1e12);
  const referenceJ=n*5850,excessJ=n*(563.2*m-29.50*m*m),demand=referenceJ+excessJ;
  if(!agrees(demand,budget.requiredHeatIntoSystemJ)||
    !agrees(referenceJ,budget.diluteReferenceJ)||!agrees(excessJ,budget.excessEnthalpyJ))
    throw new RangeError('Independent lumen budget mismatch');
  const a=ordered(proposal.after),w=proposal.witness;
  if(a.lifecycleId!==s.lifecycleId||a.revision!==s.revision+1||a.nextSampleId!==s.nextSampleId+1||
    key(a.policy)!==key(s.policy)||proposal.executable!==false||w.executable!==false||
    w.committedRevision!==null||w.authorizedHeatJ!==null||w.metabolicEnergyCreditedJ!==0||
    key(w.request)!==key(q)||key(w.policy)!==key(s.policy)||
    w.proposedRevision!==a.revision||w.proposedNextSampleId!==a.nextSampleId)
    throw new RangeError('Invalid lumen prospective boundary');
  const cooled=lumenPure(a,q.donorId,p.donor.ownerId);
  const product=a.samples.find(h=>h.sampleId===s.nextSampleId);
  const remainingNg=p.crystalNg-p.selected;
  const remainingKg=remainingNg===0?0:p.crystal.massKg-transportSplitKg(p.crystal.massKg,p.selected);
  const expectedComposition=compositionRecord({version:1,kind:'aqueous-carbohydrate-composition-proposal',
    phase:'liquid-solution',reference:q.reference,temperatureMilliC:25000,pressurePa:100000,
    componentsNg:{'water-liquid':p.waterNg,'sucrose-aqueous':p.selected,'glucose-aqueous':0,'fructose-aqueous':0}});
  if(!product||!('kind' in product)||key(product)!==key({schemaVersion:1,kind:'prospective-unified-digestive-composite',
    sampleId:s.nextSampleId,ownerId:p.productOwner,propertyModel:q.propertyModel,composition:expectedComposition,
    lineage:{crystalId:q.crystalId,solventId:q.solventId,donorId:q.donorId,formedAtRevision:a.revision}}))
    throw new RangeError('Lumen product composition, owner or lineage mismatch');
  const expectedRecords=s.samples.filter(h=>!p.ids.includes(h.sampleId));
  if(remainingNg>0)expectedRecords.push({...p.crystal,massKg:remainingKg});
  const cap=p.donor.massKg*4182,t0=p.donor.temperatureC,availableBeforeJ=cap*(t0-25);
  const predicted=t0-budget.requiredHeatIntoSystemJ/cap;
  if(!(demand>0)||!(cap>0)||availableBeforeJ<budget.requiredHeatIntoSystemJ||
    !Number.isFinite(predicted)||predicted<25||predicted>=t0)
    throw new RangeError('Insufficient or unresolved lumen heat');
  expectedRecords.push({...p.donor,temperatureC:predicted},product);
  expectedRecords.sort((x,y)=>x.sampleId-y.sampleId);
  if(key(a.samples)!==key(expectedRecords)||transportKgToNg(remainingKg)!==remainingNg)
    throw new RangeError('Lumen adjacent records mismatch');
  const loss=cap*(t0-cooled.temperatureC),availableAfterJ=cap*(cooled.temperatureC-25);
  fields(w.heat,['modelId','requiredJ','projectedLossJ','residualJ','donorSampleId','donorMassNg',
    'donorCapacityJPerK','donorBeforeC','donorAfterC','availableBeforeJ','availableAfterJ',
    'referenceDissolutionJ','finiteExcessJ','selectedSystemMassNg']);
  if(w.heat.modelId!==UNIFIED_DIGESTIVE_THERMAL_MODEL.id||w.heat.donorSampleId!==q.donorId||
    w.heat.donorMassNg!==p.donorNg||w.heat.selectedSystemMassNg!==Number(total)||
    w.heat.donorCapacityJPerK!==cap||w.heat.donorBeforeC!==t0||w.heat.donorAfterC!==cooled.temperatureC||
    w.heat.availableBeforeJ!==availableBeforeJ||w.heat.availableAfterJ!==availableAfterJ||
    !agrees(w.heat.referenceDissolutionJ,referenceJ)||!agrees(w.heat.finiteExcessJ,excessJ)||
    !agrees(loss,demand)||!agrees(loss,budget.requiredHeatIntoSystemJ)||
    !agrees(w.heat.requiredJ,demand)||!agrees(w.heat.projectedLossJ,loss)||
    w.heat.residualJ!==w.heat.projectedLossJ-w.heat.requiredJ||
    key(w.createdIds)!==key([s.nextSampleId])||
    key(w.retiredIds)!==key(remainingNg>0?[q.solventId]:[q.crystalId,q.solventId])||
    key(w.before)!==key(s.samples.filter(h=>p.ids.includes(h.sampleId)))||
    key(w.after)!==key(a.samples.filter(h=>p.ids.includes(h.sampleId)||h.sampleId===s.nextSampleId)))
    throw new RangeError('Lumen independent thermal witness mismatch');
  return Object.freeze({modelId:UNIFIED_DIGESTIVE_THERMAL_MODEL.id,
    donorBeforeC:p.donor.temperatureC,donorAfterC:cooled.temperatureC,requiredJ:demand,lossJ:loss,
    residualJ:loss-demand,referenceDissolutionJ:referenceJ,finiteExcessJ:excessJ,
    availableAfterJ,contactDeclared:true as const,
    physicalContactVerified:false as const,authorizedHeatJ:null,thermalConductanceWPerK:null,
    nonReferenceDissolutionHeatJ:null,finiteHydrolysisHeatJ:null,usableMetabolicEnergyJ:0,
    executable:false as const});
}
