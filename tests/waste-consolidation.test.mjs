import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, snapshot } from '../.sim-test/world.js';
import { thermalContacts } from '../.sim-test/environment/index.js';
import { setup, water, body, reg, loss, drink, H, Q, SOURCE, OTHER } from '../scripts/benchmark-turnover.mjs';
import { fractional, paired, request, WASTE, BODY } from '../scripts/benchmark-water-turnover-performance.mjs';
import { compactWasteBatch, clonePair, verifyCompaction, semanticConsumption, orderedNonWaste,
 partition, semanticReceipt } from '../scripts/waste-consolidation-experiment.mjs';
import { worldFixtures, rate } from '../scripts/profile-water-turnover.mjs';

function batch(s,maxPairs=64,excludedSampleIds=[],ownerId=WASTE,revision=s.inventory.revision){
 const before=paired(s),r=compactWasteBatch(s,revision,{ownerId,maxPairs,excludedSampleIds});
 verifyCompaction(before,paired(s),r,excludedSampleIds);
 return r;
}
function rejected(s,fn,pattern){
 const before=paired(s),owners=[BODY,WASTE,OTHER,SOURCE].map(id=>s.inventory.forOwner(id));
 assert.throws(fn,pattern);assert.deepEqual(paired(s),before);
 assert.deepEqual([BODY,WASTE,OTHER,SOURCE].map(id=>s.inventory.forOwner(id)),owners);
}
test('fractional waste only: bounded receipts, protected IDs, retirement, exact paired replay and restore',()=>{
 const s=fractional().s,protectedId=s.inventory.forOwner(WASTE)[0].sampleId,oldRevision=s.inventory.revision;
 const keep=s.inventory.get(protectedId),copy=clonePair(s);
 const r=batch(s,4,[protectedId]);assert.equal(r.lineage.length,4);
 assert.deepEqual(r,batch(copy,4,[protectedId]));assert.deepEqual(paired(s),paired(copy));
 rejected(s,()=>batch(s,4,[protectedId],WASTE,oldRevision),/stale/i);
 const restored=clonePair(s);
 for(let i=0;i<20;i++){
  const x=batch(s,64,[protectedId]),y=batch(restored,64,[protectedId]);assert.deepEqual(x,y);
  if(!x.lineage.length)break;
 }
 assert.deepEqual(paired(restored),paired(s));
 assert.equal(s.inventory.forOwner(WASTE).length,2);assert.equal(s.inventory.get(protectedId),keep);
 assert.equal(s.inventory.get(r.retiredIds[0]),undefined);
 assert.equal(s.inventory.forOwner(BODY).length,1);
 assert.equal(s.consumption.getWaterTurnover(2).carryNumerator,1511884800000);
 assert.equal(s.consumption.getWaterTurnover(2).throughMs,H);
 const old=paired(s);assert.deepEqual(batch(s,64,[protectedId]).lineage,[]);
 assert.deepEqual(paired(s),old);
 // A restored and live compacted authority must continue identically, including new IDs.
 for(let i=0;i<100;i++){
  const start=H+i*1000,end=start+1000;
  assert.deepEqual(loss(s,start,end).receipt,loss(restored,start,end).receipt);
 }
 assert.deepEqual(paired(s),paired(restored));
});

test('registered waste only, incompatible temperatures and separate owners; invalid protections fail closed',()=>{
 const s=setup([water(.5,BODY,35),water(Q,WASTE,20),water(Q,WASTE,20),water(Q,WASTE,20+32*Number.EPSILON),
   water(Q,OTHER,20),water(Q,OTHER,20),water(.5,SOURCE,20),water(.5,SOURCE,20)],
  [body()],[reg(2,123457)],[WASTE,OTHER]);
 const r=batch(s,64,[7]);assert.deepEqual(r.retiredIds,[2,3]);
 assert.equal(s.inventory.forOwner(WASTE).length,2);assert.equal(s.inventory.forOwner(OTHER).length,2);
 assert.equal(s.inventory.forOwner(SOURCE).length,2);assert.equal(s.inventory.forOwner(BODY).length,1);
 assert.equal(s.inventory.get(4).temperatureC,20+32*Number.EPSILON);
 assert.deepEqual(batch(s).lineage,[]);
 for(const owner of [BODY,SOURCE,'waste-water:99','hub:99'])rejected(s,()=>batch(s,64,[],owner),/unregistered waste/);
 for(const ids of [[2],[99999],[7,7],[0],null])rejected(s,()=>batch(s,64,ids));
 for(const n of [0,-1,257,1.5])rejected(s,()=>batch(s,n));
 rejected(s,()=>compactWasteBatch(s,s.inventory.revision,{ownerId:WASTE,maxPairs:1}));
 // Registered owners with no pending reservation must still remain isolated.
 assert.deepEqual(batch(s,1,[],OTHER).retiredIds,[5,6]);
 rejected(s,()=>drink(s,1,.25,2,{sourceOwnerId:WASTE}),/Invalid source owner/);
});

test('allocator limit, stale revisions and actual transaction rejection do not mutate paired authority',()=>{
 const s=setup([water(.5,BODY,35),...Array.from({length:4},()=>water(Q,WASTE,35))],
  [body()],[reg(2,123457)],[WASTE],Number.MAX_SAFE_INTEGER-1);
 rejected(s,()=>batch(s,2),/exhausted/i);
 const r=batch(s,1);assert.equal(r.createdIds[0],Number.MAX_SAFE_INTEGER-1);
 rejected(s,()=>batch(s,1),/exhausted/i);
 const ordinary=setup([water(.5,BODY,35),water(Q,WASTE,35),water(Q,WASTE,35)]);
 const inv=ordinary.inventory,transact=inv.transact;
 inv.transact=()=>{throw new RangeError('injected commit rejection');};
 try{rejected(ordinary,()=>batch(ordinary),/injected/);}finally{delete inv.transact;}
 assert.equal(inv.transact,transact);
 assert.equal(batch(ordinary).lineage.length,1);
});

test('waste compaction leaves nonzero carry, biology and drink/turnover ordering unchanged in paired continuation',()=>{
 const a=setup([water(.5,BODY,35),water(.5,SOURCE,12),water(.5,SOURCE,42),
  water(Q,WASTE,35),water(Q,WASTE,35),water(Q,WASTE,42)],[body()],[reg(2,500000)]);
 loss(a,0,1000);assert.ok(a.consumption.getWaterTurnover(2).carryNumerator>0);
 const b=clonePair(a),original=paired(b),rev=b.inventory.revision;
 assert.equal(batch(b).lineage.length,1);
 assert.deepEqual(b.inventory.snapshot().samples.filter(s=>s.ownerId!==WASTE),
  original.inventory.samples.filter(s=>s.ownerId!==WASTE));
 assert.deepEqual(semanticConsumption(a.consumption),semanticConsumption(b.consumption));
 rejected(b,()=>b.consumption.advanceWaterTurnover({...request(b,1000,2000),expectedInventoryRevision:rev}),/stale/i);
 rejected(b,()=>b.consumption.advanceWaterTurnover(request(b,0,1000)));
 const signatures=[];
 for(let seq=1;seq<=4;seq++){
  const priorA=a.inventory.snapshot(),priorB=b.inventory.snapshot();
  const da=drink(a,seq,.25).receipt,db=drink(b,seq,.25).receipt;
  const ds=semanticReceipt(da,priorA);assert.deepEqual(ds,semanticReceipt(db,priorB));signatures.push(ds.movements[0].temperatureC);
  const start=1000+(seq-1)*H/2,end=start+H/2;
  const beforeA=a.inventory.snapshot(),beforeB=b.inventory.snapshot();
  const la=loss(a,start,end).receipt,lb=loss(b,start,end).receipt;
  assert.deepEqual(semanticReceipt(la,beforeA),semanticReceipt(lb,beforeB));
  for(const s of [a,b]){
   s.consumption.advanceIndividual(2,1800,{kind:'idle',status:'succeeded'});
   rejected(s,()=>s.consumption.advanceWaterTurnover(request(s,start,end)));
   rejected(s,()=>s.consumption.drink({kind:'drink',agentId:2,materialId:'water',phase:'liquid',sourceOwnerId:SOURCE,
    expectedInventoryRevision:s.inventory.revision,sequence:seq,massKg:.25}),/sequence/);
  }
  assert.deepEqual(semanticConsumption(a.consumption),semanticConsumption(b.consumption));
  assert.deepEqual(orderedNonWaste(a.inventory.snapshot()),orderedNonWaste(b.inventory.snapshot()));
  assert.deepEqual(partition(a.inventory.snapshot()),partition(b.inventory.snapshot()));
 }
 assert.deepEqual(signatures,[12,12,42,42]);
 assert.notDeepEqual(paired(a),paired(b));
});

function observedStep(w){
 const c=w.consumption,inv=w.physicalInventory,records=[];
 for(const name of ['drink','advanceWaterTurnover']){
  const method=c[name];c[name]=function(q){const before=inv.snapshot(),r=method.call(this,q);
   records.push(semanticReceipt(r,before));return r;};
 }
 try{stepWorld(w);}finally{delete c.drink;delete c.advanceWaterTurnover;}
 return records;
}
test('explicit completed World boundary compaction: repeated autonomous drinking and elapsed authority continue',()=>{
 const f=worldFixtures.find(x=>x.label==='repeated');
 const a=createWorld(42,{...f.options,waterTurnover:rate}),b=createWorld(42,{...f.options,waterTurnover:rate});
 for(let i=0;i<2;i++){stepWorld(a);stepWorld(b);}
 assert.equal(snapshot(a),snapshot(b));
 const owner=b.consumption.getWaterTurnover(b.agents[0].id).wasteOwnerId;
 const before=paired({inventory:b.physicalInventory,consumption:b.consumption}),history=b.history.query({}),edges=thermalContacts(b);
 assert.equal(b.enhancedTick.phase,'ready');assert.equal(b.enhancedTick.completedTick,2);
 const s={inventory:b.physicalInventory,consumption:b.consumption};
 assert.equal(batch(s,64,[],owner).lineage.length,1);
 assert.deepEqual(b.history.query({}),history);
 assert.deepEqual(thermalContacts(b),edges);
 assert.deepEqual(b.physicalInventory.snapshot().samples.filter(s=>s.ownerId!==owner),
  before.inventory.samples.filter(s=>s.ownerId!==owner));
 const seqs=[];
 for(let tick=3;tick<=60;tick++){
  const ra=observedStep(a),rb=observedStep(b);assert.deepEqual(ra,rb);
  seqs.push(...ra.filter(r=>r.kind==='drink').map(r=>r.sequence));
  assert.deepEqual(semanticConsumption(a.consumption),semanticConsumption(b.consumption));
  assert.deepEqual(orderedNonWaste(a.physicalInventory.snapshot()),orderedNonWaste(b.physicalInventory.snapshot()));
  assert.deepEqual(partition(a.physicalInventory.snapshot()),partition(b.physicalInventory.snapshot()));
  assert.deepEqual(a.agents.map(x=>[x.id,x.x,x.y,x.energy,x.resting,x.biology,x.adaptiveState,x.lastOutcome.kind]),
   b.agents.map(x=>[x.id,x.x,x.y,x.energy,x.resting,x.biology,x.adaptiveState,x.lastOutcome.kind]));
  assert.equal(b.enhancedTick.completedTick,tick);
 }
 assert.deepEqual(seqs,[3,4]);assert.equal(b.consumption.getBody(b.agents[0].id).lastSequence,4);
 assert.equal(b.consumption.wasteMassKg(owner),2);
 assert.notEqual(snapshot(a),snapshot(b));assert.equal(b.physicalInventory.revision,a.physicalInventory.revision+1);
 console.log('GAIA_TURNOVER_WASTE_WORLD_CONTINUATION '+JSON.stringify({ticks:60,subsequentDrinkingSequences:seqs,
  liveBefore:a.physicalInventory.snapshot().samples.length,liveAfter:b.physicalInventory.snapshot().samples.length,
  wasteBefore:a.physicalInventory.forOwner(owner).length,wasteAfter:b.physicalInventory.forOwner(owner).length,
  revisionBefore:a.physicalInventory.revision,revisionAfter:b.physicalInventory.revision}));
});
