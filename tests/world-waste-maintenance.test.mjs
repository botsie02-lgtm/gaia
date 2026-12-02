import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {createWorld,stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {WasteMaintenance} from '../.sim-test/inventory/maintenance/index.js';
import {verifyMaintenanceBoundary} from '../.sim-test/inventory/maintenance/verify.js';
import {setWorldWasteMaintenanceProtections,runWorldWasteMaintenance} from '../.sim-test/world-waste-maintenance.js';
import {thermalContacts} from '../.sim-test/environment/index.js';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {partition,orderedNonWaste,semanticConsumption} from '../scripts/waste-consolidation-experiment.mjs';
import {createPhysicalAudit} from '../.sim-test/diagnostics/physical-audit.js';
import {runDiagnosticSession} from '../.sim-test/diagnostics/index.js';
import {runMotivatedAudit} from '../.sim-test/diagnostics/motivated-audit.js';
import {auditDrinkingWorld,runDrinkingAudit} from '../.sim-test/diagnostics/drinking-audit.js';
import {auditSurvivalWorld,attachSurvivalObserver,runSurvivalAudit} from '../.sim-test/diagnostics/survival-audit.js';
import {auditFeedingWorld,attachFeedingObserver,runIntegratedFeeding,feedingRegistry} from '../.sim-test/diagnostics/integrated-feeding-audit.js';
import {captureNutrition,auditFeedingBoundary,auditNutritionDrink,auditNutritionTurnover,auditNutritionTime} from '../.sim-test/diagnostics/nutrition-audit.js';

const cfg=Object.freeze({isolatedWaste:true,cadenceTicks:4,minFragmentsPerOwner:4,maxOwners:4,maxPairs:32,maxPairsPerOwner:8,protectedSampleIds:[]});
const base={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:.95,fatigue:0,condition:1}},
 perceptionRange:2,memoryCapacity:32,tickDurationSeconds:60,eventCapacity:4096,
 drinking:{sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6},
 waterTurnover:{lossMilligramsPerHour:500000},thermal:true};
const feeding={sources:[{x:27,y:16,materialId:F.materialId,foodProfileId:F.id,massKg:8,temperatureC:25}],
 biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:6.4};
const mixed={...base,feeding,biology:{initial:{hunger:.95,thirst:.95,fatigue:0,condition:1}},adaptive:true,discovery:true,searchRecovery:true};
const make=(options={},maintenance=cfg)=>createWorld(42,{...base,...options,wasteMaintenance:maintenance});
const capture=w=>({inventory:w.physicalInventory.snapshot(),consumption:w.consumption.snapshot(),cursor:w.wasteMaintenanceState.cursor});
const hash=x=>createHash('sha256').update(x).digest('hex');
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
function totals(s){
 const mass={};let energy=0,correction=0;
 for(const v of s.samples){mass[v.materialId]=(mass[v.materialId]??0)+v.massKg;
  const y=sensibleEnergyJ(v)-correction,next=energy+y;correction=(next-energy)-y;energy=next;}
 return {mass,energy};
}
function energyCheck(w,initial){
 const end=totals(w.physicalInventory.snapshot());assert.deepEqual(end.mass,initial.mass);
 const err=Math.abs(end.energy-initial.energy);assert.ok(err<=1e-12*initial.energy);return err;
}
function normalizeReceipt(r){
 if(!r)return r;
 const {inventoryRevision,movements,...fields}=r;
 return {...fields,movements:movements.map(m=>({massKg:m.massKg,whole:m.sourceSampleId===m.transferredSampleId}))};
}
function semantic(w){
 const inv=w.physicalInventory.snapshot();
 return {tick:w.tick,randomState:w.randomState,nextEntityId:w.nextEntityId,stats:w.stats,inventory:w.inventory,
  partition:partition(inv),orderedNonWaste:orderedNonWaste(inv),consumption:semanticConsumption(w.consumption),
  agents:w.agents.map(a=>{const {lastOutcome,...other}=a;return {...other,lastOutcome:lastOutcome?{...lastOutcome,
   ...(lastOutcome.drinking?{drinking:normalizeReceipt(lastOutcome.drinking)}:{}),
   ...(lastOutcome.feeding?{feeding:normalizeReceipt(lastOutcome.feeding)}:{}),
   ...(lastOutcome.waterTurnover?{waterTurnover:normalizeReceipt(lastOutcome.waterTurnover)}:{})}:undefined};}),
  deposits:w.deposits,structures:w.structures,
  history:w.history.query().filter(e=>e.kind!=='inventory.waste_maintenance').map(e=>[e.tick,e.kind,e.actorId,e.targetId,
   e.details?.massKg,e.details?.sequence,e.details?.thirstRelief,e.details?.hungerRelief])};
}
function observeScheduler(w,{audit=false,blockReentry=false}={}){
 const orig=WasteMaintenance.prototype.run;
 const result={calls:0,combines:0,batches:0,visits:0,noops:0,schedulerMs:0,verificationMs:0,maxEnergyErrorJ:0,receipts:[]};
 WasteMaintenance.prototype.run=function(q){
  assert.equal(w.enhancedTick.phase,'maintenance');assert.equal(w.enhancedTick.completedTick,w.tick);
  assert.equal(w.enhancedTick.agentId,null);assert.equal(q.boundary.tick,w.tick);
  assert.ok(w.agents.every(a=>a.lastOutcome?.tick===w.tick&&!a.adaptiveState?.pending&&!a.recoveryState?.pending));
  assert.equal(q.boundary.expectedInventoryRevision,w.physicalInventory.revision);
  if(blockReentry){assert.throws(()=>stepWorld(w),/boundary/);assert.throws(()=>executeAgentAction(w,w.agents[0],{kind:'idle'}),/maintenance/);}
  const before=audit?capture(w):null;
  const t=performance.now(),r=orig.call(this,q);result.schedulerMs+=performance.now()-t;
  if(audit){const t=performance.now(),v=verifyMaintenanceBoundary(before,capture(w),q,r);result.verificationMs+=performance.now()-t;
   result.maxEnergyErrorJ=Math.max(result.maxEnergyErrorJ,Math.abs(v.energyErrorJ));
   assert.equal(v.combinations,r.combinations);assert.equal(v.status,r.status);
   for(const id of r.retiredIds)assert.equal(w.physicalInventory.get(id),undefined);
   for(const id of r.createdIds)assert.ok(w.physicalInventory.get(id));
   for(const owner of q.eligibleOwners)assert.deepEqual(w.physicalInventory.forOwner(owner),w.physicalInventory.snapshot().samples.filter(s=>s.ownerId===owner));
  }
  result.calls++;result.combines+=r.combinations;result.visits+=r.attempts.length;
  result.batches+=r.attempts.filter(a=>a.status==='committed').length;result.noops+=r.attempts.filter(a=>a.status==='noop').length;
  result.receipts.push(r);return r;
 };
 return {result,detach(){WasteMaintenance.prototype.run=orig;}};
}
function attachNutrition(w){
 const c=w.consumption,registry=()=>feedingRegistry(w),capture=()=>captureNutrition(w.physicalInventory,c,registry());
 const counts={feed:0,drink:0,advanceWaterTurnover:0,advanceIndividual:0};let maxError=0;
 const audit={feed:auditFeedingBoundary,drink:auditNutritionDrink,advanceWaterTurnover:auditNutritionTurnover};
 for(const k of Object.keys(audit)){
  const orig=c[k];c[k]=function(q){
   assert.equal(w.enhancedTick.phase,k==='advanceWaterTurnover'?'turnover':'action');
   assert.equal(w.enhancedTick.agentId,q.agentId);const before=capture();let r=null,error;
   try{r=orig.call(c,q);}catch(e){error=e;}
   maxError=Math.max(maxError,Math.abs(audit[k](before,capture(),registry(),q,r).energyErrorJ??0));counts[k]++;
   if(error)throw error;return r;
  };
 }
 const advance=c.advanceIndividual,seen=new Set();
 c.advanceIndividual=function(id,seconds,activity,config){
  assert.equal(w.enhancedTick.phase,'biology');assert.equal(w.enhancedTick.agentId,id);
  const k=w.tick+':'+id;assert.ok(!seen.has(k));seen.add(k);
  const before=capture(),r=advance.call(c,id,seconds,activity,config);
  auditNutritionTime(before,capture(),registry(),id,seconds,activity,config);counts.advanceIndividual++;return r;
 };
 return {counts,maxError:()=>maxError,detach(){for(const k of Object.keys(counts))delete c[k];}};
}
function validatePublished(w,r){
 const event=w.history.query({kind:'inventory.waste_maintenance',fromTick:r.tick,toTick:r.tick});
 if(r.combinations||r.status.includes('failure')||r.status==='failed'){
  assert.equal(event.length,1);const d=event[0].details;
  assert.deepEqual(d.retiredIds,r.retiredIds);assert.deepEqual(d.createdIds,r.createdIds);
  assert.deepEqual(d.attempts,r.attempts);assert.equal(d.status,r.status);
 }else assert.equal(event.length,0);
}
function compareWorlds(options,ticks){
 const a=make(options,false),b=make(options,cfg),replay=make(options,cfg);
 const initial=totals(a.physicalInventory.snapshot());let maxErrorJ=0;
 const obs=observeScheduler(b,{audit:true,blockReentry:true}),nutrition=options.feeding?attachNutrition(b):null;
 let seen=0,oldReceipts=new Map();
 try{
  for(let t=1;t<=ticks;t++){
   stepWorld(a);stepWorld(b);
   assert.equal(b.enhancedTick.phase,'ready');assert.equal(b.enhancedTick.completedTick,t);
   // Compare per-tick outcomes, policy state, partitions and ordered non-waste
   // records. Absolute sample IDs and revision metadata intentionally differ.
   assert.deepEqual(semantic(b),semantic(a));
   maxErrorJ=Math.max(maxErrorJ,energyCheck(a,initial),energyCheck(b,initial));
   const phase=obs.result.receipts.at(-1);
   if(phase?.tick===t){validatePublished(b,phase);assert.equal(b.wasteMaintenanceState.lastReceipt,phase);}
   for(const e of b.history.query({kind:'biology.water_lost'})){
    if(oldReceipts.has(e.eventId))assert.deepEqual(e,oldReceipts.get(e.eventId));
    else oldReceipts.set(e.eventId,JSON.parse(JSON.stringify(e)));
   }
   seen+=Number(b.wasteMaintenanceState.lastCheckedTick===t);
  }
 }finally{obs.detach();nutrition?.detach();}
 for(let t=1;t<=ticks;t++)stepWorld(replay);
 assert.equal(snapshot(b),snapshot(replay));
 const m=obs.result,ai=a.physicalInventory.snapshot(),bi=b.physicalInventory.snapshot();
 assert.ok(m.combines>0);assert.equal(bi.samples.length,ai.samples.length-m.combines);
 assert.equal(bi.nextSampleId,ai.nextSampleId+m.combines);assert.equal(bi.revision,ai.revision+m.batches);
 const retired=new Set(m.receipts.flatMap(r=>r.retiredIds));
 const historical=Array.from(oldReceipts.values()).flatMap(e=>e.details.movements.map(v=>v.transferredSampleId)).filter(id=>retired.has(id));
 assert.ok(historical.length>0);for(const id of historical)assert.equal(b.physicalInventory.get(id),undefined);
 if(nutrition){assert.equal(nutrition.counts.advanceIndividual,ticks*14);assert.equal(nutrition.counts.advanceWaterTurnover,ticks*14);
  assert.ok(nutrition.counts.feed>0&&nutrition.counts.drink>0);}
 const row={ticks,checks:seen,combines:m.combines,batches:m.batches,visits:m.visits,noops:m.noops,
  historicalRetired:historical.length,samplesOff:ai.samples.length,samplesOn:bi.samples.length,revisionOff:ai.revision,revisionOn:bi.revision,
  maxErrorJ,maxBoundaryErrorJ:m.maxEnergyErrorJ,nutrition:nutrition?.counts??null,
  mass:initial.mass,offDigest:hash(snapshot(a)),onDigest:hash(snapshot(b))};
 console.log('GAIA_WORLD_MAINTENANCE_AUDIT '+JSON.stringify(row));return row;
}

test('explicit opt-in, valid isolation and budgets, disabled World shape preserved',()=>{
 for(const options of [base,mixed]){
  const a=createWorld(42,options),b=make(options,false);
  for(let i=0;i<3;i++){stepWorld(a);stepWorld(b);assert.equal(snapshot(a),snapshot(b));}
  assert.equal(b.wasteMaintenance,undefined);assert.equal(b.wasteMaintenanceState,undefined);
 }
 for(const c of [null,true,{...cfg,isolatedWaste:false},{...cfg,cadenceTicks:0},{...cfg,minFragmentsPerOwner:1},
  {...cfg,maxOwners:257},{...cfg,maxPairs:0},{...cfg,maxPairsPerOwner:33},{...cfg,protectedSampleIds:undefined},
  {...cfg,protectedSampleIds:[1,1]},{...cfg,protectedSampleIds:[Number.MAX_SAFE_INTEGER]}])assert.throws(()=>make({},c));
 assert.throws(()=>make({waterTurnover:false}),/requires physical water turnover/);
 const w=make();assert.ok(Object.isFrozen(w.wasteMaintenance));assert.ok(Object.isFrozen(w.wasteMaintenanceState));
 const before=snapshot(w);assert.throws(()=>runWorldWasteMaintenance(w),/Unauthorized/);assert.equal(snapshot(w),before);
});
test('matched thermal drinking World, independent maintenance boundaries, historical receipts and replay',()=>{
 compareWorlds(base,40);
});
test('mixed feeding/drinking recovery with thermal, independent adjacent authorities and maintenance replay',()=>{
 compareWorlds(mixed,40);
});
test('cadence threshold suppresses empty maintenance and protects live waste IDs',()=>{
 const empty=make({waterTurnover:{lossMilligramsPerHour:0}},{...cfg,cadenceTicks:1,minFragmentsPerOwner:2});
 const o=observeScheduler(empty);
 try{for(let i=0;i<6;i++)stepWorld(empty);}finally{o.detach();}
 assert.equal(o.result.calls,0);assert.equal(empty.wasteMaintenanceState.lastCheckedTick,6);
 assert.equal(empty.wasteMaintenanceState.cursor.lastTick,null);assert.equal(empty.history.query({kind:'inventory.waste_maintenance'}).length,0);
 const w=make({}, {...cfg,cadenceTicks:4,minFragmentsPerOwner:2});
 const obs=observeScheduler(w,{audit:true});
 let id,sample;
 try{
  stepWorld(w);stepWorld(w);
  sample=w.physicalInventory.snapshot().samples.find(s=>s.ownerId.startsWith('waste-water:'));assert.ok(sample);id=sample.sampleId;
  setWorldWasteMaintenanceProtections(w,[id]);const before=snapshot(w);
  assert.throws(()=>setWorldWasteMaintenanceProtections(w,[id,id]));assert.equal(snapshot(w),before);
  assert.throws(()=>setWorldWasteMaintenanceProtections(w,[Number.MAX_SAFE_INTEGER]));assert.equal(snapshot(w),before);
  stepWorld(w);assert.equal(obs.result.calls,0);assert.equal(w.wasteMaintenanceState.lastCheckedTick,null);
  for(let i=4;i<=20;i++)stepWorld(w);
  assert.ok(obs.result.combines>0);assert.deepEqual(w.physicalInventory.get(id),sample);
  assert.ok(obs.result.receipts.every(r=>r.tick%4===0&&!r.retiredIds.includes(id)));
  for(const e of thermalContacts(w))assert.ok(!e.ownerId.startsWith('waste-water:')&&e.a!==id&&e.b!==id);
  setWorldWasteMaintenanceProtections(w,[]);
  assert.deepEqual(w.wasteMaintenanceState.protectedSampleIds,[]);
 }finally{obs.detach();}
 console.log('GAIA_WORLD_MAINTENANCE_PROTECT '+JSON.stringify({protectedId:id,combines:obs.result.combines,visits:obs.result.visits,lastCheck:w.wasteMaintenanceState.lastCheckedTick}));
});
test('partial maintenance failure publishes committed prefix and fail-stops without repeating biology',()=>{
 const w=make({}, {...cfg,minFragmentsPerOwner:2});
 for(const a of w.agents)Object.assign(a,{x:27,y:16,energy:100,resting:false});
 const obs=observeScheduler(w,{audit:true}),inv=w.physicalInventory,original=inv.transact;
 let attempts=0,biology=0,losses=0,completed=0;
 const c=w.consumption,advance=c.advanceIndividual,loss=c.advanceWaterTurnover;
 c.advanceIndividual=function(...args){biology++;return advance.apply(c,args);};
 c.advanceWaterTurnover=function(...args){losses++;return loss.apply(c,args);};
 inv.transact=function(rev,ops){
  if(ops.some(x=>x.kind==='combine')){
   attempts++;if(attempts===2)throw new RangeError('injected second maintenance batch failure');
   const r=original.call(this,rev,ops);completed++;return r;
  }
  return original.call(this,rev,ops);
 };
 try{
  for(let i=0;i<3;i++)stepWorld(w);
  assert.throws(()=>stepWorld(w),/Waste maintenance failed: partial-failure/);
 }finally{delete inv.transact;delete c.advanceIndividual;delete c.advanceWaterTurnover;obs.detach();}
 assert.equal(attempts,2);assert.equal(completed,1);assert.equal(biology,56);assert.equal(losses,56);
 const r=w.wasteMaintenanceState.lastReceipt;assert.equal(r.status,'partial-failure');assert.equal(r.attempts.length,2);
 assert.equal(r.attempts[0].status,'committed');assert.equal(r.attempts[1].status,'failed');assert.ok(r.combinations>0);
 validatePublished(w,r);assert.equal(w.enhancedTick.phase,'failed');assert.equal(w.enhancedTick.failure.phase,'maintenance');
 assert.equal(w.enhancedTick.completedTick,4);assert.equal(r.cursorAfter.lastTick,4);
 assert.ok(w.agents.every(a=>a.lastOutcome.tick===4&&c.getWaterTurnover(a.id).throughMs===240000));
 const before=snapshot(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,w.agents[0],{kind:'idle'}));
 assert.throws(()=>setWorldWasteMaintenanceProtections(w,[]));assert.equal(snapshot(w),before);
 console.log('GAIA_WORLD_MAINTENANCE_FAIL '+JSON.stringify({tick:w.tick,completedTick:w.enhancedTick.completedTick,status:r.status,
  combinations:r.combinations,revisionBefore:r.revisionBefore,revisionAfter:r.revisionAfter,biology,losses,retired:r.retiredIds,created:r.createdIds,phase:w.enhancedTick.phase}));
});
test('all legacy transfer-only World auditors reject maintenance before observation or ticks',()=>{
 const w=make({...mixed,searchRecovery:false});
 const before=snapshot(w),c=w.consumption,methods=[c.drink,c.feed,c.advanceWaterTurnover,c.advanceIndividual];
 for(const fn of [()=>createPhysicalAudit(w),()=>auditDrinkingWorld(w,0),()=>auditSurvivalWorld(w,0,true),
  ()=>attachSurvivalObserver(w),()=>auditFeedingWorld(w,0,true),()=>attachFeedingObserver(w)]){
  assert.throws(fn,/waste maintenance/);assert.equal(snapshot(w),before);
  assert.deepEqual([c.drink,c.feed,c.advanceWaterTurnover,c.advanceIndividual],methods);
 }
 for(const fn of [()=>runDiagnosticSession({seed:42,ticks:0,wasteMaintenance:cfg}),
  ()=>runMotivatedAudit({seed:42,ticks:0,wasteMaintenance:cfg}),
  ()=>runDrinkingAudit({seed:42,ticks:0,...base,wasteMaintenance:cfg}),
  ()=>runSurvivalAudit({seed:42,ticks:0,...base,wasteMaintenance:cfg}),
  ()=>runIntegratedFeeding({seed:42,ticks:0,...mixed,wasteMaintenance:cfg})])assert.throws(fn,/waste maintenance/);
});

// Timing outside production simulation: one warmup + measured repeat by default;
// opt-in extended mode alternates three measured repeats. Independent audited
// phase tests above are deliberately excluded from the timed step loops.
function bench(options,ticks,maintenance){
 const w=make(options,maintenance),initial=totals(w.physicalInventory.snapshot()),obs=observeScheduler(w);
 let elapsed;
 try{const t=performance.now();for(let i=0;i<ticks;i++)stepWorld(w);elapsed=performance.now()-t;}finally{obs.detach();}
 const m=obs.result,inv=w.physicalInventory.snapshot();
 const text=snapshot(w),t=performance.now();for(let i=0;i<20;i++)snapshot(w);const serializationMs=performance.now()-t;
 return {ticks,totalMs:elapsed,schedulerMs:m.schedulerMs,serializationMs,bytes:Buffer.byteLength(text),
  samples:inv.samples.length,waste:inv.samples.filter(s=>s.ownerId.startsWith('waste-water:')).length,revision:inv.revision,
  cursor:inv.nextSampleId,calls:m.calls,visits:m.visits,noops:m.noops,combines:m.combines,batches:m.batches,
  energyErrorJ:energyCheck(w,initial),semantic:hash(JSON.stringify(semantic(w))),digest:hash(text),
  maintenanceEvents:w.history.query({kind:'inventory.waste_maintenance'}).length,
  feeds:w.history.query({kind:'biology.fed'}).length,drinks:w.history.query({kind:'biology.drunk'}).length,losses:w.history.query({kind:'biology.water_lost'}).length};
}
test('matched World performance capture and fragmentation threshold sensitivity',()=>{
 const scenarios=[['thermal-demo',base,40],['mixed-recovery',mixed,100]];
 const configs=[['off',false],['eager',{...cfg,cadenceTicks:1,minFragmentsPerOwner:2}],['conservative',cfg]];
 const repeats=process.env.GAIA_EXTENDED_WORLD_MAINTENANCE==='1'?3:1;
 for(const [label,options,ticks] of scenarios){
  const warm=configs.map(([name,c])=>bench(options,ticks,c)),groups=configs.map(()=>[]);
  for(let i=0;i<repeats;i++)for(const j of i%2?[2,1,0]:[0,1,2]){
   const r=bench(options,ticks,configs[j][1]);assert.equal(r.digest,warm[j].digest);groups[j].push(r);
  }
  assert.equal(warm[0].semantic,warm[1].semantic);assert.equal(warm[0].semantic,warm[2].semantic);
  for(let j=0;j<groups.length;j++){
   const rows=groups[j],r={...rows[0]};
   for(const k of ['totalMs','schedulerMs','serializationMs'])r[k]=rows.map(x=>x[k]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
   assert.equal(r.samples,warm[0].samples-r.combines);assert.equal(r.revision,warm[0].revision+r.batches);
   console.log('GAIA_WORLD_MAINTENANCE_BENCH '+JSON.stringify({label,mode:configs[j][0],repeats,...r}));
  }
  assert.ok(warm[2].calls<warm[1].calls);assert.ok(warm[2].waste<warm[0].waste);
 }
});
