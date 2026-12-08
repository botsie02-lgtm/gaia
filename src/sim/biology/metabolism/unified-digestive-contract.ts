/** Isolated Sprint 014 biological contract. No production inventory or cursor. */
import type { PersistentSample } from '../../inventory/index.js';
import type { CompositeSnapshotProposal, FormationRequest } from '../../chemistry/biological-composite-proposal.js';
import { restoreCompositeProposal, scopedBalances, proposeDigestiveDissolution } from '../../chemistry/biological-composite-proposal.js';
import { validateTransportNg, transportKgToNg, isLegacyGridMassNg } from './transport-mass.js';
import { MS_PER_HOUR } from './compartments.js';

export interface BiologicalScope {
  readonly scope:CompositeSnapshotProposal;
  /** Hypothetical supplemental records in the SAME lifecycle/allocator.
   * No copying actual inventory into the Chemistry fixture. */
  readonly retainedPureWater:readonly PersistentSample[];
  readonly caps:Readonly<{bodyNg:number;absorbedNg:number;freeNg:number;crystalNg:number;totalWaterNg:number}>;
}
export interface BiologicalFormationPolicy {
  readonly individualId:number;
  readonly biologicalProfileId:'sucrose-digesting-omnivore-v1';
  readonly minimumBodyNg:number;
  readonly maxCrystalNgPerHour:number;
}
export interface ProspectiveStageBoundary {
  readonly startMs:number;
  readonly endMs:number;
  readonly formationThroughMs:number;
  readonly provisioningThroughMs:number;
  readonly turnoverThroughMs:number|null;
  readonly pendingTurnoverCarry:boolean;
}
function integer(n:number,min=0):number {
  if(!Number.isSafeInteger(n)||n<min)throw new RangeError('Invalid biological integer');
  return n;
}
function bounded(n:bigint):number {return validateTransportNg(Number(n));}
export function inspectUnifiedDigestiveScope(input:BiologicalScope) {
  const s=restoreCompositeProposal(input.scope),b=scopedBalances(s),id=s.policy.individualId;
  const caps=input.caps;
  for(const cap of [caps.bodyNg,caps.absorbedNg,caps.freeNg,caps.crystalNg,caps.totalWaterNg])validateTransportNg(cap);
  if([caps.bodyNg,caps.absorbedNg,caps.freeNg].some(n=>n>caps.totalWaterNg)||
    !isLegacyGridMassNg(caps.bodyNg)||!isLegacyGridMassNg(caps.crystalNg))
    throw new RangeError('Incompatible biological capacity');
  const occupied=new Set(s.samples.map(h=>h.sampleId));
  for(const h of s.samples)if('kind' in h){
    occupied.add(h.lineage.crystalId);occupied.add(h.lineage.solventId);occupied.add(h.lineage.heatId);
  }
  let body=0n,absorbed=0n;
  if(!Array.isArray(input.retainedPureWater))throw new RangeError('Missing retained pure water records');
  for(const h of input.retainedPureWater){
    integer(h.sampleId,1);
    if(occupied.has(h.sampleId)||h.sampleId>=s.nextSampleId)
      throw new RangeError('Duplicate or historically occupied biological sample ID');
    occupied.add(h.sampleId);
    if(Object.keys(h).sort().join(',')!=='massKg,materialId,ownerId,phase,sampleId,temperatureC'||
      h.materialId!=='water'||h.phase!=='liquid'||!Number.isFinite(h.temperatureC))
      throw new RangeError('Unsupported retained pure water');
    const n=validateTransportNg(transportKgToNg(h.massKg),1);
    if(h.ownerId==='body-water:'+id){
      if(!isLegacyGridMassNg(n))throw new RangeError('Off-grid body sample');
      body+=BigInt(n);
    }else if(h.ownerId==='metabolism-absorbed-nutrients:'+id)absorbed+=BigInt(n);
    else throw new RangeError('Foreign biological water owner');
  }
  const bodyNg=bounded(body),absorbedNg=bounded(absorbed),freeNg=bounded(b.freeWaterNg),
    crystalNg=bounded(b.crystalNg),boundWaterNg=bounded(b.boundWaterNg),dissolvedNg=bounded(b.dissolvedNg),
    compositeNg=bounded(b.compositeNg),combinedNg=bounded(b.combinedNg),
    totalWaterNg=bounded(body+absorbed+b.freeWaterNg+b.boundWaterNg),
    retainedFoodNg=bounded(b.crystalNg+b.dissolvedNg);
  if(bodyNg>caps.bodyNg||absorbedNg>caps.absorbedNg||freeNg>caps.freeNg||
    crystalNg>caps.crystalNg||totalWaterNg>caps.totalWaterNg)
    throw new RangeError('Biological owner or aggregate capacity exceeded');
  return Object.freeze({kind:'prospective-unified-digestive-accounting' as const,executable:false as const,
    individualId:id,lifecycleId:s.lifecycleId,revision:s.revision,bodyNg,absorbedNg,freeNg,crystalNg,
    boundWaterNg,dissolvedNg,compositeNg,combinedNg,totalWaterNg,retainedFoodNg,
    drinkHeadroomNg:Math.min(caps.bodyNg-bodyNg,caps.totalWaterNg-totalWaterNg),
    feedHeadroomNg:Math.min(caps.crystalNg-crystalNg,s.policy.combinedCapacityNg-combinedNg),
    provisionHeadroomNg:Math.min(caps.freeNg-freeNg,s.policy.combinedCapacityNg-combinedNg),
    compositeHeadroomNg:s.policy.compositeCapacityNg-compositeNg});
}

/** Explicit hypothetical stage markers are not proof of committed history.
 * Chemistry alone stages the selected physical transformation. */
export function assessUnifiedFormation(input:BiologicalScope,policy:BiologicalFormationPolicy,
  stage:ProspectiveStageBoundary,request:FormationRequest) {
  const before=inspectUnifiedDigestiveScope(input);
  if(policy.individualId!==before.individualId||policy.biologicalProfileId!=='sucrose-digesting-omnivore-v1')
    throw new RangeError('Ineligible biological identity');
  const start=integer(stage.startMs),end=integer(stage.endMs,1);
  if(end<=start||integer(stage.formationThroughMs)!==start||
    integer(stage.provisioningThroughMs)!==end||
    (stage.turnoverThroughMs!==null&&integer(stage.turnoverThroughMs)!==end)||
    typeof stage.pendingTurnoverCarry!=='boolean'||(stage.turnoverThroughMs===null&&stage.pendingTurnoverCarry))
    throw new RangeError('Incomplete or noncontiguous prospective biological stage');
  const bodyFloor=Math.max(validateTransportNg(policy.minimumBodyNg),
    stage.pendingTurnoverCarry?976562500:0);
  const rate=validateTransportNg(policy.maxCrystalNgPerHour),selected=validateTransportNg(request.dissolvedNg,1);
  if(before.bodyNg<bodyFloor)throw new RangeError('Body water reserve');
  if(BigInt(selected)*BigInt(MS_PER_HOUR)>BigInt(rate)*BigInt(end-start))
    throw new RangeError('Biological formation rate exceeded');
  const proposal=proposeDigestiveDissolution(input.scope,request);
  const after=inspectUnifiedDigestiveScope({...input,scope:proposal.after});
  if(before.totalWaterNg!==after.totalWaterNg||before.retainedFoodNg!==after.retainedFoodNg||
    before.combinedNg!==after.combinedNg||before.bodyNg!==after.bodyNg||before.absorbedNg!==after.absorbedNg||
    before.crystalNg-after.crystalNg!==selected||after.dissolvedNg-before.dissolvedNg!==selected||
    before.freeNg-after.freeNg!==after.boundWaterNg-before.boundWaterNg)
    throw new RangeError('Biological partition failed');
  // Upper bound only: excludes selected whole solvent and the post-formation
  // minimum free reserve. Not a reservation or transport request; no
  // transport rate, selection, representability or route approval implied.
  const residualTransportUpperNg=Math.max(0,Math.min(
    after.freeNg-input.scope.policy.minimumFreeSolventNg,input.caps.absorbedNg-after.absorbedNg));
  return Object.freeze({kind:'prospective-biological-formation-assessment' as const,
    executable:false as const,committedRevision:null,acceptedThroughMs:null,before,after,proposal,
    stage:Object.freeze({...stage}),bodyFloor,residualTransportUpperNg,
    metabolicEnergyCreditedJ:0 as const,physiologicalRelief:0 as const});
}
