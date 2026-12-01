import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption } from '../.sim-test/biology/consumption/index.js';
import { createBiologicalState } from '../.sim-test/biology/index.js';
import { captureConsumption, inspectConsumptionBoundary, auditDrinkingBoundary } from '../.sim-test/diagnostics/consumption-audit.js';
import { runMotivatedAudit } from '../.sim-test/diagnostics/motivated-audit.js';
const water=(ownerId,massKg,temperatureC=20)=>({ownerId,massKg,temperatureC,materialId:'water',phase:'liquid'});
const reg=(agentId,capacityKg,thirstReliefPerKg)=>({agentId,config:{capacityKg,thirstReliefPerKg},physiology:createBiologicalState({hunger:.3,thirst:.75,fatigue:.4,condition:.8})});
const registry={owners:[{ownerId:'hub:1',role:'source'},{ownerId:'deposit:4',role:'source'},{ownerId:'body-water:2',role:'body-water'},{ownerId:'body-water:3',role:'body-water'},{ownerId:'structure:5',role:'other'}]};
function setup(cursor) {
  let inventory=PhysicalInventory.initialize([water('hub:1',.25,12),water('hub:1',.5,42),water('deposit:4',.5,25),
    {ownerId:'structure:5',materialId:'wood',phase:'solid',massKg:2,temperatureC:20}]);
  if(cursor)inventory=PhysicalInventory.restore({...inventory.snapshot(),nextSampleId:cursor});
  const consumption=PhysicalConsumption.initialize(inventory,['hub:1','deposit:4'],[reg(2,.5,.5),reg(3,.75,2)]);
  return {inventory,consumption};
}
const capture=s=>captureConsumption(s.inventory,s.consumption);
const req=(s,agentId,sequence,massKg,sourceOwnerId='hub:1')=>({kind:'drink',materialId:'water',phase:'liquid',agentId,sequence,massKg,sourceOwnerId,expectedInventoryRevision:s.inventory.revision});
function execute(s,r,expectedError) {
  const before=capture(s);
  let receipt=null;
  if(expectedError)assert.throws(()=>s.consumption.drink(r),expectedError);
  else receipt=s.consumption.drink(r);
  const after=capture(s);
  const result=auditDrinkingBoundary(before,after,registry,r,receipt);
  assert.equal(result.status,expectedError?'rejected':'succeeded');
  assert.ok(Object.values(result.massErrorKg).every(n=>n===0));
  return {result,receipt};
}
function fixture() {
  const s=setup(), initial=inspectConsumptionBoundary(capture(s),registry), results=[];
  const attempt=(r,e)=>results.push(execute(s,r,e).result);
  attempt(req(s,2,1,.375)); // whole plus partial
  attempt(req(s,2,1,.125),/Duplicate/);
  attempt({...req(s,3,1,.125),expectedInventoryRevision:0},/Stale/);
  attempt(req(s,2,2,.25),/capacity/);
  attempt(req(s,2,2,.125)); // full body
  attempt(req(s,2,3,.125),/capacity/);
  attempt(req(s,3,1,.5),/Insufficient liquid water/);
  attempt(req(s,3,1,.25)); // source depleted
  attempt(req(s,3,2,.5,'deposit:4')); // both full, all water retained
  attempt(req(s,3,2,.125,'deposit:4'),/Duplicate/);
  const final=inspectConsumptionBoundary(capture(s),registry);
  assert.equal(final.sourceWaterKg,0);
  assert.equal(final.retainedWaterKg,1.25);
  assert.equal(s.consumption.getBody(2).physiology.thirst,.5);
  assert.equal(s.consumption.getBody(3).physiology.thirst,0);
  assert.equal(final.revision,4);
  return {initial,final,results,snapshot:capture(s)};
}
test('independent multi-body consumption audit: committed mass, relief, saturation, finite supply and replay',()=>{
  const a=fixture(),b=fixture();
  assert.deepEqual(a,b);
  console.log('GAIA_CONSUMPTION_AUDIT '+JSON.stringify({initial:a.initial,final:a.final,attempts:a.results,bodyThirst:a.snapshot.consumption.bodies.map(b=>b.physiology.thirst),sha256:createHash('sha256').update(JSON.stringify(a.snapshot)).digest('hex')}));
});
test('staged whole transfer then failed split rolls back inventory and physiology',()=>{
  const s=setup(Number.MAX_SAFE_INTEGER);
  const before=capture(s);
  execute(s,req(s,2,1,.375),/./);
  assert.deepEqual(capture(s),before);
});
test('paired restoration preserves sequence and identical successful continuation',()=>{
  const s=setup();execute(s,req(s,2,1,.375));
  const data=JSON.parse(JSON.stringify(capture(s)));
  const inventory=PhysicalInventory.restore(data.inventory);
  const restored={inventory,consumption:PhysicalConsumption.restore(inventory,data.consumption)};
  execute(restored,req(restored,2,1,.125),/Duplicate/);
  assert.deepEqual(execute(restored,req(restored,2,2,.125)),execute(s,req(s,2,2,.125)));
  assert.deepEqual(capture(restored),capture(s));
});
test('caller registry detects orphan owners and mismatched body/source membership',()=>{
  const s=setup(), state=capture(s);
  assert.throws(()=>inspectConsumptionBoundary(state,{owners:registry.owners.filter(x=>x.ownerId!=='structure:5')}),/orphan/);
  assert.throws(()=>inspectConsumptionBoundary(state,{owners:registry.owners.filter(x=>x.ownerId!=='body-water:3')}),/unregistered body/);
  assert.throws(()=>inspectConsumptionBoundary(state,{owners:[...registry.owners,registry.owners[0]]}),/duplicate/);
});
test('auditor rejects fabricated relief and false rejection despite real physical commit',()=>{
  const s=setup(), before=capture(s), r=req(s,2,1,.375), receipt=s.consumption.drink(r), after=capture(s);
  assert.throws(()=>auditDrinkingBoundary(before,after,registry,r,{...receipt,thirstRelief:1}),/relief/);
  assert.throws(()=>auditDrinkingBoundary(before,after,registry,r,null),/rejected drink changed/);
  const altered=structuredClone(after); altered.inventory.samples[0].temperatureC+=1;
  assert.throws(()=>auditDrinkingBoundary(before,altered,registry,r,receipt),/energy|transfer/);
});
const scenarios=[
  {seed:42,ticks:200,agentCount:3,tickDurationSeconds:1,perceptionRange:6,memoryCapacity:512},
  {seed:7,ticks:1000,agentCount:3,tickDurationSeconds:300,perceptionRange:2,memoryCapacity:32},
  {seed:12345,ticks:200,agentCount:3,tickDurationSeconds:3600,perceptionRange:6,memoryCapacity:64},
  {seed:2026,ticks:200,agentCount:3,tickDurationSeconds:300,perceptionRange:0,memoryCapacity:32}
];
test('integrated motivated agents: reproducible goal/action/condition matrix',()=>{
  for(const c of scenarios){
    const a=runMotivatedAudit({...c,resourceMode:'physical'}), r=a.report;
    assert.equal(Object.values(r.desired).reduce((n,v)=>n+v,0),c.ticks*c.agentCount);
    assert.equal(Object.values(r.selected).reduce((n,v)=>n+v,0),c.ticks*c.agentCount);
    assert.equal(Object.values(r.actual).reduce((n,v)=>n+v,0),c.ticks*c.agentCount);
    assert.equal(r.actual.rest,r.voluntaryRest+r.mandatoryRest);
    console.log('GAIA_MOTIVATED_AUDIT '+JSON.stringify({...r,sha256:createHash('sha256').update(a.finalSnapshot).digest('hex')}));
  }
});
test('motivated complete snapshot repeatability and voluntary/mandatory rest from actual receipts',()=>{
  const c={seed:42,ticks:100,agentCount:2,tickDurationSeconds:300,perceptionRange:2,memoryCapacity:32,resourceMode:'physical'};
  assert.deepEqual(runMotivatedAudit(c),runMotivatedAudit(c));
  const rested=runMotivatedAudit({...c,biology:{initial:{hunger:0,thirst:0,fatigue:1,condition:1}}}).report;
  assert.ok(rested.voluntaryRest>0);
});
