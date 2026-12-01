import assert from 'node:assert/strict';
import { consolidateSamples } from '../.sim-test/inventory/consolidation/index.js';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption } from '../.sim-test/biology/consumption/index.js';
import { sensibleEnergyJ } from '../.sim-test/thermal/index.js';
import { paired, conserve } from './benchmark-water-turnover-performance.mjs';

// Experimental controller adapter only. The trusted caller supplies the paired
// live authorities, a quiescent boundary and the complete live protection set.
// No World hooks, hidden compaction, or new production API.
export function compactWasteBatch(s,expectedRevision,{ownerId,maxPairs,excludedSampleIds}){
 assert.equal(s.inventory.revision,expectedRevision,'stale inventory revision');
 const registration=s.consumption.snapshot();
 assert.ok(registration.waterTurnover?.wasteOwners.includes(ownerId),'unregistered waste owner');
 // snapshot() validates all body/waste holdings, including safe mass quanta.
 return consolidateSamples(s.inventory,expectedRevision,{ownerId,maxPairs,excludedSampleIds});
}
export function clonePair(s){
 const state=JSON.parse(JSON.stringify(paired(s))),inventory=PhysicalInventory.restore(state.inventory);
 return {inventory,consumption:PhysicalConsumption.restore(inventory,state.consumption),registry:s.registry};
}
export const semanticConsumption=c=>{const {inventoryRevision,...state}=c.snapshot();return state;};
export function partition(inv){
 const groups=new Map();
 for(const s of inv.samples){
  const key=JSON.stringify([s.ownerId,s.materialId,s.phase,s.temperatureC]);
  groups.set(key,(groups.get(key)??0)+s.massKg);
 }
 return [...groups].sort(([a],[b])=>a<b?-1:a>b?1:0);
}
// Independent receipt reconciliation, immediately adjacent to the single
// combine transaction. No use of its planner or generated expected receipt.
export function verifyCompaction(before,after,r,excluded=[]){
 const old=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
 const initialCount=old.size;let cursor=before.inventory.nextSampleId;
 assert.equal(r.previousRevision,before.inventory.revision);
 const retired=[],created=[];
 for(const line of r.lineage){
  const [aId,bId]=line.sourceIds,a=old.get(aId),b=old.get(bId);
  assert.ok(a&&b&&aId!==bId&&!created.includes(aId)&&!created.includes(bId));
  assert.ok(!excluded.includes(aId)&&!excluded.includes(bId));
  for(const key of ['ownerId','materialId','phase','temperatureC']){
   assert.equal(a[key],b[key]);assert.equal(line[key],a[key]);
  }
  assert.equal(a.ownerId,r.ownerId);assert.equal(a.materialId,'water');assert.equal(a.phase,'liquid');
  assert.deepEqual(line.sourceMassKg,[a.massKg,b.massKg]);assert.equal(line.resultMassKg,a.massKg+b.massKg);
  assert.equal(line.resultId,cursor++);
  const result={...a,sampleId:line.resultId,massKg:line.resultMassKg};
  const e=sensibleEnergyJ(a)+sensibleEnergyJ(b);
  assert.ok(Math.abs(sensibleEnergyJ(result)-e)<=Math.max(8*Number.MIN_VALUE,16*Number.EPSILON*e));
  old.delete(aId);old.delete(bId);old.set(result.sampleId,result);
  retired.push(aId,bId);created.push(result.sampleId);
 }
 assert.deepEqual(r.retiredIds,retired);assert.deepEqual(r.createdIds,created);
 assert.equal(r.revision,before.inventory.revision+Number(created.length>0));
 assert.equal(after.inventory.revision,r.revision);assert.equal(after.inventory.nextSampleId,cursor);
 assert.equal(after.inventory.samples.length,initialCount-created.length);
 assert.deepEqual(after.inventory.samples,[...old.values()].sort((a,b)=>a.sampleId-b.sampleId));
 assert.deepEqual(after.consumption,{...before.consumption,inventoryRevision:r.revision});
 assert.deepEqual(partition(after.inventory),partition(before.inventory));
 conserve(before.inventory,after.inventory);
}
export function compactWaste(s,ownerId,maxPairs=64,excludedSampleIds=[]){
 let pairs=0,batches=0;
 // Each successful batch decreases the finite live owner count by at least one.
 const limit=s.inventory.forOwner(ownerId).length+1;
 for(let i=0;i<limit;i++){
  const r=compactWasteBatch(s,s.inventory.revision,{ownerId,maxPairs,excludedSampleIds});
  if(!r.lineage.length)return {pairs,batches};
  pairs+=r.lineage.length;batches++;
 }
 throw Error('consolidation failed to terminate');
}
// Compare live non-waste material order independently of absolute allocation IDs.
export const orderedNonWaste=inv=>inv.samples.filter(s=>!s.ownerId.startsWith('waste-water:'))
 .map(({sampleId,...s})=>s);
// Normalize only newly allocated IDs and revision metadata in receipts; source
// selection is checked independently against actual pre-call ordered samples.
export function movementSignature(receipt,before){
 const owner=receipt.sourceOwnerId??receipt.bodyOwnerId;
 const sources=before.samples.filter(s=>s.ownerId===owner);
 return receipt.movements.map(m=>{
  const index=sources.findIndex(s=>s.sampleId===m.sourceSampleId);
  assert.ok(index>=0);
  const s=sources[index];
  return {index,massKg:m.massKg,temperatureC:s.temperatureC,materialId:s.materialId,phase:s.phase,
    whole:m.sourceSampleId===m.transferredSampleId};
 });
}
export function semanticReceipt(receipt,before){
 const {inventoryRevision,movements,...rest}=receipt;
 return {...rest,movements:movementSignature(receipt,before)};
}
