import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createWorld,stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption,SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {WasteMaintenance} from '../.sim-test/inventory/maintenance/index.js';
import {setWorldWasteMaintenanceProtections} from '../.sim-test/world-waste-maintenance.js';
import {createPhysicalAudit} from '../.sim-test/diagnostics/physical-audit.js';
import {attachFeedingObserver} from '../.sim-test/diagnostics/integrated-feeding-audit.js';
import {attachSurvivalObserver} from '../.sim-test/diagnostics/survival-audit.js';
import {auditCompletedWorld} from '../scripts/integrated-maintenance-audit.mjs';
import {auditWorldSolvent,capture,expectedProvision,verifyProvision} from '../scripts/world-digestive-solvent-audit.mjs';

const cfg={version:1,digestiveCapacityNg:250000000000,absorbedCapacityNg:250000000000,totalWaterCapacityNg:500000000000,
 rateNgPerHour:62500000000,solventToFoodPermille:1000,maxTargetNg:250000000000,bodyReserveQuanta:64,maxSelections:64,fineTransport:false};
const maintenance={isolatedWaste:true,cadenceTicks:3,minFragmentsPerOwner:2,maxOwners:4,maxPairs:32,maxPairsPerOwner:8,protectedSampleIds:[]};
function make(seed=42,{water=.5,food=.25,policy=cfg,initial={hunger:0,thirst:0,fatigue:0,condition:1},...patch}={}){
 const hub=createWorld(seed).hub;
 return createWorld(seed,{agentMode:'motivated',resourceMode:'physical',biology:{initial},tickDurationSeconds:3600,
  eventCapacity:8192,perceptionRange:4,drinking:{sources:[{x:hub.x,y:hub.y,massKg:water,temperatureC:20}],doseKg:.25,bodyCapacityKg:.5,thirstReliefPerKg:1},
  feeding:{sources:[{x:hub.x,y:hub.y,materialId:F.materialId,foodProfileId:F.id,massKg:food,temperatureC:25}],biologicalProfileId:F.biologicalProfileId,
   doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:1},waterTurnover:{lossMilligramsPerHour:62500},digestiveSolvent:policy,...patch});
}
const sorted=w=>[...w.agents].sort((a,b)=>a.id-b.id);
function seedActual(w,n=2){
 for(const a of sorted(w).slice(0,n)){
  Object.assign(a,{x:w.hub.x,y:w.hub.y,energy:100,resting:false});
  assert.equal(executeAgentAction(w,a,{kind:'drink',targetId:w.waterSources[0].id,sequence:1}).drinking?.massKg,.25);
  assert.equal(executeAgentAction(w,a,{kind:'feed',targetId:w.foodSources[0].id,foodProfileId:F.id,sequence:1}).feeding?.massKg,.125);
 }
}
const digest=w=>createHash('sha256').update(snapshot(w)).digest('hex');
test('QA solvent observer syntax and actual positive maintenance with protected live lineage',()=>{
 execFileSync(process.execPath,['--check','scripts/world-digestive-solvent-audit.mjs']);
 const w=make(42,{wasteMaintenance:maintenance,thermal:true,adaptive:true,discovery:true,searchRecovery:true});seedActual(w);
 const a=auditWorldSolvent(w,4,{protectAfterFirst:setWorldWasteMaintenanceProtections});
 assert.ok(a.report.positive>0);assert.ok(a.maintenance.some(x=>x.combinations>0));assert.equal(a.report.totalNg.water,'500000000000');
 assert.equal(a.report.totalNg.sucrose,'250000000000');assert.ok(a.report.historicalRetired>0);
 console.log('GAIA_QA_WORLD_SOLVENT_MAINTENANCE',JSON.stringify(a.report));
});
test('QA longer unseeded autonomous workloads with finite resources and repeat snapshot parity',()=>{
 const scenarios=[{seed:42,water:8,food:4},{seed:31415,water:.25,food:.125},{seed:8080,water:4,food:2,policy:{...cfg,bodyReserveQuanta:0,solventToFoodPermille:1500,maxSelections:1}}];
 const reports=[];
 for(const {seed,...options} of scenarios){
  const args={...options,initial:{hunger:.85,thirst:.85,fatigue:0,condition:1},adaptive:true,discovery:true,searchRecovery:true,wasteMaintenance:maintenance};
  const w=make(seed,args),a=auditWorldSolvent(w,60);
  assert.equal(a.report.provisionCalls,60*w.agents.length);assert.equal(a.report.failedTx,0);
  const replay=make(seed,args);for(let i=0;i<60;i++)stepWorld(replay);assert.equal(snapshot(w),snapshot(replay));
  const sources={water:w.waterSources.map(s=>s.availableKg),food:w.foodSources.map(s=>s.availableKg)};
  const row={seed,resources:options,remainingSources:sources,digest:digest(w),...a.report};reports.push(row);
  console.log('GAIA_QA_WORLD_SOLVENT_SEED',JSON.stringify(row));
 }
 console.log('GAIA_QA_WORLD_SOLVENT_AUTONOMOUS',JSON.stringify(reports));
 // Separate favorable resource-rich scenario, not a replacement for the natural spawn tests.
 // Starting positions are scenario setup only; no direct actions, decisions, seeded holdings or stock mutation.
 for(const seed of [42,8080]){
  const makeRich=()=>{const w=make(seed,{water:16,food:8,initial:{hunger:.95,thirst:.95,fatigue:0,condition:1},waterTurnover:{lossMilligramsPerHour:15625},adaptive:true,discovery:true,searchRecovery:true});
   // All individuals begin on accessible source land and choose every action autonomously.
   for(const a of w.agents){a.x=w.hub.x;a.y=w.hub.y;}return w;};
  const w=makeRich(),a=auditWorldSolvent(w,20),r=a.report,copy=makeRich();for(let i=0;i<20;i++)stepWorld(copy);
  assert.equal(snapshot(w),snapshot(copy));
  console.log('GAIA_QA_WORLD_SOLVENT_RICH',JSON.stringify({seed,initialPlacement:'hub',remainingSources:{water:w.waterSources.map(s=>s.availableKg),food:w.foodSources.map(s=>s.availableKg)},digest:digest(w),...r}));
  assert.ok(r.drinkSuccess>=2&&r.feedSuccess>=2&&r.positive>=2,'resource-rich autonomy must actually drink, feed and provision');
  assert.ok(r.combinedIndividuals>=2,'at least two individuals must autonomously commit all three physical operations');
 }

});
test('QA actual stale and later-individual staged transaction rejection preserve committed prefix',()=>{
 for(const failure of ['stale','later-transaction','event']){
  const w=make();seedActual(w);const a=auditWorldSolvent(w,1,{failure}),ids=sorted(w).map(x=>x.id);
  assert.equal(a.report.completedTick,0);assert.equal(a.report.failure.phase,'provisioning');assert.equal(a.report.faultEvidence.length,1);
  assert.equal(a.report.faultEvidence[0].kind,failure);
  assert.equal(a.report.faultEvidence[0].message,failure==='stale'?'Stale inventory revision':failure==='event'?'QA event publication fault':'Unknown or retired sample ID: '+Number.MAX_SAFE_INTEGER);
  assert.equal(a.report.failure.agentId,failure==='later-transaction'?ids[1]:ids[0]);
  const first=sorted(w)[0];assert.equal(first.latestSolventProvisioning?.massNg,failure==='stale'?undefined:62500000000);
  if(failure==='later-transaction'){assert.equal(a.report.failedTx,1);assert.equal(first.lastOutcome.tick,1);assert.equal(w.consumption.getSolventProvisioning(ids[1]).throughMs,0);}
  if(failure==='event'){assert.equal(first.lastOutcome,undefined);assert.equal(w.consumption.getSolventProvisioning(ids[0]).throughMs,3600000);}
  console.log('GAIA_QA_WORLD_SOLVENT_FAILURE',JSON.stringify({failure,...a.report}));
 }
});
test('QA real second maintenance transaction rejection preserves first batch and completed tick',()=>{
 const w=make(42,{wasteMaintenance:maintenance});seedActual(w);
 const a=auditWorldSolvent(w,3,{failure:'maintenance'});
 assert.equal(a.report.completedTick,3);assert.equal(a.report.failure.phase,'maintenance');assert.equal(a.report.failedTx,1);assert.equal(a.report.faultEvidence[0].message,'Unknown or retired sample ID: '+Number.MAX_SAFE_INTEGER);
 assert.equal(a.maintenance.at(-1).status,'partial-failure');assert.ok(a.maintenance.at(-1).combinations>0);
 console.log('GAIA_QA_WORLD_SOLVENT_MAINTENANCE_FAILURE',JSON.stringify(a.report));
});
test('QA fractional turnover carry and aggregate retained-water headroom, no artificial relief',()=>{
 const w=make(42,{water:1,food:.5,policy:{...cfg,bodyReserveQuanta:0,rateNgPerHour:500000000000},waterTurnover:{lossMilligramsPerHour:1}});
 seedActual(w,1);const a=sorted(w)[0];Object.assign(a,{x:w.hub.x,y:w.hub.y,energy:100,resting:false});
 assert.ok(executeAgentAction(w,a,{kind:'drink',targetId:w.waterSources[0].id,sequence:2}).drinking);
 const v=auditWorldSolvent(w,1),first=v.calls.find(x=>x.id===a.id&&x.kind==='provisionDigestiveSolvent');
 assert.ok(first.evidence.carryNumerator>0);assert.equal(first.evidence.reserveQuanta,1);assert.ok(first.receipt.massNg>0);
 assert.equal(individualDrinking(w,a).freeCapacityKg,0);
 const before=capture(w.physicalInventory,w.consumption);
 Object.assign(a,{x:w.hub.x,y:w.hub.y,energy:100,resting:false});
 assert.equal(executeAgentAction(w,a,{kind:'drink',targetId:w.waterSources[0].id,sequence:3}).status,'failed');
 assert.deepEqual(capture(w.physicalInventory,w.consumption),before);
 console.log('GAIA_QA_WORLD_SOLVENT_CARRY',JSON.stringify({first:first.evidence,...v.report}));
});
test('QA genuine allocator exhaustion on detached paired authority at actual World provisioning boundary',()=>{
 const w=make();seedActual(w);const c=w.consumption,inv=w.physicalInventory,fn=c.provisionDigestiveSolvent;let checked=false;
 c.provisionDigestiveSolvent=function(q){
  if(!checked&&q.selections.length){
   checked=true;const live=capture(inv,c);
   const detached=PhysicalInventory.restore({...live.inventory,nextSampleId:Number.MAX_SAFE_INTEGER});
   const copy=PhysicalConsumption.restore(detached,live.consumption);
   const before=capture(detached,copy),originals=detached.snapshot().samples;
   assert.throws(()=>copy.provisionDigestiveSolvent(q),{name:'RangeError',message:'Invalid inventory integer'});assert.deepEqual(capture(detached,copy),before);
   for(const x of originals)assert.equal(detached.get(x.sampleId),x);
   const ordinary=PhysicalInventory.restore(live.inventory),authority=PhysicalConsumption.restore(ordinary,live.consumption);
   const r=authority.provisionDigestiveSolvent(q);verifyProvision(live,capture(ordinary,authority),q,r,cfg);
   const real=fn.call(this,q);assert.deepEqual(real,r);assert.deepEqual(ordinary.snapshot(),inv.snapshot());assert.deepEqual(authority.snapshot(),c.snapshot());
   const after=capture(ordinary,authority);assert.throws(()=>authority.provisionDigestiveSolvent(q),{name:'RangeError',message:'Duplicate or noncontiguous provisioning interval'});assert.deepEqual(capture(ordinary,authority),after);return real;
  }return fn.call(this,q);
 };
 try{stepWorld(w);}finally{delete c.provisionDigestiveSolvent;}
 assert.ok(checked);
 console.log('GAIA_QA_WORLD_SOLVENT_ALLOCATOR',JSON.stringify({checked,revision:inv.revision,cursor:inv.nextSampleId}));
});
test('QA disabled snapshot parity and legacy observer rejection before installation',()=>{
 const w=make(42,{wasteMaintenance:maintenance}),inv=w.physicalInventory,c=w.consumption;
 const refs=()=>[inv.transact,c.drink,c.feed,c.advanceWaterTurnover,c.provisionDigestiveSolvent,c.advanceIndividual,WasteMaintenance.prototype.run,w.history.append];
 const original=refs(),b=snapshot(w);
 for(const f of [()=>createPhysicalAudit(w),()=>attachFeedingObserver(w),()=>attachSurvivalObserver(w),()=>auditCompletedWorld(w,1)]){
  assert.throws(f,/solvent/);assert.deepEqual(refs(),original);assert.equal(snapshot(w),b);
 }
 // Build omitted option from identical scenario using explicit options, not a rewritten snapshot.
 const opts={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:0,fatigue:0,condition:1}},tickDurationSeconds:3600,
  eventCapacity:8192,perceptionRange:4,drinking:w.drinking,feeding:w.feeding,waterTurnover:{lossMilligramsPerHour:62500}};
 const off=createWorld(42,{...opts,digestiveSolvent:false}),omitted=createWorld(42,opts);
 assert.equal(snapshot(off),snapshot(omitted));for(let i=0;i<10;i++){stepWorld(off);stepWorld(omitted);}assert.equal(snapshot(off),snapshot(omitted));
});
