import test from 'node:test';
import assert from 'node:assert/strict';
import { fractional } from '../scripts/benchmark-water-turnover-performance.mjs';
test('maintenance baseline reproduces original fractional turnover on combined main',()=>{
 const {row}=fractional();
 assert.deepEqual([row.lossKg,row.carry,row.samples,row.revision,row.stats.positive.count,row.stats.zero.count],
 [.123046875,1511884800000,127,126,126,3474]);
 console.log('GAIA_WASTE_MAINTENANCE_BASE '+JSON.stringify(row));
});

import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption, SUCROSE_FOOD_PROFILE as F } from '../.sim-test/biology/consumption/index.js';
import { WasteMaintenance } from '../.sim-test/inventory/maintenance/index.js';
import { verifyMaintenanceBoundary } from '../.sim-test/inventory/maintenance/verify.js';
import { setup, water, body, reg, Q, H } from '../scripts/benchmark-turnover.mjs';
import { clonePair, semanticConsumption, partition, orderedNonWaste, semanticReceipt } from '../scripts/waste-consolidation-experiment.mjs';
import { createWorld, stepWorld, snapshot } from '../.sim-test/world.js';
import { worldFixtures, rate } from '../scripts/profile-water-turnover.mjs';

const A='waste-water:10',B='waste-water:2',C='waste-water:3',D='waste-water:4';
const owners=[A,B,C,D];
const bind=s=>({...s,trustedPairedAuthority:true});
const attach=s=>WasteMaintenance.initialize(bind(s));
const capture=(s,m)=>({inventory:s.inventory.snapshot(),consumption:s.consumption.snapshot(),cursor:m.snapshot()});
const req=(s,tick,eligibleOwners=owners,extra={})=>({
 boundary:{phase:'ready',tick,completedTick:tick,expectedInventoryRevision:s.inventory.revision},
 eligibleOwners,protectedSampleIds:[],maxOwners:2,maxPairs:3,maxPairsPerOwner:2,...extra});
const observe=(s,m,q)=>{
 const before=capture(s,m),r=m.run(q),after=capture(s,m);
 const result=verifyMaintenanceBoundary(before,after,q,r);
 assert.equal(result.combinations,r.combinations);
 for(const id of r.retiredIds)assert.equal(s.inventory.get(id),undefined);
 for(const id of r.createdIds)assert.ok(s.inventory.get(id));
 for(const owner of q.eligibleOwners)assert.deepEqual(s.inventory.forOwner(owner),after.inventory.samples.filter(x=>x.ownerId===owner));
 return r;
};
function reject(s,m,q,pattern){
 const before=capture(s,m);assert.throws(()=>m.run(q),pattern);assert.deepEqual(capture(s,m),before);
}
const fragments=(owner,n,temp=35)=>Array.from({length:n},()=>water(Q,owner,temp));
const fixture=()=>setup([...fragments(A,10),...fragments(B,8),...fragments(C,2),...fragments(D,4,10)],
 [body()],[reg(2,123457,A)],owners);

test('round-robin budgets are deterministic with owner-list permutation, noops and churn',()=>{
 const a=fixture(),b=clonePair(a),ma=attach(a),mb=attach(b);
 const visited=[];
 for(let t=1;t<=16;t++){
  const x=observe(a,ma,req(a,t,[D,B,A,C])),y=observe(b,mb,req(b,t,[C,A,D,B]));
  assert.deepEqual(x,y);assert.deepEqual(capture(a,ma),capture(b,mb));
  assert.ok(x.attempts.length<=2&&x.combinations<=3);
  visited.push(...x.attempts.map(x=>x.ownerId));
 }
 assert.deepEqual(visited.slice(0,4),owners);
 assert.equal(a.inventory.snapshot().samples.length,4);
 const before=a.inventory.snapshot(),r=observe(a,ma,req(a,17,[]));
 assert.equal(r.status,'noop');assert.deepEqual(a.inventory.snapshot(),before);
 reject(a,ma,req(a,9,[]),/Replayed/);
 const one=observe(a,ma,req(a,18,[A,C],{maxOwners:1}));
 const two=observe(a,ma,req(a,19,[A,C],{maxOwners:1}));
 assert.notEqual(one.attempts[0].ownerId,two.attempts[0].ownerId);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.attempts)&&Object.isFrozen(r.cursorAfter));
});

test('preflight rejects untrusted, invalid, unregistered and replayed inputs without publication',()=>{
 const s=fixture(),m=attach(s);
 assert.throws(()=>WasteMaintenance.initialize(s),/trusted/);
 for(const owner of ['body-water:2','hub:1','digestive-food:2','waste-water:99','waste-water:010'])reject(s,m,req(s,1,[owner]),/Unregistered/);
 reject(s,m,req(s,1,[A,A]),/Duplicate/);
 for(const extra of [{maxOwners:0},{maxPairs:257},{maxPairsPerOwner:4},{protectedSampleIds:undefined},
  {protectedSampleIds:[1,1]},{protectedSampleIds:[9999]},{protectedSampleIds:[0]}])reject(s,m,req(s,1,owners,extra));
 for(const boundary of [{phase:'failed',tick:1,completedTick:0,expectedInventoryRevision:0},
  {phase:'ready',tick:1,completedTick:0,expectedInventoryRevision:0},
  {phase:'ready',tick:1,completedTick:1,expectedInventoryRevision:1}])reject(s,m,req(s,1,owners,{boundary}));
 const other=fixture();other.inventory.transact(other.inventory.revision,[{kind:'combine',a:1,b:2}]);
 const mismatched=WasteMaintenance.initialize({inventory:other.inventory,consumption:s.consumption,trustedPairedAuthority:true});
 assert.throws(()=>mismatched.run(req(other,1)),/Unpaired/);
 const protectedId=s.inventory.forOwner(A)[0].sampleId,old=s.inventory.get(protectedId);
 const r=observe(s,m,req(s,1,[A],{protectedSampleIds:[protectedId],maxOwners:1}));
 assert.equal(r.status,'committed');assert.deepEqual(s.inventory.get(protectedId),old);
 reject(s,m,req(s,1,[A]),/Replayed/);
 reject(s,m,req(s,2,[A],{protectedSampleIds:[r.retiredIds[0]]}),/retired/);
});

test('partial failure preserves committed prefix, advances failed owner cursor and prevents replay',()=>{
 const s=setup([...fragments(A,2),...fragments(B,4),...fragments(C,2)],[body()],[reg(2,123457,A)],[A,B,C],Number.MAX_SAFE_INTEGER-2);
 const m=attach(s),q=req(s,1,[A,B,C],{maxOwners:3,maxPairs:4,maxPairsPerOwner:2});
 // First one-pair batch commits; second requires two IDs but only one remains.
 const r=observe(s,m,q);
 assert.equal(r.status,'partial-failure');assert.deepEqual(r.attempts.map(a=>a.status),['committed','failed']);
 assert.equal(r.combinations,1);assert.equal(s.inventory.revision,1);
 assert.equal(s.inventory.forOwner(B).length,4);assert.equal(s.inventory.forOwner(C).length,2);
 assert.equal(m.snapshot().lastOwnerId,B);
 reject(s,m,req(s,1,[A,B,C]),/Replayed/);
 const copy=clonePair(s),restored=WasteMaintenance.restore(bind(copy),JSON.parse(JSON.stringify(m.snapshot())));
 const x=observe(s,m,req(s,2,[A,B,C],{maxOwners:1})),y=observe(copy,restored,req(copy,2,[A,B,C],{maxOwners:1}));
 assert.deepEqual(x,y);assert.equal(x.status,'committed');assert.equal(x.attempts[0].ownerId,C);
 assert.deepEqual(capture(s,m),capture(copy,restored));
 const fail=observe(s,m,req(s,3,[B],{maxOwners:1,maxPairs:1,maxPairsPerOwner:1}));
 assert.equal(fail.status,'failed');assert.equal(fail.revisionBefore,fail.revisionAfter);
});

test('actual rejected combine is recorded, no-op protected and incompatible temperatures remain',()=>{
 const s=setup([...fragments(A,2),...fragments(B,2),water(Q,A,35+32*Number.EPSILON)],
 [body()],[reg(2,123457,A)],[A,B]),m=attach(s);
 const transact=s.inventory.transact;
 s.inventory.transact=()=>{throw new RangeError('injected transaction rejection');};
 try{const r=observe(s,m,req(s,1,[A,B]));assert.equal(r.status,'failed');assert.equal(r.attempts.length,1);}
 finally{delete s.inventory.transact;}
 assert.equal(s.inventory.transact,transact);
 const r=observe(s,m,req(s,2,[A],{protectedSampleIds:[1]}));assert.equal(r.status,'noop');
 const next=observe(s,m,req(s,3,[A]));assert.deepEqual(next.retiredIds,[1,2]);
 assert.equal(s.inventory.forOwner(A).length,2);assert.equal(s.inventory.get(5).temperatureC,35+32*Number.EPSILON);
});

test('nutrition, drinking, turnover carry and actual subsequent transfer ordering survive compaction',()=>{
 const s={inventory:PhysicalInventory.initialize([
  water(.25,'body-water:2',35),water(.5,'hub:1',12),water(.5,'hub:1',42),
  ...fragments(A,6),...fragments(A,2,42),
  {ownerId:'deposit:5',materialId:'sucrose',phase:'solid',massKg:.375,temperatureC:25},
  {ownerId:'structure:9',materialId:'wood',phase:'solid',massKg:2,temperatureC:30}])};
 s.consumption=PhysicalConsumption.initialize(s.inventory,['hub:1'],[body()],
  {wasteOwners:[A],individuals:[reg(2,123457,A)]},
  {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:[{agentId:2,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2}]});
 const drink=(x,sequence)=>x.consumption.drink({kind:'drink',materialId:'water',phase:'liquid',agentId:2,sourceOwnerId:'hub:1',
  massKg:.125,sequence,expectedInventoryRevision:x.inventory.revision});
 const feed=(x,sequence)=>x.consumption.feed({kind:'feed',foodProfileId:F.id,agentId:2,sourceOwnerId:'deposit:5',
  massKg:.125,sequence,expectedInventoryRevision:x.inventory.revision});
 const loss=(x,startMs,endMs)=>x.consumption.advanceWaterTurnover({agentId:2,startMs,endMs,expectedInventoryRevision:x.inventory.revision});
 drink(s,1);feed(s,1);loss(s,0,1000);
 assert.ok(s.consumption.getWaterTurnover(2).carryNumerator>0);
 const copy=clonePair(s),m=attach(s),before=capture(s,m);
 const r=observe(s,m,req(s,1,[A],{maxPairs:8,maxPairsPerOwner:8}));
 assert.equal(r.combinations,4);
 assert.deepEqual(s.consumption.snapshot(),{...before.consumption,inventoryRevision:s.inventory.revision});
 assert.deepEqual(s.inventory.snapshot().samples.filter(x=>x.ownerId!==A),before.inventory.samples.filter(x=>x.ownerId!==A));
 for(const fn of [x=>drink(x,2),x=>feed(x,2),x=>loss(x,1000,H+1000)]){
  const a=s.inventory.snapshot(),b=copy.inventory.snapshot(),x=fn(s),y=fn(copy);
  assert.deepEqual(semanticReceipt(x,a),semanticReceipt(y,b));
 }
 assert.deepEqual(semanticConsumption(s.consumption),semanticConsumption(copy.consumption));
 assert.deepEqual(orderedNonWaste(s.inventory.snapshot()),orderedNonWaste(copy.inventory.snapshot()));
 assert.deepEqual(partition(s.inventory.snapshot()),partition(copy.inventory.snapshot()));
 assert.equal(s.consumption.getBody(2).lastSequence,2);assert.equal(s.consumption.getNutrition(2).lastFeedingSequence,2);
 const restored=clonePair(s),scheduler=WasteMaintenance.restore(bind(restored),JSON.parse(JSON.stringify(m.snapshot())));
 assert.deepEqual(observe(s,m,req(s,2,[A])),observe(restored,scheduler,req(restored,2,[A])));
 assert.deepEqual(capture(s,m),capture(restored,scheduler));
});

test('independent verifier rejects corrupted counts, lineage, schedule, biological state and missing physical changes',()=>{
 const s=fixture(),m=attach(s),q=req(s,1,owners),before=capture(s,m),r=m.run(q),after=capture(s,m);
 verifyMaintenanceBoundary(before,after,q,r);
 for(const mutate of [x=>x.combinations++,x=>x.retiredIds.pop(),x=>x.attempts[0].consolidation.lineage[0].resultMassKg+=Q,
  x=>x.attempts[0].ownerId=B,x=>x.cursorAfter.lastOwnerId=D]){
  const bad=JSON.parse(JSON.stringify(r));mutate(bad);assert.throws(()=>verifyMaintenanceBoundary(before,after,q,bad));
 }
 const bad=JSON.parse(JSON.stringify(after));bad.consumption.bodies[0].physiology.thirst=0;
 assert.throws(()=>verifyMaintenanceBoundary(before,bad,q,r),/physiology/);
 assert.throws(()=>verifyMaintenanceBoundary(before,{...after,inventory:before.inventory},q,r));
});

test('completed World harness preserves ordered non-waste material and biological state',()=>{
 const f=worldFixtures.find(x=>x.label==='repeated'),a=createWorld(42,{...f.options,waterTurnover:rate}),
 b=createWorld(42,{...f.options,waterTurnover:rate});
 const s={inventory:b.physicalInventory,consumption:b.consumption},m=attach(s);
 let pairs=0;
 for(let t=1;t<=f.ticks;t++){
  stepWorld(a);stepWorld(b);
  const before=b.history.query({});
  const eligible=s.consumption.snapshot().waterTurnover.wasteOwners;
  const r=observe(s,m,req(s,t,eligible,{boundary:{...b.enhancedTick,tick:b.tick,expectedInventoryRevision:s.inventory.revision},maxOwners:4,maxPairs:16,maxPairsPerOwner:4}));
  pairs+=r.combinations;assert.deepEqual(b.history.query({}),before);
  assert.deepEqual(semanticConsumption(a.consumption),semanticConsumption(b.consumption));
  assert.deepEqual(orderedNonWaste(a.physicalInventory.snapshot()),orderedNonWaste(b.physicalInventory.snapshot()));
  assert.deepEqual(partition(a.physicalInventory.snapshot()),partition(b.physicalInventory.snapshot()));
  assert.deepEqual(a.agents.map(x=>[x.id,x.x,x.y,x.biology,x.adaptiveState,x.lastOutcome.kind]),
   b.agents.map(x=>[x.id,x.x,x.y,x.biology,x.adaptiveState,x.lastOutcome.kind]));
 }
 assert.equal(pairs,3);assert.notEqual(snapshot(a),snapshot(b));
 assert.equal(b.physicalInventory.snapshot().samples.length,a.physicalInventory.snapshot().samples.length-3);
 assert.equal(b.consumption.getBody(b.agents[0].id).lastSequence,4);
});

import { standalone,worlds } from '../scripts/benchmark-waste-maintenance.mjs';
test('measured standalone maintenance and complete World profile',()=>{standalone();worlds();});
