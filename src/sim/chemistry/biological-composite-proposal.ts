/** Sprint 013: isolated prospective digestive matter contract.
 * Never import into World or treat a proposal as a reservation or commit. */
import type { PersistentSample } from '../inventory/index.js';
import { exactFields } from './physical-dissolution.js';
import { transportKgToNg, transportSplitKg, validateTransportNg, isLegacyGridMassNg } from '../biology/metabolism/transport-mass.js';
import { getMaterial } from '../materials/index.js';
import { planBinaryDissolutionReferenceBudget } from '../physics/solution-thermochemistry.js';
import { describeSucroseSolution } from '../physics/solution.js';

const REFERENCE='calorimetric-reference-candidate-v1' as const;
export interface CompositeHoldingV1 {
  readonly version:1;
  readonly kind:'prospective-digestive-binary-holding';
  readonly sampleId:number;
  readonly ownerId:string;
  readonly referenceId:typeof REFERENCE;
  readonly temperatureMilliC:25000;
  readonly pressurePa:100000;
  readonly solventWaterNg:number;
  readonly dissolvedSucroseNg:number;
  readonly lineage:Readonly<{crystalId:number;solventId:number;heatId:number;formedAtRevision:number}>;
}
export type ProspectiveHolding=PersistentSample|CompositeHoldingV1;
export interface DigestiveCompositePolicy {
  readonly individualId:number;
  readonly heatOwnerId:string;
  readonly compositeCapacityNg:number;
  readonly combinedCapacityNg:number;
  readonly minimumFreeSolventNg:number;
}
export interface CompositeSnapshotProposal {
  readonly schemaVersion:1;
  readonly kind:'prospective-digestive-inventory-scope';
  readonly lifecycleId:string;
  readonly revision:number;
  readonly nextSampleId:number;
  readonly policy:DigestiveCompositePolicy;
  readonly samples:readonly ProspectiveHolding[];
}
export interface FormationRequest {
  readonly lifecycleId:string;
  readonly expectedRevision:number;
  readonly crystalId:number;
  readonly solventId:number;
  readonly heatId:number;
  readonly dissolvedNg:number;
}
function integer(n:number,min=1):number {
  if(!Number.isSafeInteger(n)||n<min) throw new RangeError('Invalid prospective integer');
  return n;
}
function nonempty(s:string):void {
  if(typeof s!=='string'||!s.trim())throw new RangeError('Invalid prospective identity');
}
function roles(p:DigestiveCompositePolicy) {
  return {food:'digestive-food:'+p.individualId,solvent:'metabolism-digestive-solvent:'+p.individualId,
    product:'metabolism-digestive-solution:'+p.individualId,heat:p.heatOwnerId};
}
function policy(input:DigestiveCompositePolicy):DigestiveCompositePolicy {
  exactFields(input,['individualId','heatOwnerId','compositeCapacityNg','combinedCapacityNg','minimumFreeSolventNg']);
  const p=Object.freeze({...input});integer(p.individualId);nonempty(p.heatOwnerId);
  // A distinct, explicitly nominated external test reservoir; no physiological water is debited.
  if(!/^prospective-heat:[a-zA-Z0-9_-]+$/.test(p.heatOwnerId))throw new RangeError('Unsupported prospective heat owner');
  validateTransportNg(p.compositeCapacityNg,1);validateTransportNg(p.combinedCapacityNg,1);
  validateTransportNg(p.minimumFreeSolventNg);
  if(p.compositeCapacityNg>p.combinedCapacityNg||p.minimumFreeSolventNg>p.combinedCapacityNg)
    throw new RangeError('Inconsistent prospective capacity');
  return p;
}
function composite(s:ProspectiveHolding):s is CompositeHoldingV1 {
  return 'kind' in s;
}
function budget(s:CompositeHoldingV1) {
  const b=planBinaryDissolutionReferenceBudget({kind:'pure-crystal-plus-pure-water',crystalNg:s.dissolvedSucroseNg,
    solventWaterNg:s.solventWaterNg,crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,
    finalTemperatureMilliC:25000,pressurePa:100000});
  if(b.referenceId!==REFERENCE||b.productionCompatible!==false||b.executable!==false||
    b.initialSensibleJ!==0||b.finalSensibleJ!==0||!Number.isFinite(b.requiredHeatIntoSystemJ)||b.requiredHeatIntoSystemJ<=0)
    throw new RangeError('Unsupported binary reference boundary');
  const properties=describeSucroseSolution({solventWaterNg:s.solventWaterNg,dissolvedSucroseNg:s.dissolvedSucroseNg,
    temperatureMilliC:25000,pressurePa:100000});
  if(properties.totalMassNg!==b.totalMassNg||properties.sensibleEnthalpyJ!==0||
    !Number.isFinite(properties.heatCapacityJPerK)||properties.heatCapacityJPerK<=0||
    !Number.isFinite(properties.densityKgPerM3)||properties.densityKgPerM3<=0)
    throw new RangeError('Unsupported binary properties');
  return b;
}
function holding(s:ProspectiveHolding,p:DigestiveCompositePolicy,revision:number):ProspectiveHolding {
  integer(s.sampleId);const r=roles(p);
  if(composite(s)){
    exactFields(s,['version','kind','sampleId','ownerId','referenceId','temperatureMilliC','pressurePa','solventWaterNg','dissolvedSucroseNg','lineage']);
    if(s.version!==1||s.kind!=='prospective-digestive-binary-holding'||s.ownerId!==r.product||
      s.referenceId!==REFERENCE||s.temperatureMilliC!==25000||s.pressurePa!==100000)
      throw new RangeError('Invalid prospective composite');
    validateTransportNg(s.solventWaterNg,1);validateTransportNg(s.dissolvedSucroseNg,1);
    validateTransportNg(s.solventWaterNg+s.dissolvedSucroseNg,1);
    if(!isLegacyGridMassNg(s.dissolvedSucroseNg))throw new RangeError('Off-grid crystal selection');
    exactFields(s.lineage,['crystalId','solventId','heatId','formedAtRevision']);
    const ids=[s.lineage.crystalId,s.lineage.solventId,s.lineage.heatId];
    if(ids.some(i=>integer(i)>=s.sampleId)||new Set(ids).size!==3||integer(s.lineage.formedAtRevision)>revision)
      throw new RangeError('Invalid prospective lineage');
    const out=Object.freeze({...s,lineage:Object.freeze({...s.lineage})});budget(out);return out;
  }
  exactFields(s,['sampleId','ownerId','materialId','massKg','temperatureC','phase']);
  const food=s.ownerId===r.food,heat=s.ownerId===r.heat;
  if(!food&&!heat&&s.ownerId!==r.solvent)throw new RangeError('Unregistered scoped pure owner');
  if(s.materialId!==(food?'sucrose':'water')||s.phase!==(food?'solid':'liquid')||
    !Number.isFinite(s.temperatureC)||(heat?(s.temperatureC<25||s.temperatureC>30):s.temperatureC!==25))
    throw new RangeError('Unsupported scoped pure sample');
  const ng=validateTransportNg(transportKgToNg(s.massKg),1);
  if(food&&!isLegacyGridMassNg(ng))throw new RangeError('Off-grid retained crystal');
  return Object.freeze({...s});
}
function balancesOfValidatedScope(s:CompositeSnapshotProposal) {
  const r=roles(s.policy);let crystal=0n,free=0n,bound=0n,dissolved=0n,heat=0n;
  for(const h of s.samples){
    if(composite(h)){bound+=BigInt(h.solventWaterNg);dissolved+=BigInt(h.dissolvedSucroseNg);}
    else {const n=BigInt(transportKgToNg(h.massKg));if(h.ownerId===r.food)crystal+=n;
      else if(h.ownerId===r.solvent)free+=n;else if(h.ownerId===r.heat)heat+=n;
      else throw new RangeError('Unknown scoped pure owner');}
  }
  return Object.freeze({crystalNg:crystal,freeWaterNg:free,boundWaterNg:bound,dissolvedNg:dissolved,
    heatWaterNg:heat,compositeNg:bound+dissolved,combinedNg:crystal+free+bound+dissolved});
}
/** Detach/validate a complete scoped proposal, not a production restore adapter. */
export function restoreCompositeProposal(input:CompositeSnapshotProposal):CompositeSnapshotProposal {
  exactFields(input,['schemaVersion','kind','lifecycleId','revision','nextSampleId','policy','samples']);
  if(input.schemaVersion!==1||input.kind!=='prospective-digestive-inventory-scope'||!Array.isArray(input.samples))
    throw new RangeError('Invalid prospective snapshot kind');
  nonempty(input.lifecycleId);integer(input.revision,0);integer(input.nextSampleId);
  const p=policy(input.policy);
  const samples=input.samples.map(h=>holding(h,p,input.revision)).sort((a,b)=>a.sampleId-b.sampleId);
  const ids=new Set(samples.map(h=>h.sampleId)),retired=new Set<number>(),revisions=new Set<number>();
  if(ids.size!==samples.length||samples.some(h=>h.sampleId>=input.nextSampleId))
    throw new RangeError('Invalid prospective allocation cursor or duplicate ID');
  const byId=new Map(samples.map(h=>[h.sampleId,h]));
  const historicalRoles=new Map<number,string>();
  const r=roles(p);
  for(const h of samples)if(composite(h)){
    const l=h.lineage;
    for(const [id,role] of [[l.crystalId,r.food],[l.solventId,r.solvent],[l.heatId,r.heat]] as const){
      const live=byId.get(id),previous=historicalRoles.get(id);
      if((previous!==undefined&&previous!==role)||(live&&(composite(live)||live.ownerId!==role)))
        throw new RangeError('Inconsistent historical participant role');
      historicalRoles.set(id,role);
    }
    if(ids.has(l.solventId)||retired.has(l.solventId)||revisions.has(l.formedAtRevision))
      throw new RangeError('Duplicate retired solvent or formation revision');
    retired.add(l.solventId);revisions.add(l.formedAtRevision);
  }
  const s=Object.freeze({...input,policy:p,samples:Object.freeze(samples)});
  const b=balancesOfValidatedScope(s);
  if(b.compositeNg>BigInt(p.compositeCapacityNg)||b.combinedNg>BigInt(p.combinedCapacityNg))
    throw new RangeError('Prospective owner capacity exceeded');
  return s;
}
export function scopedBalances(s:CompositeSnapshotProposal) {
  return balancesOfValidatedScope(restoreCompositeProposal(s));
}
function pure(s:CompositeSnapshotProposal,id:number,ownerId:string):PersistentSample {
  const h=s.samples.find(v=>v.sampleId===id);
  if(!h||composite(h)||h.ownerId!==ownerId)throw new RangeError('Wrong prospective participant');
  return h;
}
/** Pure staging function. Neither original nor returned state is authoritative.
 * No commit method; actual paired Biology/World approvals remain required. */
export function proposeDigestiveDissolution(input:CompositeSnapshotProposal,q:FormationRequest) {
  exactFields(q,['lifecycleId','expectedRevision','crystalId','solventId','heatId','dissolvedNg']);
  const before=restoreCompositeProposal(input),r=roles(before.policy);
  if(q.lifecycleId!==before.lifecycleId||q.expectedRevision!==before.revision)
    throw new RangeError('Stale or foreign prospective request');
  const ids=[q.crystalId,q.solventId,q.heatId];ids.forEach(i=>integer(i));
  if(new Set(ids).size!==3)throw new RangeError('Aliased prospective participants');
  const crystal=pure(before,q.crystalId,r.food),solvent=pure(before,q.solventId,r.solvent),heat=pure(before,q.heatId,r.heat);
  const available=transportKgToNg(crystal.massKg),water=transportKgToNg(solvent.massKg);
  const selected=validateTransportNg(q.dissolvedNg,1);
  if(selected>available||!isLegacyGridMassNg(selected))throw new RangeError('Invalid exact crystal aliquot');
  const remainingKg=selected===available?0:crystal.massKg-transportSplitKg(crystal.massKg,selected);
  if(transportKgToNg(remainingKg)!==available-selected)throw new RangeError('Invalid crystal partition');
  const revision=integer(before.revision+1),nextSampleId=integer(before.nextSampleId+1);
  const product:CompositeHoldingV1={version:1,kind:'prospective-digestive-binary-holding',sampleId:before.nextSampleId,
    ownerId:r.product,referenceId:REFERENCE,temperatureMilliC:25000,pressurePa:100000,
    solventWaterNg:water,dissolvedSucroseNg:selected,lineage:{crystalId:crystal.sampleId,solventId:solvent.sampleId,
      heatId:heat.sampleId,formedAtRevision:revision}};
  const demand=budget(product).requiredHeatIntoSystemJ;
  const cp=heat.massKg*getMaterial('water').specificHeatJPerKgK;
  if(!Number.isFinite(cp)||cp<=0||demand>cp*(heat.temperatureC-25))
    throw new RangeError('Insufficient finite prospective heat');
  const cooled=Object.freeze({...heat,temperatureC:heat.temperatureC-demand/cp});
  const loss=cp*(heat.temperatureC-cooled.temperatureC);
  if(cooled.temperatureC<25||cooled.temperatureC>=heat.temperatureC||!Number.isFinite(loss)||
    Math.abs(loss-demand)>64*Number.EPSILON*Math.max(loss,demand))throw new RangeError('Unresolved prospective heat');
  const records=before.samples.filter(h=>!ids.includes(h.sampleId));
  if(remainingKg>0)records.push({...crystal,massKg:remainingKg});
  records.push(cooled,product);
  const after=restoreCompositeProposal({...before,revision,nextSampleId,samples:records});
  const a=balancesOfValidatedScope(before),b=balancesOfValidatedScope(after);
  if(b.freeWaterNg<BigInt(before.policy.minimumFreeSolventNg))throw new RangeError('Free solvent reserve breached');
  if(a.combinedNg!==b.combinedNg||a.crystalNg+a.dissolvedNg!==b.crystalNg+b.dissolvedNg||
    a.freeWaterNg+a.boundWaterNg!==b.freeWaterNg+b.boundWaterNg||a.heatWaterNg!==b.heatWaterNg)
    throw new RangeError('Prospective component conservation failed');
  const actual=after.samples.find(h=>h.sampleId===product.sampleId);
  if(!actual||!composite(actual)||budget(actual).requiredHeatIntoSystemJ!==demand)
    throw new RangeError('Prospective endpoint heat mismatch');
  return Object.freeze({executable:false as const,before,after,createdIds:Object.freeze([product.sampleId]),
    retiredIds:Object.freeze(remainingKg>0?[solvent.sampleId]:[crystal.sampleId,solvent.sampleId]),
    heat:Object.freeze({requiredJ:demand,prospectiveLossJ:loss,residualJ:loss-demand}),committedRevision:null});
}
