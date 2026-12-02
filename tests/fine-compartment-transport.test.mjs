import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption, SUCROSE_FOOD_PROFILE as F } from '../.sim-test/biology/consumption/index.js';
import { createBiologicalState } from '../.sim-test/biology/index.js';
import { sensibleEnergyJ } from '../.sim-test/thermal/index.js';
import { compartmentOwnerId, reactionMassNg, CONSUMPTION_QUANTUM_NG as Q, MS_PER_HOUR as H } from '../.sim-test/biology/metabolism/index.js';
import { SolventTransport, transportNgToKg as kg, transportKgToNg as ng, transportSplitKg,
  isLegacyGridMassNg, MAX_TRANSPORT_MASS_NG as MAX } from '../.sim-test/biology/metabolism/solvent-transport.js';

const A=2, S='digestive-solvent', D='absorbed-nutrients';
const owner=(role,agent=A)=>compartmentOwnerId(agent,role);
const water=(massNg,role=S,temperatureC=20,agent=A)=>({
  materialId:'water',phase:'liquid',massKg:kg(massNg),temperatureC,ownerId:owner(role,agent),
});
const cfg=(agentId=A,capacityNg=1e12)=>({agentId,compartments:[{role:S,capacityNg},{role:D,capacityNg}],
  permissions:[{from:S,to:D,rateNgPerHour:1e12},{from:D,to:S,rateNgPerHour:1e12}]});
function consumption(inventory,agents=[A]) {
  return PhysicalConsumption.initialize(inventory,['hub:1'],agents.map(agentId=>({
    agentId,config:{capacityKg:.5,thirstReliefPerKg:1},physiology:createBiologicalState(),
  })),{wasteOwners:['waste-water:10'],individuals:agents.map(agentId=>({agentId,wasteOwnerId:'waste-water:10',lossMilligramsPerHour:125000}))},
  {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:agents.map(agentId=>({
    agentId,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2,
  }))});
}
function setup(samples=[water(1e9),water(125e9,S,35)],config=cfg()) {
  const inventory=PhysicalInventory.initialize(samples);
  const physiology=consumption(inventory);
  return {inventory,physiology,transport:SolventTransport.initialize(inventory,physiology,config)};
}
const save=s=>JSON.stringify({inventory:s.inventory.snapshot(),consumption:s.physiology.snapshot(),transport:s.transport.snapshot()});
function restore(saved) {
  const d=JSON.parse(saved),inventory=PhysicalInventory.restore(d.inventory);
  const physiology=PhysicalConsumption.restore(inventory,d.consumption);
  return {inventory,physiology,transport:SolventTransport.restore(inventory,physiology,d.transport)};
}
function req(s,selections,overrides={}) {
  const startMs=s.transport.snapshot().throughMs;
  return {kind:'solvent-transport',agentId:A,from:S,to:D,startMs,endMs:startMs+H,
    expectedInventoryRevision:s.inventory.revision,selections,...overrides};
}
const move=(s,selections,overrides)=>s.transport.advance(req(s,selections,overrides));
function reject(s,fn,pattern) {
  const before=save(s);
  assert.throws(fn,pattern);
  assert.equal(save(s),before);
}
function totals(inventory) {
  const mass={}; let energy=0, correction=0;
  for(const sample of inventory.snapshot().samples) {
    mass[sample.materialId]=(mass[sample.materialId]??0n)+BigInt(ng(sample.massKg));
    const y=sensibleEnergyJ(sample)-correction, n=energy+y;
    correction=(n-energy)-y;energy=n;
  }
  return {mass,energy};
}
function conserved(inventory,initial) {
  const now=totals(inventory);
  assert.deepEqual(now.mass,initial.mass);
  assert.ok(Math.abs(now.energy-initial.energy)<=1e-12*Math.max(1,Math.abs(initial.energy)));
  return now.energy-initial.energy;
}

test('canonical conversion is reversible, bounded and never normalizes arbitrary kg',()=>{
  for(const n of [0,1,18015,1e6,Q,125e9,MAX-1,MAX]) assert.equal(ng(kg(n)),n);
  assert.notEqual(kg(MAX-1),kg(MAX));
  for(const n of [-1,.1,NaN,Infinity,'1',MAX+1]) assert.throws(()=>kg(n));
  for(const k of [-1,NaN,Infinity,'1',.5e-12,1e-12*(1+Number.EPSILON),kg(MAX+0)+1]) assert.throws(()=>ng(k));
  assert.equal(isLegacyGridMassNg(Q),true);
  assert.equal(isLegacyGridMassNg(Q+1),false);
  assert.equal(isLegacyGridMassNg(2*Q),true);
  assert.equal(reactionMassNg('water-liquid',1),18015);
  assert.equal(ng(kg(reactionMassNg('water-liquid',1))),18015);
});

test('split preflight rejects noncanonical remainder and unresolved movement without rounding',()=>{
  assert.equal(transportSplitKg(.001,18015),kg(18015));
  assert.equal(transportSplitKg(.000001,1),kg(1));
  assert.throws(()=>transportSplitKg(.000001,18015),/remainder/);
  assert.throws(()=>transportSplitKg(.001,1),/resolution/);
  assert.throws(()=>transportSplitKg(.001,1e9),/partial/);
});

test('actual fine transfer sorts stable IDs, retains temperatures and exact nanogram balances',()=>{
  const s=setup([water(1e9,S,15),water(125e9,S,35),water(2e6,D,25)]);
  const initial=totals(s.inventory);
  const r=move(s,[{sampleId:2,massNg:18015000},{sampleId:1,massNg:1e9}]);
  assert.equal(r.status,'committed');
  assert.equal(r.massNg,1018015000);
  assert.equal(r.sourceMassNgAfter,124981985000);
  assert.equal(r.destinationMassNgAfter,1020015000);
  assert.deepEqual(r.movements.map(m=>[m.sampleId,m.transferredSampleId,m.remainingMassNg,m.temperatureC]),
    [[1,1,0,15],[2,4,124981985000,35]]);
  assert.deepEqual(r.inventoryReceipt.createdIds,[4]);
  assert.deepEqual(r.inventoryReceipt.retiredIds,[]);
  assert.deepEqual(r.inventoryReceipt.heat,[]);
  assert.equal(s.inventory.get(1).ownerId,owner(D));
  assert.deepEqual(s.inventory.get(2),{...water(124981985000,S,35),sampleId:2});
  assert.deepEqual(s.inventory.get(4),{...water(18015000,D,35),sampleId:4});
  assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.movements[0]));
  assert.equal(s.transport.massNg(S),r.sourceMassNgAfter);
  assert.equal(s.transport.massNg(D),r.destinationMassNgAfter);
  assert.equal(r.inventoryRevision,1);
  conserved(s.inventory,initial);
});

test('one nanogram physical split succeeds when resolved by inventory',()=>{
  const s=setup([water(1e6)]);
  move(s,[{sampleId:1,massNg:1}]);
  assert.equal(ng(s.inventory.get(1).massKg),999999);
  assert.equal(ng(s.inventory.get(2).massKg),1);
  assert.equal(s.inventory.get(2).ownerId,owner(D));
});

test('capacity, finite source, direction and explicit interval budget are enforced atomically',()=>{
  const config=cfg(A,1e9);
  config.permissions=[{from:S,to:D,rateNgPerHour:1e6}];
  const s=setup([water(1e9),water(999e6,D)],config);
  reject(s,()=>move(s,[{sampleId:1,massNg:2e6}]),/capacity/);
  reject(s,()=>move(s,[{sampleId:1,massNg:1e9+1}]),/Insufficient selected/);
  reject(s,()=>move(s,[{sampleId:1,massNg:1e6}],{endMs:H/2}),/rate budget/);
  reject(s,()=>move(s,[{sampleId:2,massNg:1e6}],{from:D,to:S}),/permission/);
  const r=move(s,[{sampleId:1,massNg:1e6}]);
  assert.equal(r.destinationMassNgAfter,1e9);
  reject(s,()=>move(s,[{sampleId:1,massNg:1e6}]),/capacity/);
});

test('protected legacy and foreign owners, unregistered routes and bad sample identities reject',()=>{
  const s=setup([water(1e9),water(Q,'body-water'),water(Q,'digestive-solvent',20,3)]);
  for(const role of ['body-water','digestive-food','waste-water','oxygen-supply','metabolic-water','water-output','hub:1','__proto__']) {
    reject(s,()=>move(s,[{sampleId:1,massNg:1e6}],{to:role}),/Protected or unsupported/);
    reject(s,()=>move(s,[{sampleId:1,massNg:1e6}],{from:role}),/Protected or unsupported/);
  }
  for(const sampleId of [2,3,999]) reject(s,()=>move(s,[{sampleId,massNg:1e6}]),/unauthorized/);
  reject(s,()=>move(s,[{sampleId:1,massNg:1e6},{sampleId:1,massNg:1e6}]),/Duplicate/);
  reject(s,()=>move(s,[{sampleId:1,massNg:1e6}],{agentId:3}),/Incompatible/);
});

test('invalid configuration and actual holdings fail closed; no owner creation or reinitialization',()=>{
  for(const config of [cfg(A,MAX+1),{...cfg(),compartments:[{role:S,capacityNg:1},{role:S,capacityNg:1}]},
    {...cfg(),compartments:[{role:S,capacityNg:1},{role:'body-water',capacityNg:1}]},
    {...cfg(),permissions:[{from:S,to:S,rateNgPerHour:1}]}, {...cfg(),permissions:[{from:S,to:D,rateNgPerHour:-1}]}]) {
    assert.throws(()=>setup([],config));
  }
  assert.throws(()=>setup([water(2e9)],cfg(A,1e9)),/capacity/);
  assert.throws(()=>setup([{...water(1e9),massKg:.0000000000005}]),/Noncanonical/);
  assert.throws(()=>setup([{...water(1e9),materialId:'sucrose',phase:'solid'}]),/Incompatible solvent/);
  const s=setup([]);
  assert.deepEqual(s.inventory.snapshot().samples,[]);
  assert.throws(()=>SolventTransport.initialize(s.inventory,s.physiology,cfg()),/already exists/);
  assert.throws(()=>SolventTransport.initialize(s.inventory,s.physiology,cfg(3)),/Unregistered body/);
});

test('actual staged split allocation failure rolls back prior whole transfer and interval',()=>{
  const initial=PhysicalInventory.initialize([water(1e9),water(125e9)]);
  const inventory=PhysicalInventory.restore({...initial.snapshot(),nextSampleId:Number.MAX_SAFE_INTEGER});
  const physiology=consumption(inventory);
  const s={inventory,physiology,transport:SolventTransport.initialize(inventory,physiology,cfg())};
  reject(s,()=>move(s,[{sampleId:1,massNg:1e9},{sampleId:2,massNg:1e6}]),/Invalid inventory integer/);
  assert.equal(inventory.get(1).ownerId,owner(S));
  assert.equal(s.transport.snapshot().throughMs,0);
  assert.equal(move(s,[{sampleId:1,massNg:1e9}]).status,'committed');
});

test('unrepresentable split failure does not publish prior planned whole movement',()=>{
  const s=setup([water(1e9),water(1e6)]);
  reject(s,()=>move(s,[{sampleId:1,massNg:1e9},{sampleId:2,massNg:18015}]),/remainder/);
  assert.equal(s.inventory.revision,0);
});

test('no-op advances time without physical revision; stale duplicate and skipped intervals reject',()=>{
  const s=setup();
  const original=req(s,[]);
  const r=s.transport.advance(original);
  assert.equal(r.status,'no-op');assert.equal(r.inventoryReceipt,null);
  assert.equal(r.inventoryRevision,0);assert.equal(s.transport.snapshot().throughMs,H);
  reject(s,()=>s.transport.advance(original),/interval/);
  reject(s,()=>move(s,[],{startMs:H+1}),/interval/);
  reject(s,()=>move(s,[],{endMs:H}),/interval/);
  const p=move(s,[{sampleId:1,massNg:1e9}]);
  assert.equal(p.inventoryRevision,1);
  reject(s,()=>move(s,[],{expectedInventoryRevision:0}),/Stale/);
  reject(s,()=>s.transport.advance({...original,expectedInventoryRevision:1}),/interval/);
});

test('paired restoration, independent individuals and legacy consumption remain compatible',()=>{
  const inventory=PhysicalInventory.initialize([
    water(1e9),water(125e9),water(1e9,S,25,3),
    {materialId:'water',phase:'liquid',massKg:.5,ownerId:'hub:1',temperatureC:20},
    {materialId:'sucrose',phase:'solid',massKg:.5,ownerId:'deposit:5',temperatureC:25},
  ]);
  const physiology=consumption(inventory,[2,3]);
  const s={inventory,physiology,transport:SolventTransport.initialize(inventory,physiology,cfg())};
  const other=SolventTransport.initialize(inventory,physiology,cfg(3));
  const before=physiology.snapshot();
  move(s,[{sampleId:1,massNg:1e9}]);
  assert.equal(other.massNg(S),1e9);assert.equal(other.snapshot().throughMs,0);
  assert.deepEqual(physiology.snapshot(),{...before,inventoryRevision:1});
  physiology.drink({kind:'drink',agentId:A,sourceOwnerId:'hub:1',materialId:'water',phase:'liquid',sequence:1,massKg:.25,expectedInventoryRevision:1});
  physiology.feed({kind:'feed',agentId:A,sourceOwnerId:'deposit:5',foodProfileId:F.id,sequence:1,massKg:.125,expectedInventoryRevision:2});
  physiology.advanceWaterTurnover({agentId:A,startMs:0,endMs:H,expectedInventoryRevision:3});
  const saved=save(s), resumed=restore(saved);
  assert.equal(save(resumed),saved);
  assert.equal(physiology.reservoirMassKg(A),.125);
  assert.equal(physiology.digestiveMassKg(A),.125);
  assert.equal(physiology.wasteMassKg('waste-water:10'),.125);
  assert.equal(physiology.getBody(A).lastSequence,1);
  assert.equal(physiology.getNutrition(A).lastFeedingSequence,1);
  const result=move(s,[{sampleId:2,massNg:18015000}]);
  assert.deepEqual(result,move(resumed,[{sampleId:2,massNg:18015000}]));
  assert.equal(save(s),save(resumed));
  reject(resumed,()=>move(resumed,[],{startMs:0,endMs:H}),/interval/);
  const d=JSON.parse(saved);
  for(const bad of [{...d.transport,version:2},{...d.transport,inventoryRevision:0},{...d.transport,throughMs:-1}]) {
    const i=PhysicalInventory.restore(d.inventory),c=PhysicalConsumption.restore(i,d.consumption);
    assert.throws(()=>SolventTransport.restore(i,c,bad));
  }
});

test('deterministic actual transport trace preserves all matter and modeled sensible energy',()=>{
  function run(){
    const s=setup([water(1e9,S,15),water(125e9,S,35),water(2e6,D,25),
      {materialId:'sucrose',phase:'solid',massKg:.125,temperatureC:25,ownerId:'digestive-food:2'}]);
    const initial=totals(s.inventory),body=s.physiology.getBody(A),nutrition=s.physiology.getNutrition(A);
    const rows=[];let maxErrorJ=0;
    for(const [sel,route] of [
      [[{sampleId:1,massNg:1e9},{sampleId:2,massNg:18015000}],{}],
      [[{sampleId:5,massNg:18015000}],{from:D,to:S}],
      [[{sampleId:2,massNg:1e6}],{}],
    ]){
      const r=move(s,sel,route);maxErrorJ=Math.max(maxErrorJ,Math.abs(conserved(s.inventory,initial)));
      rows.push({revision:r.inventoryRevision,movedNg:r.massNg,sourceNg:s.transport.massNg(S),destinationNg:s.transport.massNg(D),movements:r.movements});
    }
    assert.equal(s.physiology.getBody(A),body);
    assert.equal(s.physiology.getNutrition(A),nutrition);
    assert.equal(s.physiology.digestiveMassKg(A),.125);
    return {rows,maxErrorJ,initialEnergyJ:initial.energy,finalEnergyJ:totals(s.inventory).energy,
      totalWaterNg:initial.mass.water.toString(),snapshot:save(s)};
  }
  const report=run();assert.deepEqual(report,run());
  const {snapshot,...result}=report;
  assert.equal(typeof snapshot,'string');
  console.log('GAIA_FINE_SOLVENT_TRANSPORT '+JSON.stringify(result));
});
