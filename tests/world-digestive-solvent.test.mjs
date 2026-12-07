import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createWorld,stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {attachFeedingObserver} from '../.sim-test/diagnostics/integrated-feeding-audit.js';
import {attachSurvivalObserver} from '../.sim-test/diagnostics/survival-audit.js';
const cfg={version:1,digestiveCapacityNg:250000000000,absorbedCapacityNg:250000000000,
 totalWaterCapacityNg:500000000000,rateNgPerHour:62500000000,solventToFoodPermille:1000,
 maxTargetNg:250000000000,bodyReserveQuanta:64,maxSelections:64,fineTransport:false};
const base={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:0,fatigue:0,condition:1}},
 tickDurationSeconds:3600,eventCapacity:4096,perceptionRange:2,
 drinking:{sources:[{x:27,y:16,massKg:.5,temperatureC:20}],doseKg:.25,bodyCapacityKg:.5,thirstReliefPerKg:1},
 feeding:{sources:[{x:27,y:16,materialId:F.materialId,foodProfileId:F.id,massKg:.25,temperatureC:25}],
 biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:1},
 waterTurnover:{lossMilligramsPerHour:62500}};
const make=(o={})=>createWorld(42,{...base,digestiveSolvent:cfg,...o});
const pair=w=>({inventory:w.physicalInventory.snapshot(),consumption:w.consumption.snapshot()});
const sorted=w=>[...w.agents].sort((a,b)=>a.id-b.id);
function seedActual(w){
 for(const a of sorted(w).slice(0,2)){
  Object.assign(a,{x:27,y:16,energy:100,resting:false});
  assert.equal(executeAgentAction(w,a,{kind:'drink',targetId:w.waterSources[0].id,sequence:1}).drinking?.massKg,.25);
  assert.equal(executeAgentAction(w,a,{kind:'feed',targetId:w.foodSources[0].id,foodProfileId:F.id,sequence:1}).feeding?.massKg,.125);
 }
}
const ng=s=>BigInt(s.massKg*1024)*976562500n;
const total=(samples,material)=>samples.filter(s=>s.materialId===material).reduce((n,s)=>n+ng(s),0n);
function verifyAdjacent(before,after,q,r){
 assert.equal(q.expectedInventoryRevision,before.inventory.revision);
 assert.equal(r.agentId,q.agentId);assert.equal(r.startMs,q.startMs);assert.equal(r.endMs,q.endMs);
 const expected=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
 let next=before.inventory.nextSampleId,moved=0n;
 for(const [i,sel] of q.selections.entries()){
  const s=expected.get(sel.sampleId),m=r.movements[i];
  assert.equal(s.ownerId,'body-water:'+q.agentId);assert.equal(s.materialId,'water');assert.equal(s.phase,'liquid');
  assert.equal(m.sampleId,s.sampleId);assert.equal(m.massKg,sel.massKg);
  assert.equal(m.temperatureC,s.temperatureC);assert.equal(m.beforeMassKg,s.massKg);
  const remaining=s.massKg-sel.massKg;assert.equal(m.remainingMassKg,remaining);
  const id=remaining>0?next++:s.sampleId;
  if(remaining>0)expected.set(s.sampleId,{...s,massKg:remaining});
  assert.equal(m.transferredSampleId,id);
  expected.set(id,{...s,sampleId:id,ownerId:r.destinationOwnerId,massKg:sel.massKg});
  moved+=ng({massKg:sel.massKg});
 }
 assert.equal(r.movements.length,q.selections.length);assert.equal(BigInt(r.massNg),moved);
 assert.deepEqual(after.inventory.samples,[...expected.values()].sort((a,b)=>a.sampleId-b.sampleId));
 assert.equal(after.inventory.nextSampleId,next);
 const revision=before.inventory.revision+(moved>0n?1:0);
 assert.equal(r.inventoryRevision,revision);assert.equal(after.inventory.revision,revision);
 assert.equal(r.status,moved>0n?'committed':'no-op');assert.equal(r.inventoryReceipt===null,moved===0n);
 assert.deepEqual(after.consumption,{...before.consumption,inventoryRevision:revision,
  solventProvisioning:{...before.consumption.solventProvisioning,
   individuals:before.consumption.solventProvisioning.individuals.map(a=>a.agentId===q.agentId?{...a,throughMs:q.endMs}:a)}});
 for(const material of ['water','sucrose'])assert.equal(total(before.inventory.samples,material),total(after.inventory.samples,material));
 const energy=s=>s.reduce((n,x)=>n+sensibleEnergyJ(x),0);
 const e=energy(before.inventory.samples);assert.ok(Math.abs(e-energy(after.inventory.samples))<=1e-12*Math.max(1,Math.abs(e)));
}
test('opt-in and exact disabled compatibility',()=>{
 const a=make({digestiveSolvent:false}),b=createWorld(42,base),w=make();
 assert.equal(snapshot(a),snapshot(b));assert.deepEqual(a.physicalInventory.snapshot(),w.physicalInventory.snapshot());
 assert.equal(w.consumption.snapshot().solventProvisioning.individuals.length,w.agents.length);
 assert.ok(Object.isFrozen(w.digestiveSolvent));
 for(const patch of [{fineTransport:true},{version:2},{maxSelections:0},{bodyReserveQuanta:-1},{rateNgPerHour:Infinity},{digestiveCapacityNg:1e15},{totalWaterCapacityNg:1}])
  assert.throws(()=>make({digestiveSolvent:{...cfg,...patch}}));
 for(const patch of [{feeding:false},{drinking:false},{waterTurnover:false},{biology:false}])assert.throws(()=>make(patch));
 assert.throws(()=>attachFeedingObserver(w),/solvent/);assert.throws(()=>attachSurvivalObserver(w),/solvent/);
 stepWorld(a);stepWorld(b);assert.equal(snapshot(a),snapshot(b));
});
test('actual multi-individual adjacent conservation and stable stage order',()=>{
 const w=make();seedActual(w);const c=w.consumption,initial=pair(w),trace=[];
 const turnover=c.advanceWaterTurnover,provision=c.provisionDigestiveSolvent,biology=c.advanceIndividual;
 c.advanceWaterTurnover=function(q){assert.equal(w.enhancedTick.phase,'turnover');
  assert.ok(w.agents.every(a=>a.observation?.tick===w.tick));
  trace.push([w.tick,q.agentId,'turnover']);return turnover.call(this,q);};
 c.provisionDigestiveSolvent=function(q){assert.equal(w.enhancedTick.phase,'provisioning');
  assert.equal(c.getWaterTurnover(q.agentId).throughMs,q.endMs);
  trace.push([w.tick,q.agentId,'provisioning']);
  const before=pair(w),r=provision.call(this,q);verifyAdjacent(before,pair(w),q,r);return r;};
 c.advanceIndividual=function(id,...args){assert.equal(w.enhancedTick.phase,'biology');trace.push([w.tick,id,'biology']);
  assert.equal(c.getSolventProvisioning(id).throughMs,w.tick*3600000);return biology.call(this,id,...args);};
 for(let i=0;i<3;i++)stepWorld(w);
 assert.deepEqual(trace,[1,2,3].flatMap(t=>sorted(w).flatMap(a=>['turnover','provisioning','biology'].map(stage=>[t,a.id,stage]))));
 for(const a of sorted(w).slice(0,2)){
  assert.deepEqual(c.retainedWaterBalances(a.id),{bodyNg:0,digestiveNg:62500000000,absorbedNg:0,totalNg:62500000000});
  assert.equal(c.wasteMassKg('waste-water:'+a.id),.1875);
 }
 for(const material of ['water','sucrose'])assert.equal(total(initial.inventory.samples,material),total(pair(w).inventory.samples,material));
 assert.equal(w.history.query({kind:'biology.solvent_provisioned'}).length,2);
 assert.ok(w.agents.every(a=>a.latestSolventProvisioning.status==='no-op'&&a.lastOutcome.solventProvisioning===a.latestSolventProvisioning));
 console.log('GAIA_WORLD_SOLVENT_CONSERVATION',JSON.stringify({waterKg:.5,wasteKg:.375,digestiveKg:.125,sucroseKg:.25,calls:trace.length/3,positive:2,revision:w.physicalInventory.revision,snapshotBytes:Buffer.byteLength(snapshot(w))}));
});
test('aggregate headroom does not treat internal movement as new drinking capacity',()=>{
 const w=make({drinking:{...base.drinking,sources:[{x:27,y:16,massKg:1,temperatureC:20}]},
  waterTurnover:{lossMilligramsPerHour:0},digestiveSolvent:{...cfg,bodyReserveQuanta:0}});
 const a=sorted(w)[0];Object.assign(a,{x:27,y:16,energy:100,resting:false});
 for(let sequence=1;sequence<=2;sequence++)assert.ok(executeAgentAction(w,a,{kind:'drink',targetId:w.waterSources[0].id,sequence}).drinking);
 assert.ok(executeAgentAction(w,a,{kind:'feed',targetId:w.foodSources[0].id,foodProfileId:F.id,sequence:1}).feeding);
 stepWorld(w);assert.ok(w.consumption.reservoirMassKg(a.id)<.5);
 assert.equal(individualDrinking(w,a).freeCapacityKg,0);
 Object.assign(a,{x:27,y:16,energy:100,resting:false});
 const before=pair(w);
 assert.equal(executeAgentAction(w,a,{kind:'drink',targetId:w.waterSources[0].id,sequence:3}).status,'failed');
 assert.deepEqual(pair(w),before);
});
test('later stage failure preserves earlier positive prefix and prohibits replay',()=>{
 const w=make();seedActual(w);const c=w.consumption,ids=sorted(w).map(a=>a.id),fn=c.provisionDigestiveSolvent;
 c.provisionDigestiveSolvent=function(q){if(q.agentId===ids[1])throw Error('injected stage rejection');return fn.call(this,q);};
 assert.throws(()=>stepWorld(w),/injected/);
 assert.equal(w.enhancedTick.completedTick,0);assert.equal(w.enhancedTick.phase,'failed');
 assert.deepEqual(w.enhancedTick.failure,{tick:1,phase:'provisioning',agentId:ids[1]});
 assert.equal(sorted(w)[0].latestSolventProvisioning.massNg,62500000000);
 assert.equal(c.getSolventProvisioning(ids[1]).throughMs,0);
 const before=pair(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,sorted(w)[0],{kind:'idle'}));
 assert.deepEqual(pair(w),before);
});
test('postcommit publication failure preserves actual receipt before biology',()=>{
 const w=make();seedActual(w);const a=sorted(w)[0],append=w.history.append;
 w.history.append=function(e){if(e.kind==='biology.solvent_provisioned')throw Error('publication failed');return append.call(this,e);};
 assert.throws(()=>stepWorld(w),/publication failed/);
 assert.equal(w.enhancedTick.failure.phase,'provisioning');
 assert.equal(a.latestSolventProvisioning.massNg,62500000000);
 assert.equal(w.consumption.getSolventProvisioning(a.id).throughMs,3600000);assert.equal(a.lastOutcome,undefined);
});
test('repeat snapshots and diagnostic performance cost',()=>{
 const results=[];
 for(const enabled of [false,cfg,cfg]){
  const w=make({digestiveSolvent:enabled});seedActual(w);const start=performance.now();
  for(let i=0;i<5;i++)stepWorld(w);
  results.push({enabled:!!enabled,ms:performance.now()-start,bytes:Buffer.byteLength(snapshot(w)),revision:w.physicalInventory.revision,
   fragments:w.physicalInventory.snapshot().samples.length,snapshot:snapshot(w)});
 }
 assert.equal(results[1].snapshot,results[2].snapshot);
 console.log('GAIA_WORLD_SOLVENT_COST',JSON.stringify(results.map(({snapshot,...r})=>r)));
});
