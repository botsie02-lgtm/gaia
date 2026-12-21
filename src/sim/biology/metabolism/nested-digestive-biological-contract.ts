/** Biological projection of Chemistry's Sprint 014 nested scope, not a
 * replacement Chemistry validator, physical transaction or production registry.
 * Keep the merged flat research contract in unified-digestive-contract.ts. */
import type { PersistentSample } from '../../inventory/index.js';
import type { AqueousComposition } from '../../chemistry/compositional-reactions.js';
import { compositionRecord } from '../../chemistry/compositional-reactions.js';
import { exactFields } from '../../chemistry/physical-dissolution.js';
import { compartmentOwnerId, CONSUMPTION_QUANTUM_NG as Q, MS_PER_HOUR } from './compartments.js';
import { describeDigestiveAccounting } from './digestive-progression.js';
import { validateTransportNg, transportKgToNg, isLegacyGridMassNg, transportSplitKg } from './transport-mass.js';
import type { BiologicalFormationPolicy, ProspectiveStageBoundary } from './unified-digestive-contract.js';

export interface NestedDigestiveHolding {
  readonly schemaVersion:1;
  readonly kind:'prospective-unified-digestive-composite';
  readonly sampleId:number;
  readonly ownerId:string;
  readonly propertyModel:'binary-sucrose-water-v1';
  readonly composition:AqueousComposition;
  readonly lineage:Readonly<{crystalId:number;solventId:number;donorId:number;formedAtRevision:number}>;
}
export interface NestedDigestiveScope {
  readonly schemaVersion:2;
  readonly kind:'prospective-unified-digestive-scope';
  readonly lifecycleId:string;
  readonly revision:number;
  readonly nextSampleId:number;
  readonly policy:Readonly<{
    individualId:number;donorOwnerId:string;compositeCapacityNg:number;
    combinedDigestiveCapacityNg:number;crystallineFoodCapacityNg:number;
    pureDigestiveCapacityNg:number;pureAbsorbedCapacityNg:number;
    totalWaterCapacityNg:number;minimumFreeSolventNg:number;minimumBodyWaterNg:number;
  }>;
  readonly samples:readonly (PersistentSample|NestedDigestiveHolding)[];
}
export interface NestedFormationRequest {
  readonly kind:'propose-digestive-binary-formation';
  readonly lifecycleId:string;readonly expectedRevision:number;readonly expectedNextSampleId:number;
  readonly individualId:number;readonly reference:AqueousComposition['reference'];
  readonly propertyModel:'binary-sucrose-water-v1';
  readonly crystalId:number;readonly solventId:number;readonly donorId:number;readonly selectedCrystalNg:number;
}
function integer(n:number,min=1){if(!Number.isSafeInteger(n)||n<min)throw new RangeError('Invalid biological scope integer');return n;}
const bounded=(n:bigint)=>validateTransportNg(Number(n));
function roles(s:NestedDigestiveScope){
  const id=s.policy.individualId;
  return {body:compartmentOwnerId(id,'body-water'),food:compartmentOwnerId(id,'digestive-food'),
    solvent:compartmentOwnerId(id,'digestive-solvent'),absorbed:compartmentOwnerId(id,'absorbed-nutrients'),
    lumen:compartmentOwnerId(id,'digestive-lumen'),donor:s.policy.donorOwnerId};
}
function same(a:unknown,b:unknown):boolean {
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const x=a as Record<string,unknown>,y=b as Record<string,unknown>,keys=Object.keys(x);
  return keys.length===Object.keys(y).length&&keys.every(k=>Object.hasOwn(y,k)&&same(x[k],y[k]));
}
/** Body capacity belongs to paired Biology registration; it is intentionally
 * not a second field in Chemistry's policy. Explicit hypothetical value here. */
export function inspectNestedDigestiveScope(s:NestedDigestiveScope,bodyCapacityNg:number){
  exactFields(s,['schemaVersion','kind','lifecycleId','revision','nextSampleId','policy','samples']);
  if(s.schemaVersion!==2||s.kind!=='prospective-unified-digestive-scope'||
    typeof s.lifecycleId!=='string'||!s.lifecycleId||s.lifecycleId.trim()!==s.lifecycleId||
    s.lifecycleId.length>256||!Array.isArray(s.samples))throw new RangeError('Invalid nested biological scope');
  integer(s.revision,0);integer(s.nextSampleId);const p=s.policy;integer(p.individualId);
  exactFields(p,['individualId','donorOwnerId','compositeCapacityNg','combinedDigestiveCapacityNg',
    'crystallineFoodCapacityNg','pureDigestiveCapacityNg','pureAbsorbedCapacityNg','totalWaterCapacityNg',
    'minimumFreeSolventNg','minimumBodyWaterNg']);
  for(const n of [bodyCapacityNg,p.compositeCapacityNg,p.combinedDigestiveCapacityNg,p.crystallineFoodCapacityNg,
    p.pureDigestiveCapacityNg,p.pureAbsorbedCapacityNg,p.totalWaterCapacityNg,p.minimumFreeSolventNg,p.minimumBodyWaterNg])
    validateTransportNg(n);
  if(!isLegacyGridMassNg(bodyCapacityNg)||!isLegacyGridMassNg(p.crystallineFoodCapacityNg)||
    [bodyCapacityNg,p.pureDigestiveCapacityNg,p.pureAbsorbedCapacityNg].some(n=>n>p.totalWaterCapacityNg)||
    [p.compositeCapacityNg,p.crystallineFoodCapacityNg,p.pureDigestiveCapacityNg].some(n=>n>p.combinedDigestiveCapacityNg)||
    p.minimumBodyWaterNg>bodyCapacityNg||p.minimumFreeSolventNg>p.pureDigestiveCapacityNg||
    !/^prospective-heat:[a-zA-Z0-9_-]+$/.test(p.donorOwnerId))throw new RangeError('Incompatible biological capacities or donor');
  const r=roles(s),live=new Map<number, PersistentSample|NestedDigestiveHolding>();
  const lumen:AqueousComposition[]=[];let body=0n,free=0n,absorbed=0n,crystal=0n,donor=0n;
  for(const h of s.samples as readonly (PersistentSample|NestedDigestiveHolding)[]){
    integer(h.sampleId);
    if(h.sampleId>=s.nextSampleId||live.has(h.sampleId))throw new RangeError('Duplicate or unallocated holding');
    live.set(h.sampleId,h);
    if('kind' in h){
      exactFields(h,['schemaVersion','kind','sampleId','ownerId','propertyModel','composition','lineage']);
      if(h.schemaVersion!==1||h.kind!=='prospective-unified-digestive-composite'||h.ownerId!==r.lumen||
        h.propertyModel!=='binary-sucrose-water-v1')throw new RangeError('Unsupported lumen holding');
      const c=compositionRecord(h.composition),m=c.componentsNg;
      if(!m['sucrose-aqueous']||!isLegacyGridMassNg(m['sucrose-aqueous'])||m['glucose-aqueous']||m['fructose-aqueous'])
        throw new RangeError('Unsupported binary components');
      lumen.push(c);
    }else{
      exactFields(h,['sampleId','ownerId','materialId','phase','massKg','temperatureC']);
      if(![r.body,r.food,r.solvent,r.absorbed,r.donor].includes(h.ownerId)||
        h.materialId!==(h.ownerId===r.food?'sucrose':'water')||h.phase!==(h.ownerId===r.food?'solid':'liquid')||
        !Number.isFinite(h.temperatureC))throw new RangeError('Foreign or invalid pure holding');
      const n=validateTransportNg(transportKgToNg(h.massKg),1);
      if((h.ownerId===r.food||h.ownerId===r.body)&&!isLegacyGridMassNg(n))throw new RangeError('Off-grid legacy holding');
      if(h.ownerId===r.body)body+=BigInt(n);else if(h.ownerId===r.food)crystal+=BigInt(n);
      else if(h.ownerId===r.solvent)free+=BigInt(n);else if(h.ownerId===r.absorbed)absorbed+=BigInt(n);else donor+=BigInt(n);
    }
  }
  const retired=new Set<number>(),history=new Map<number,string>();let lastRevision=0;
  for(const h of [...live.values()].sort((a,b)=>a.sampleId-b.sampleId))if('kind' in h){
    const l=h.lineage;exactFields(l,['crystalId','solventId','donorId','formedAtRevision']);
    const ids=[l.crystalId,l.solventId,l.donorId];
    if(ids.some(n=>integer(n)>=h.sampleId)||new Set(ids).size!==3||
      integer(l.formedAtRevision)<=lastRevision||l.formedAtRevision>s.revision||
      retired.has(l.solventId)||live.has(l.solventId))throw new RangeError('Invalid lineage or duplicated retired solvent');
    retired.add(l.solventId);lastRevision=l.formedAtRevision;
    for(const [id,owner] of [[l.crystalId,r.food],[l.solventId,r.solvent],[l.donorId,r.donor]] as const){
      const current=live.get(id),old=history.get(id);
      if((old!==undefined&&old!==owner)||(current&&('kind' in current||current.ownerId!==owner)))
        throw new RangeError('Conflicting historical participant role');
      history.set(id,owner);
    }
  }
  const b=describeDigestiveAccounting({bodyWaterNg:bounded(body),pureDigestiveWaterNg:bounded(free),
    pureAbsorbedWaterNg:bounded(absorbed),crystallineFoodNg:bounded(crystal),lumen,
    totalWaterCapacityNg:p.totalWaterCapacityNg,combinedDigestiveCapacityNg:p.combinedDigestiveCapacityNg,
    crystallineFoodCapacityNg:p.crystallineFoodCapacityNg});
  if(b.blockers.length||body>BigInt(bodyCapacityNg)||free>BigInt(p.pureDigestiveCapacityNg)||
    absorbed>BigInt(p.pureAbsorbedCapacityNg)||b.lumenMassNg>p.compositeCapacityNg)
    throw new RangeError('Nested biological capacity exceeded');
  return Object.freeze({...b,individualId:p.individualId,lifecycleId:s.lifecycleId,revision:s.revision,
    nextSampleId:s.nextSampleId,bodyNg:bounded(body),freeNg:bounded(free),absorbedNg:bounded(absorbed),
    crystalNg:bounded(crystal),donorWaterNg:donor.toString(),
    drinkHeadroomNg:Math.min(bodyCapacityNg-Number(body),b.waterHeadroomNg),
    feedHeadroomNg:Math.min(b.crystallineHeadroomNg,b.combinedHeadroomNg),
    provisionHeadroomNg:Math.min(p.pureDigestiveCapacityNg-Number(free),b.combinedHeadroomNg),
    compositeHeadroomNg:p.compositeCapacityNg-b.lumenMassNg});
}
/** Check biological preconditions and independently supplied Chemistry successor.
 * No successor created here, no physical feasibility/heat authority or commitment.
 * Chemistry must validate the exact input and request and Physics must settle heat. */
export function assessNestedBiologicalFormation(before:NestedDigestiveScope,after:NestedDigestiveScope,
  bodyCapacityNg:number,policy:BiologicalFormationPolicy,stage:ProspectiveStageBoundary,q:NestedFormationRequest){
  const a=inspectNestedDigestiveScope(before,bodyCapacityNg),b=inspectNestedDigestiveScope(after,bodyCapacityNg);
  const start=integer(stage.startMs,0),end=integer(stage.endMs);
  if(end<=start||integer(stage.formationThroughMs,0)!==start||integer(stage.provisioningThroughMs,0)!==end||
    (stage.turnoverThroughMs!==null&&integer(stage.turnoverThroughMs,0)!==end)||
    typeof stage.pendingTurnoverCarry!=='boolean'||(stage.pendingTurnoverCarry&&stage.turnoverThroughMs===null))
    throw new RangeError('Incomplete biological stage');
  if(policy.individualId!==a.individualId||policy.biologicalProfileId!=='sucrose-digesting-omnivore-v1'||
    q.individualId!==a.individualId||q.lifecycleId!==a.lifecycleId||q.expectedRevision!==a.revision||
    q.expectedNextSampleId!==a.nextSampleId||q.kind!=='propose-digestive-binary-formation'||
    q.propertyModel!=='binary-sucrose-water-v1'||!same(q.reference,{schemaVersion:1,referenceId:'calorimetric-reference-candidate-v1'}))
    throw new RangeError('Foreign or stale formation identity');
  const selected=validateTransportNg(q.selectedCrystalNg,1),rate=validateTransportNg(policy.maxCrystalNgPerHour);
  if(!isLegacyGridMassNg(selected)||BigInt(selected)*BigInt(MS_PER_HOUR)>BigInt(rate)*BigInt(end-start))
    throw new RangeError('Biological grid or rate');
  const floor=Math.max(validateTransportNg(policy.minimumBodyNg),before.policy.minimumBodyWaterNg,stage.pendingTurnoverCarry?Q:0);
  if(a.bodyNg<floor||b.bodyNg<floor||b.freeNg<before.policy.minimumFreeSolventNg)throw new RangeError('Biological reserve');
  if(!same(before.policy,after.policy)||a.lifecycleId!==b.lifecycleId||b.revision!==a.revision+1||
    b.nextSampleId!==a.nextSampleId+1)throw new RangeError('Nonadjacent successor or changed policy');
  const r=roles(before),ids=[q.crystalId,q.solventId,q.donorId];ids.forEach(n=>integer(n));
  if(new Set(ids).size!==3)throw new RangeError('Aliased participants');
  const getPure=(id:number,owner:string)=>{const h=before.samples.find(h=>h.sampleId===id);
    if(!h||'kind' in h||h.ownerId!==owner)throw new RangeError('Invalid biological participant');return h;};
  const crystal=getPure(q.crystalId,r.food),solvent=getPure(q.solventId,r.solvent),donor=getPure(q.donorId,r.donor);
  const c=transportKgToNg(crystal.massKg),w=transportKgToNg(solvent.massKg);
  if(selected>c||crystal.temperatureC!==25||solvent.temperatureC!==25)throw new RangeError('Unsupported selected feed');
  const remaining=selected===c?0:crystal.massKg-transportSplitKg(crystal.massKg,selected);
  const product=after.samples.find(h=>h.sampleId===a.nextSampleId);
  if(!product||!('kind' in product)||product.ownerId!==r.lumen||
    !same(product.lineage,{crystalId:q.crystalId,solventId:q.solventId,donorId:q.donorId,formedAtRevision:b.revision})||
    !same(product.composition.componentsNg,{'water-liquid':w,'sucrose-aqueous':selected,'glucose-aqueous':0,'fructose-aqueous':0}))
    throw new RangeError('Incorrect nested product partition');
  const cooled=after.samples.find(h=>h.sampleId===q.donorId);
  if(!cooled||'kind' in cooled||cooled.temperatureC<25||cooled.temperatureC>=donor.temperatureC||
    !same({...cooled,temperatureC:donor.temperatureC},donor))throw new RangeError('Invalid donor identity or direction');
  const expected=before.samples.filter(h=>!ids.includes(h.sampleId));
  if(remaining>0)expected.push({...crystal,massKg:remaining});
  expected.push(cooled,product);
  if(!same(expected.sort((x,y)=>x.sampleId-y.sampleId),[...after.samples].sort((x,y)=>x.sampleId-y.sampleId))||
    a.retainedWaterNg!==b.retainedWaterNg||a.retainedFoodMatterNg!==b.retainedFoodMatterNg||
    a.combinedDigestiveNg!==b.combinedDigestiveNg||a.bodyNg!==b.bodyNg||a.absorbedNg!==b.absorbedNg||
    a.donorWaterNg!==b.donorWaterNg||a.crystalNg-b.crystalNg!==selected||a.freeNg-b.freeNg!==w||
    b.embeddedWaterNg-a.embeddedWaterNg!==w||b.soluteNg-a.soluteNg!==selected)
    throw new RangeError('Nonconserving or duplicated successor holdings');
  return Object.freeze({kind:'nested-biological-formation-assessment' as const,executable:false as const,
    committedRevision:null,acceptedThroughMs:null,before:a,after:b,bodyFloorNg:floor,
    residualTransportUpperNg:Math.max(0,Math.min(b.freeNg-before.policy.minimumFreeSolventNg,before.policy.pureAbsorbedCapacityNg-b.absorbedNg)),
    physicalHeatVerified:false as const,metabolicEnergyCreditedJ:0 as const,physiologicalRelief:0 as const});
}
