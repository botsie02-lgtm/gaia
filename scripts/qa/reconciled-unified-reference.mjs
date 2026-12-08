// QA-only adapter from the reviewed prospective nested schema to literal ledger.
// No imports from Chemistry, Physics, Biology or candidate execution.
import assert from 'node:assert/strict';
import {MAX,Q,ledger,verifyFabricatedEndpoint,rejectionReasons} from './unified-transaction-reference.mjs';
const fields=(x,keys)=>assert.deepEqual(Object.keys(x).sort(),keys.split(' ').sort(),'exact fields');
const ng=n=>{assert.ok(Number.isSafeInteger(n)&&n>=0);return BigInt(n);};
const kg=x=>{const n=Math.round(x*1e12);assert.ok(Number.isSafeInteger(n)&&n>0&&n/1e12===x&&BigInt(n)<=MAX,'canonical kg');return BigInt(n);};
const reference='calorimetric-reference-candidate-v1';
export function decodeScope(s){
 fields(s,'schemaVersion kind lifecycleId revision nextSampleId policy samples');
 assert.equal(s.schemaVersion,2);assert.equal(s.kind,'prospective-unified-digestive-scope');
 const p=s.policy,id=p.individualId;
 fields(p,'individualId donorOwnerId compositeCapacityNg combinedDigestiveCapacityNg crystallineFoodCapacityNg pureDigestiveCapacityNg pureAbsorbedCapacityNg bodyWaterCapacityNg totalWaterCapacityNg minimumFreeSolventNg minimumBodyWaterNg');
 assert.ok(Number.isSafeInteger(id)&&id>0);assert.match(p.donorOwnerId,/^prospective-heat:[a-zA-Z0-9_-]+$/);
 const policy={reference,pressurePa:100000,donorOwner:p.donorOwnerId,bodyCap:ng(p.bodyWaterCapacityNg),absorbedCap:ng(p.pureAbsorbedCapacityNg),
  totalWaterCap:ng(p.totalWaterCapacityNg),combinedCap:ng(p.combinedDigestiveCapacityNg),crystalCap:ng(p.crystallineFoodCapacityNg),
  freeCap:ng(p.pureDigestiveCapacityNg),productCap:ng(p.compositeCapacityNg),freeReserve:ng(p.minimumFreeSolventNg),bodyReserve:ng(p.minimumBodyWaterNg)};
 const allowed=new Set(['digestive-food:'+id,'body-water:'+id,'metabolism-digestive-solvent:'+id,'metabolism-absorbed-nutrients:'+id,p.donorOwnerId]);
 const retired=new Set(),historical=new Map(),live=new Map(s.samples.map(x=>[x.sampleId,x]));let revision=0;
 const samples=s.samples.map(x=>{
  if(!Object.hasOwn(x,'kind')){
   fields(x,'sampleId ownerId materialId massKg temperatureC phase');assert.ok(allowed.has(x.ownerId),'foreign pure owner');assert.equal(x.materialId,x.ownerId==='digestive-food:'+id?'sucrose':'water');
   return {kind:'pure',sampleId:x.sampleId,ownerId:x.ownerId,materialId:x.materialId,phase:x.phase,massNg:kg(x.massKg),temperatureC:x.temperatureC};
  }
  fields(x,'schemaVersion kind sampleId ownerId propertyModel composition lineage');
  assert.equal(x.schemaVersion,1);assert.equal(x.kind,'prospective-unified-digestive-composite');assert.equal(x.ownerId,'metabolism-digestive-lumen:'+id);
  assert.equal(x.propertyModel,'binary-sucrose-water-v1');
  const c=x.composition,m=c.componentsNg,l=x.lineage;
  fields(c,'version kind phase reference temperatureMilliC pressurePa componentsNg');
  fields(c.reference,'schemaVersion referenceId');fields(m,'water-liquid sucrose-aqueous glucose-aqueous fructose-aqueous');
  assert.equal(c.version,1);assert.equal(c.kind,'aqueous-carbohydrate-composition-proposal');assert.equal(c.phase,'liquid-solution');
  assert.equal(c.reference.schemaVersion,1);assert.equal(c.reference.referenceId,reference);
  assert.equal(c.temperatureMilliC,25000);assert.equal(c.pressurePa,100000);
  assert.equal(m['glucose-aqueous'],0);assert.equal(m['fructose-aqueous'],0);assert.equal(ng(m['sucrose-aqueous'])%Q,0n);
  fields(l,'crystalId solventId donorId formedAtRevision');
  const parts=[l.crystalId,l.solventId,l.donorId];
  assert.ok(parts.every(n=>Number.isSafeInteger(n)&&n>0&&n<x.sampleId)&&new Set(parts).size===3);
  assert.ok(Number.isSafeInteger(l.formedAtRevision)&&l.formedAtRevision>revision&&l.formedAtRevision<=s.revision);revision=l.formedAtRevision;
  assert.ok(!retired.has(l.solventId)&&!live.has(l.solventId),'solvent retirement');retired.add(l.solventId);
  for(const [n,owner] of [[l.crystalId,'digestive-food:'+id],[l.solventId,'metabolism-digestive-solvent:'+id],[l.donorId,p.donorOwnerId]]){
   assert.ok(!historical.has(n)||historical.get(n)===owner,'historical role alias');historical.set(n,owner);
   if(live.has(n)){assert.ok(!Object.hasOwn(live.get(n),'kind'));assert.equal(live.get(n).ownerId,owner);}
  }
  return {kind:'binary',sampleId:x.sampleId,ownerId:x.ownerId,phase:'liquid',reference,temperatureC:25,pressurePa:100000,
   waterNg:ng(m['water-liquid']),sucroseNg:ng(m['sucrose-aqueous']),lineage:{...l}};
 });
 const state={lifecycle:s.lifecycleId,revision:s.revision,nextSampleId:s.nextSampleId,samples};
 const a=ledger(state,id);
 assert.ok([policy.bodyCap,policy.absorbedCap,policy.totalWaterCap,policy.combinedCap,policy.crystalCap,policy.freeCap,policy.productCap,policy.freeReserve,policy.bodyReserve].every(n=>n<=MAX),'capacity domain');
 assert.ok(policy.bodyCap%Q===0n&&policy.crystalCap%Q===0n&&policy.bodyReserve<=policy.bodyCap&&policy.bodyCap<=policy.totalWaterCap&&policy.freeReserve<=policy.freeCap,'capacity policy');
 assert.ok(policy.productCap<=policy.combinedCap&&policy.crystalCap<=policy.combinedCap&&policy.freeCap<=policy.combinedCap,'combined cap policy');
 assert.ok(a.body<=policy.bodyCap&&a.absorbed<=policy.absorbedCap&&a.free<=policy.freeCap&&a.crystal<=policy.crystalCap&&a.retainedWater<=policy.totalWaterCap&&a.combinedDigestive<=policy.combinedCap&&a.productMass<=policy.productCap,'actual nested capacity');
 return {state,policy,balances:a,headroom:{drink:[policy.bodyCap-a.body,policy.totalWaterCap-a.retainedWater].reduce((a,b)=>a<b?a:b),
  feed:[policy.crystalCap-a.crystal,policy.combinedCap-a.combinedDigestive].reduce((a,b)=>a<b?a:b),
  provision:[policy.freeCap-a.free,policy.combinedCap-a.combinedDigestive].reduce((a,b)=>a<b?a:b)}};
}
export function thermalMassBoundary(c,w,d){
 const total=ng(c)+ng(w)+ng(d);
 assert.ok(c>0&&w>0&&d>0&&total<=MAX,'full participant mass bound');return total;
}
export function auditNestedFormation(before,after,request){
 const a=decodeScope(before),b=decodeScope(after);
 assert.deepEqual(after.policy,before.policy);assert.equal(request.individualId,before.policy.individualId);
 assert.equal(request.kind,'propose-digestive-binary-formation');assert.equal(request.expectedNextSampleId,before.nextSampleId);
 assert.equal(request.propertyModel,'binary-sucrose-water-v1');assert.deepEqual(request.reference,{schemaVersion:1,referenceId:reference});
 const q={agentId:request.individualId,crystalId:request.crystalId,solventId:request.solventId,donorId:request.donorId,
  aliquotNg:ng(request.selectedCrystalNg),expectedRevision:request.expectedRevision,lifecycle:request.lifecycleId};
 const parts=[q.crystalId,q.solventId,q.donorId].map(id=>a.state.samples.find(x=>x.sampleId===id));
 thermalMassBoundary(...parts.map(x=>Number(x.massNg)));
 const v=verifyFabricatedEndpoint(a.state,b.state,q,a.policy);
 assert.ok(b.balances.body>=a.policy.bodyReserve);
 assert.equal(a.headroom.drink,b.headroom.drink,'aggregate capacity cannot be released');
 assert.ok(b.headroom.feed>=a.headroom.feed);
 // Exact same input and output schema records, no lossy normalization of
 // owner, component IDs, product model or donor binary64 values.
 return {...v,headroomBefore:a.headroom,headroomAfter:b.headroom};
}
