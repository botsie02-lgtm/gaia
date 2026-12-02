import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption, SUCROSE_FOOD_PROFILE as F } from '../.sim-test/biology/consumption/index.js';
import { createBiologicalState } from '../.sim-test/biology/index.js';
import { sensibleEnergyJ } from '../.sim-test/thermal/index.js';
import { captureConsumption, inspectConsumptionBoundary } from '../.sim-test/diagnostics/consumption-audit.js';
import { captureNutrition, inspectNutritionBoundary } from '../.sim-test/diagnostics/nutrition-audit.js';
import { SolventTransport, transportKgToNg as ng } from '../.sim-test/biology/metabolism/solvent-transport.js';
import { CONSUMPTION_QUANTUM_NG as Q, MS_PER_HOUR as H } from '../.sim-test/biology/metabolism/compartments.js';

const A=2, S='digestive-solvent', D='absorbed-nutrients';
const bodyOwner='body-water:2', solventOwner='metabolism-digestive-solvent:2', absorbedOwner='metabolism-absorbed-nutrients:2';
const water=(massKg,ownerId=bodyOwner,temperatureC=20)=>({materialId:'water',phase:'liquid',massKg,ownerId,temperatureC});
const sugar=(massKg,ownerId='deposit:5')=>({materialId:'sucrose',phase:'solid',massKg,ownerId,temperatureC:25});
const registration=(overrides={})=>({agentId:A,digestiveCapacityNg:250e9,absorbedCapacityNg:250e9,
  totalWaterCapacityNg:500e9,rateNgPerHour:250e9,...overrides});
function authority(inventory,provisioning=[registration()],agents=[A],turnoverRate=125000) {
  return PhysicalConsumption.initialize(inventory,['hub:1'],agents.map(agentId=>({
    agentId,config:{capacityKg:.5,thirstReliefPerKg:1},
    physiology:createBiologicalState({hunger:.75,thirst:.75,fatigue:.25,condition:.875}),
  })),{wasteOwners:['waste-water:10'],individuals:agents.map(agentId=>({agentId,wasteOwnerId:'waste-water:10',lossMilligramsPerHour:turnoverRate}))},
  {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:agents.map(agentId=>({
    agentId,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2,
  }))},provisioning);
}
function setup(samples=[water(.25)],provisioning=[registration()],agents=[A]) {
  const inventory=PhysicalInventory.initialize(samples);
  return {inventory,c:authority(inventory,provisioning,agents)};
}
function transportConfig(overrides={}) {
  return {agentId:A,compartments:[{role:S,capacityNg:250e9},{role:D,capacityNg:250e9}],
    permissions:[{from:S,to:D,rateNgPerHour:250e9},{from:D,to:S,rateNgPerHour:250e9}],...overrides};
}
const addTransport=s=>{s.t=SolventTransport.initialize(s.inventory,s.c,transportConfig());return s;};
function save(s){return JSON.stringify({inventory:s.inventory.snapshot(),consumption:s.c.snapshot(),transport:s.t?.snapshot()});}
function restore(saved){
  const p=JSON.parse(saved),inventory=PhysicalInventory.restore(p.inventory),c=PhysicalConsumption.restore(inventory,p.consumption);
  return {inventory,c,...(p.transport?{t:SolventTransport.restore(inventory,c,p.transport)}:{})};
}
function req(s,selections,overrides={}) {
  const startMs=s.c.getSolventProvisioning(A).throughMs;
  return {kind:'provision-digestive-solvent',agentId:A,startMs,endMs:startMs+H,
    expectedInventoryRevision:s.inventory.revision,selections,...overrides};
}
const provision=(s,selections,overrides)=>s.c.provisionDigestiveSolvent(req(s,selections,overrides));
const drink=(s,sequence,massKg)=>s.c.drink({kind:'drink',agentId:A,sourceOwnerId:'hub:1',materialId:'water',phase:'liquid',
  sequence,massKg,expectedInventoryRevision:s.inventory.revision});
const feed=s=>s.c.feed({kind:'feed',agentId:A,sourceOwnerId:'deposit:5',foodProfileId:F.id,sequence:1,massKg:.125,
  expectedInventoryRevision:s.inventory.revision});
const turnover=(s,startMs,endMs)=>s.c.advanceWaterTurnover({agentId:A,startMs,endMs,expectedInventoryRevision:s.inventory.revision});
function fine(s,selections,overrides={}) {
  const startMs=s.t.snapshot().throughMs;
  return s.t.advance({kind:'solvent-transport',agentId:A,from:S,to:D,startMs,endMs:startMs+H,
    expectedInventoryRevision:s.inventory.revision,selections,...overrides});
}
function reject(s,fn,pattern) {const before=save(s);assert.throws(fn,pattern);assert.equal(save(s),before);}
function totals(inventory) {
  const mass={};let energy=0,correction=0;
  for(const x of inventory.snapshot().samples){
    mass[x.materialId]=(mass[x.materialId]??0n)+BigInt(ng(x.massKg));
    const y=sensibleEnergyJ(x)-correction,next=energy+y;correction=(next-energy)-y;energy=next;
  }
  return {mass,energy};
}
function conservation(s,before) {
  const after=totals(s.inventory);
  assert.deepEqual(after.mass,before.mass);
  assert.ok(Math.abs(after.energy-before.energy)<=1e-12*Math.max(1,before.energy));
  return Math.abs(after.energy-before.energy);
}

test('disabled mode retains exact old snapshot shape and rejects provisioning',()=>{
  const inventory=PhysicalInventory.initialize([water(.125)]);
  const c=authority(inventory,[]);
  assert.equal(c.snapshot().solventProvisioning.individuals.length,0);
  // An enabled registry is outside the legacy auditors' scope even if empty.
  const state={inventory:inventory.snapshot(),consumption:c.snapshot()};
  const legacyRegistry={owners:[{ownerId:'hub:1',role:'source'},{ownerId:bodyOwner,role:'body-water'},
    {ownerId:'deposit:5',role:'other'},{ownerId:'digestive-food:2',role:'other'},{ownerId:'waste-water:10',role:'other'}]};
  const nutritionRegistry={owners:[{ownerId:'hub:1',roles:['potable-source']},{ownerId:bodyOwner,roles:['body-water']},
    {ownerId:'deposit:5',roles:['food-source']},{ownerId:'digestive-food:2',roles:['digestive-food']},
    {ownerId:'waste-water:10',roles:['waste-water']}]};
  const before=JSON.stringify(state);
  assert.throws(()=>captureConsumption(inventory,c),/unsupported solvent provisioning boundary/);
  assert.throws(()=>inspectConsumptionBoundary(state,legacyRegistry),/unsupported solvent provisioning boundary/);
  assert.throws(()=>captureNutrition(inventory,c,nutritionRegistry),/unsupported solvent provisioning boundary/);
  assert.throws(()=>inspectNutritionBoundary(state,nutritionRegistry),/unsupported solvent provisioning boundary/);
  assert.equal(JSON.stringify({inventory:inventory.snapshot(),consumption:c.snapshot()}),before);
  // Explicitly instantiate old signature for an existing body.
  const j=PhysicalInventory.initialize([water(.125)]);
  const old=PhysicalConsumption.initialize(j,[],[{agentId:A,config:{capacityKg:.5,thirstReliefPerKg:1},physiology:createBiologicalState()}]);
  assert.deepEqual(Object.keys(old.snapshot()),['version','inventoryRevision','sourceOwners','bodies']);
  assert.throws(()=>old.provisionDigestiveSolvent({kind:'provision-digestive-solvent',agentId:A,startMs:0,endMs:H,expectedInventoryRevision:0,selections:[]}),/not registered/);
});

test('whole and partial grid transfers preserve actual sample identity and all existing cursors',()=>{
  const s=addTransport(setup([water(.0625,bodyOwner,15),water(.25,bodyOwner,35),sugar(.125)]));
  const before=totals(s.inventory),body=s.c.getBody(A),nutrition=s.c.getNutrition(A),loss=s.c.getWaterTurnover(A);
  const r=provision(s,[{sampleId:2,massKg:.125},{sampleId:1,massKg:.0625}]);
  assert.equal(r.massKg,.1875);
  assert.deepEqual(r.after,{bodyNg:125e9,digestiveNg:187.5e9,absorbedNg:0,totalNg:312.5e9});
  assert.deepEqual(r.movements.map(m=>[m.sampleId,m.transferredSampleId,m.remainingMassKg,m.temperatureC]),[[1,1,0,15],[2,4,.125,35]]);
  assert.deepEqual(r.inventoryReceipt.createdIds,[4]);
  assert.deepEqual(r.inventoryReceipt.retiredIds,[]);
  assert.deepEqual(r.inventoryReceipt.heat,[]);
  assert.deepEqual(s.inventory.get(2),{...water(.125,bodyOwner,35),sampleId:2});
  assert.deepEqual(s.inventory.get(4),{...water(.125,solventOwner,35),sampleId:4});
  assert.equal(s.c.reservoirMassKg(A),.125);
  assert.equal(s.t.massNg(S),187.5e9);
  assert.equal(s.c.getBody(A),body);assert.equal(s.c.getNutrition(A),nutrition);assert.equal(s.c.getWaterTurnover(A),loss);
  assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.after)&&Object.isFrozen(r.movements[0]));
  conservation(s,before);
});

test('finite source, sample ownership, legacy grid, capacity and rate are checked without partial commit',()=>{
  const s=setup([water(.25),water(.125,'body-water:3'),water(.125,'hub:1'),water(.125,solventOwner)],
    [registration()],[2,3]);
  for(const massKg of [.1,1/2048,0,-1,NaN,Infinity,'0.125']) reject(s,()=>provision(s,[{sampleId:1,massKg}]));
  reject(s,()=>provision(s,[{sampleId:1,massKg:.375}]),/Insufficient selected/);
  reject(s,()=>provision(s,[{sampleId:1,massKg:.25}]),/capacity/);
  for(const sampleId of [2,3,4,999]) reject(s,()=>provision(s,[{sampleId,massKg:.125}]),/unauthorized/);
  reject(s,()=>provision(s,[{sampleId:1,massKg:.0625},{sampleId:1,massKg:.0625}]),/Duplicate/);
  reject(s,()=>provision(s,[{sampleId:1,massKg:.125}],{endMs:H/4}),/rate budget/);
  assert.equal(provision(s,[{sampleId:1,massKg:.125}]).after.digestiveNg,250e9);
  reject(s,()=>provision(s,[{sampleId:1,massKg:1/1024}]),/capacity/);
});

test('total water cap prevents repeated drinking from treating internal movement as water loss',()=>{
  const s=addTransport(setup([water(.75,'hub:1')]));
  drink(s,1,.5);
  const sample=s.inventory.forOwner(bodyOwner)[0];
  provision(s,[{sampleId:sample.sampleId,massKg:.25}]);
  assert.equal(s.c.reservoirMassKg(A),.25);
  reject(s,()=>drink(s,2,.125),/total retained water capacity/);
  const selected=s.inventory.forOwner(solventOwner)[0];
  fine(s,[{sampleId:selected.sampleId,massNg:125e9}]);
  reject(s,()=>drink(s,2,.125),/total retained water capacity/);
  turnover(s,0,H);
  assert.equal(s.c.retainedWaterBalances(A).totalNg,375e9);
  drink(s,2,.125);
  assert.equal(s.c.retainedWaterBalances(A).totalNg,500e9);
});

test('turnover fractional carry is preserved; draining with pending carry rejects',()=>{
  const s=setup([water(1/1024)]);
  turnover(s,0,9375);
  const old=s.c.getWaterTurnover(A);
  assert.ok(old.carryNumerator>0);
  reject(s,()=>provision(s,[{sampleId:1,massKg:1/1024}]),/pending turnover carry/);
  assert.equal(s.c.getWaterTurnover(A),old);
  turnover(s,9375,H);
  assert.equal(s.c.reservoirMassKg(A),0);
  const r=provision(s,[]);
  assert.equal(r.status,'no-op');assert.equal(r.inventoryReceipt,null);
  assert.equal(r.after.digestiveNg,0);
  reject(s,()=>provision(s,[{sampleId:1,massKg:1/1024}]),/unauthorized/);
});

test('positive remaining water retains nonzero fractional turnover carry and exact grid',()=>{
  const s=setup([water(.125)]);
  turnover(s,0,9375);
  const old=s.c.getWaterTurnover(A);
  provision(s,[{sampleId:1,massKg:1/1024}]);
  assert.equal(s.c.getWaterTurnover(A),old);
  assert.equal(s.c.reservoirMassKg(A)*1024,127);
  assert.equal(save(restore(save(s))),save(s));
});

test('no-op cursor, duplicate intervals and stale revision reject; invalid kind cannot commit',()=>{
  const s=setup();
  const first=req(s,[]);
  const r=s.c.provisionDigestiveSolvent(first);
  assert.equal(r.inventoryRevision,0);assert.equal(r.massKg,0);assert.equal(r.inventoryReceipt,null);
  reject(s,()=>s.c.provisionDigestiveSolvent(first),/interval/);
  reject(s,()=>provision(s,[],{startMs:H+1}),/interval/);
  reject(s,()=>provision(s,[],{endMs:H}),/interval/);
  reject(s,()=>provision(s,[],{kind:'drink'}),/kind/);
  provision(s,[{sampleId:1,massKg:.125}]);
  reject(s,()=>provision(s,[],{expectedInventoryRevision:0}),/Stale/);
});

test('late split allocation failure rolls back staged whole move and provisioning cursor',()=>{
  const initial=PhysicalInventory.initialize([water(.0625),water(.125)]);
  const inventory=PhysicalInventory.restore({...initial.snapshot(),nextSampleId:Number.MAX_SAFE_INTEGER});
  const s={inventory,c:authority(inventory)};
  reject(s,()=>provision(s,[{sampleId:1,massKg:.0625},{sampleId:2,massKg:.0625}]),/Invalid inventory integer/);
  assert.equal(s.inventory.get(1).ownerId,bodyOwner);
  assert.equal(s.c.getSolventProvisioning(A).throughMs,0);
  assert.equal(provision(s,[{sampleId:1,massKg:.0625}]).status,'committed');
});

test('registration bounds, actual holdings, shared capacity policy and exact pairing fail closed',()=>{
  for(const config of [registration({totalWaterCapacityNg:499e9}),registration({digestiveCapacityNg:501e9}),
    registration({rateNgPerHour:-1}),registration({agentId:3})]) assert.throws(()=>setup([],[config]));
  assert.throws(()=>setup([],[registration(),registration()]),/Duplicate/);
  assert.throws(()=>setup([water(.5),water(.001,solventOwner)]),/Total retained/);
  assert.throws(()=>setup([water(.3,solventOwner)]),/capacity/);
  assert.throws(()=>setup([sugar(.125,solventOwner)]),/Incompatible solvent/);
  const s=setup();
  assert.throws(()=>SolventTransport.initialize(s.inventory,s.c,transportConfig({compartments:[{role:S,capacityNg:251e9},{role:D,capacityNg:250e9}]})),/Mismatched registered/);
  const other=setup();
  assert.throws(()=>SolventTransport.initialize(other.inventory,s.c,transportConfig()),/Mismatched paired/);
  addTransport(s);
  assert.throws(()=>SolventTransport.initialize(s.inventory,s.c,transportConfig()),/already exists/);
});

test('paired restore validates provisioning registration and preserves committed interval/capacity',()=>{
  const s=addTransport(setup());
  const r=provision(s,[{sampleId:1,massKg:.125}]);
  fine(s,[{sampleId:r.movements[0].transferredSampleId,massNg:18015000}]);
  const saved=save(s),resumed=restore(saved);
  assert.equal(save(resumed),saved);
  reject(resumed,()=>provision(resumed,[],{startMs:0,endMs:H}),/interval/);
  assert.deepEqual(provision(s,[{sampleId:1,massKg:.0625}]),provision(resumed,[{sampleId:1,massKg:.0625}]));
  assert.equal(save(resumed),save(s));
  const parsed=JSON.parse(saved);
  const field=parsed.consumption.solventProvisioning,entry=field.individuals[0];
  for(const bad of [null,{...field,version:2},{...field,individuals:[entry,entry]},
    {...field,individuals:[{...entry,throughMs:-1}]},{...field,individuals:[{...entry,digestiveCapacityNg:0}]}]){
    assert.throws(()=>PhysicalConsumption.restore(PhysicalInventory.restore(parsed.inventory),{...parsed.consumption,solventProvisioning:bad}));
  }
});

test('multiple eligible agents own distinct registered compartments and cursors',()=>{
  const s=setup([water(.125),water(.125,'body-water:3')],[registration(),registration({agentId:3})],[2,3]);
  const original=s.c.getSolventProvisioning(3);
  provision(s,[{sampleId:1,massKg:.125}]);
  assert.equal(s.c.getSolventProvisioning(3),original);
  assert.equal(s.c.reservoirMassKg(3),.125);
  assert.equal(s.c.retainedWaterBalances(3).digestiveNg,0);
  const r=s.c.provisionDigestiveSolvent({...req(s,[{sampleId:2,massKg:.0625}]),agentId:3,startMs:0,endMs:H});
  assert.equal(r.destinationOwnerId,'metabolism-digestive-solvent:3');
  assert.equal(s.c.reservoirMassKg(3),.0625);
});

test('actual finite drinking, feeding, provisioning, fine transport, turnover and exhaustion trace',()=>{
  function run(){
    const s=addTransport(setup([water(.375,'hub:1',15),sugar(.25)]));
    const initial=totals(s.inventory),rows=[];let maxErrorJ=0;
    function row(stage,r){maxErrorJ=Math.max(maxErrorJ,conservation(s,initial));rows.push({
      stage,revision:s.inventory.revision,movedNg:ng(r.massKg),...s.c.retainedWaterBalances(A),
      sourceNg:s.inventory.forOwner('hub:1').reduce((n,x)=>n+ng(x.massKg),0),
      wasteNg:ng(s.c.wasteMassKg('waste-water:10'))});}
    row('drink-1',drink(s,1,.25));feed(s);
    const body=s.c.getBody(A),nutrition=s.c.getNutrition(A),loss=s.c.getWaterTurnover(A);
    const id=s.inventory.forOwner(bodyOwner)[0].sampleId;
    const p=provision(s,[{sampleId:id,massKg:.125}]);row('provision-1',p);
    row('fine-1',fine(s,[{sampleId:p.movements[0].transferredSampleId,massNg:18015000}]));
    assert.equal(s.c.getBody(A),body);assert.equal(s.c.getNutrition(A),nutrition);assert.equal(s.c.getWaterTurnover(A),loss);
    row('turnover-1',turnover(s,0,H));
    assert.equal(s.c.reservoirMassKg(A),0);
    reject(s,()=>provision(s,[{sampleId:id,massKg:.125}]),/unauthorized/);
    row('drink-2',drink(s,2,.125));
    const newId=s.inventory.forOwner(bodyOwner)[0].sampleId;
    row('provision-2',provision(s,[{sampleId:newId,massKg:.125}]));
    reject(s,()=>drink(s,3,.125),/Insufficient liquid water/);
    row('empty-turnover',turnover(s,H,2*H));
    row('empty-provision',provision(s,[]));
    assert.equal(s.c.reservoirMassKg(A),0);
    assert.equal(s.c.getBody(A).lastSequence,2);assert.equal(s.c.getNutrition(A).lastFeedingSequence,1);
    assert.equal(s.c.digestiveMassKg(A),.125);
    return {rows,maxErrorJ,initialEnergyJ:initial.energy,finalEnergyJ:totals(s.inventory).energy,
      waterNg:initial.mass.water.toString(),snapshot:save(s)};
  }
  const result=run();assert.deepEqual(result,run());
  const {snapshot,...report}=result;assert.equal(typeof snapshot,'string');
  console.log('GAIA_DIGESTIVE_SOLVENT_PROVISIONING '+JSON.stringify(report));
});
