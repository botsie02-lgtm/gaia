import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption } from '../.sim-test/biology/consumption/index.js';
import { createBiologicalState, advanceBiology } from '../.sim-test/biology/index.js';
import { captureTurnover, inspectTurnoverBoundary, auditTurnoverBoundary, auditTurnoverDrink } from '../.sim-test/diagnostics/turnover-audit.js';
import { extendedScenarios, measure } from './benchmark-drinking.mjs';
export const H=3600000, Q=1/1024, SOURCE='hub:1', WASTE='waste-water:10', OTHER='waste-water:11';
export const water=(massKg,ownerId=SOURCE,temperatureC=20)=>({materialId:'water',phase:'liquid',massKg,ownerId,temperatureC});
export const body=(agentId=2,capacityKg=1)=>({agentId,config:{capacityKg,thirstReliefPerKg:.5},physiology:createBiologicalState({hunger:.1,thirst:.75,fatigue:.2,condition:.9})});
export const reg=(agentId=2,lossMilligramsPerHour=500000,wasteOwnerId=WASTE)=>({agentId,lossMilligramsPerHour,wasteOwnerId});
export function setup(samples,bodies=[body()],individuals=[reg()],wasteOwners=[WASTE],cursor){
 let inventory=PhysicalInventory.initialize(samples);
 if(cursor!==undefined)inventory=PhysicalInventory.restore({...inventory.snapshot(),nextSampleId:cursor});
 const registry={owners:[{ownerId:SOURCE,role:'potable-source'},...bodies.map(b=>({ownerId:'body-water:'+b.agentId,role:'body-water'})),
  ...wasteOwners.map(ownerId=>({ownerId,role:'waste-water'})),{ownerId:'structure:5',role:'other'}]};
 return {inventory,consumption:PhysicalConsumption.initialize(inventory,[SOURCE],bodies,{wasteOwners,individuals}),registry};
}
export const capture=s=>captureTurnover(s.inventory,s.consumption,s.registry);
export function restore(s){
 const state=JSON.parse(JSON.stringify(capture(s))),inventory=PhysicalInventory.restore(state.inventory);
 return {inventory,consumption:PhysicalConsumption.restore(inventory,state.consumption),registry:s.registry};
}
export function loss(s,startMs,endMs,agentId=2,overrides={},error){
 const before=capture(s),request={agentId,startMs,endMs,expectedInventoryRevision:s.inventory.revision,...overrides};
 let receipt=null;
 if(error)assert.throws(()=>s.consumption.advanceWaterTurnover(request),error);
 else receipt=s.consumption.advanceWaterTurnover(request);
 const result=auditTurnoverBoundary(before,capture(s),s.registry,request,receipt);
 assert.ok(Object.values(result.massErrorKg).every(v=>v===0));
 return {receipt,result};
}
export function drink(s,sequence,massKg=.5,agentId=2,overrides={},error){
 const before=capture(s),request={kind:'drink',materialId:'water',phase:'liquid',agentId,sequence,massKg,sourceOwnerId:SOURCE,expectedInventoryRevision:s.inventory.revision,...overrides};
 let receipt=null;
 if(error)assert.throws(()=>s.consumption.drink(request),error);
 else receipt=s.consumption.drink(request);
 const result=auditTurnoverDrink(before,capture(s),s.registry,request,receipt);
 assert.ok(Object.values(result.massErrorKg).every(v=>v===0));
 return {receipt,result};
}
export function fourCycles(){
 const s=setup([water(1,SOURCE,12),water(1,SOURCE,42),{materialId:'wood',phase:'solid',massKg:2,ownerId:'structure:5',temperatureC:30}],[body(2,.5)]);
 const initial=inspectTurnoverBoundary(capture(s),s.registry),rows=[];
 let maxErrorJ=0;
 for(let i=1;i<=4;i++){
  const d=drink(s,i);
  drink(s,i+1,.5,2,{},/capacity/);
  const l=loss(s,(i-1)*H,i*H);
  const state=capture(s);
  const prior=s.consumption.getBody(2).physiology;
  const activity={kind:'idle',status:'succeeded'};
  s.consumption.advanceIndividual(2,3600,activity);
  assert.deepEqual(s.consumption.getBody(2).physiology,advanceBiology(prior,3600,activity));
  const after=capture(s);
  assert.deepEqual(after.inventory,state.inventory);
  assert.deepEqual(after.consumption.waterTurnover,state.consumption.waterTurnover);
  assert.equal(after.consumption.bodies[0].lastSequence,i);
  const r=inspectTurnoverBoundary(after,s.registry);
  maxErrorJ=Math.max(maxErrorJ,Math.abs(d.result.energyErrorJ),Math.abs(l.result.energyErrorJ),Math.abs(r.sensibleEnergyJ-initial.sensibleEnergyJ));
  rows.push({cycle:i,drinkKg:d.receipt.massKg,lossKg:l.receipt.massKg,potableKg:r.potableWaterKg,bodyKg:r.bodyWaterKg,wasteKg:r.wasteWaterKg,
   thirstAfterDrink:prior.thirst,thirstAfterTime:s.consumption.getBody(2).physiology.thirst,revision:r.revision,samples:r.samples});
 }
 drink(s,5,.5,2,{},/Insufficient liquid water/);
 drink(s,5,.5,2,{sourceOwnerId:WASTE},/Invalid source owner/);
 const state=capture(s),final=inspectTurnoverBoundary(state,s.registry);
 return {rows,initial,final,maxErrorJ,sha256:createHash('sha256').update(JSON.stringify(state)).digest('hex'),state};
}
export function fractionalRun(intervals=3600){
 const a=setup([water(1,'body-water:2',35)],[body()],[reg(2,123457)]);
 const b=restore(a),start=performance.now();
 let zero=0,moved=0,maxErrorJ=0;
 const initial=inspectTurnoverBoundary(capture(a),a.registry);
 for(let i=0;i<intervals;i++){
  const l=loss(a,i*1000,(i+1)*1000);
  if(l.receipt.massKg===0)zero++;else moved++;
  maxErrorJ=Math.max(maxErrorJ,Math.abs(l.result.energyErrorJ),Math.abs(l.result.after.sensibleEnergyJ-initial.sensibleEnergyJ));
 }
 const elapsedMs=performance.now()-start;
 loss(b,0,intervals*1000);
 const x=capture(a),y=capture(b);
 assert.deepEqual(x.consumption.waterTurnover,y.consumption.waterTurnover);
 assert.equal(a.consumption.wasteMassKg(WASTE),b.consumption.wasteMassKg(WASTE));
 const row={intervals,zero,moved,lossKg:a.consumption.wasteMassKg(WASTE),carry:x.consumption.waterTurnover.individuals[0].carryNumerator,
  splitSamples:x.inventory.samples.length,wholeSamples:y.inventory.samples.length,splitRevision:x.inventory.revision,wholeRevision:y.inventory.revision,maxErrorJ};
 console.log('GAIA_TURNOVER_FRACTIONAL '+JSON.stringify(row));
 console.log('GAIA_TURNOVER_TIMING '+JSON.stringify({elapsedMs,heapUsedAfter:process.memoryUsage().heapUsed}));
 return row;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]==='--world')for(const [label,c] of extendedScenarios())measure(label,c);
 else if(process.argv[2]==='--fractional')fractionalRun();
 else {const {state,...row}=fourCycles();console.log('GAIA_TURNOVER_AUDIT '+JSON.stringify(row));}
}
