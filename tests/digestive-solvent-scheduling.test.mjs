import test from 'node:test';
import assert from 'node:assert/strict';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption,SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {createBiologicalState} from '../.sim-test/biology/index.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {SolventTransport,transportKgToNg as ng} from '../.sim-test/biology/metabolism/solvent-transport.js';
import {createDigestiveSolventPolicy,planDigestiveSolventInterval,scheduleDigestiveSolventInterval} from '../.sim-test/biology/metabolism/solvent-scheduling.js';
import {CONSUMPTION_QUANTUM_NG as Q,MS_PER_HOUR as H} from '../.sim-test/biology/metabolism/compartments.js';

const A=2,B='body-water:2',S='metabolism-digestive-solvent:2',D='metabolism-absorbed-nutrients:2',W='waste-water:2';
const water=(massKg,ownerId=B,temperatureC=20)=>({materialId:'water',phase:'liquid',massKg,ownerId,temperatureC});
const sugar=(massKg,ownerId='digestive-food:2')=>({materialId:'sucrose',phase:'solid',massKg,ownerId,temperatureC:25});
const policy=(overrides={})=>createDigestiveSolventPolicy({version:1,agentId:A,solventToFoodPermille:1000,
  maxTargetNg:250e9,bodyReserveQuanta:64,maxSelections:64,...overrides});
function authority(i,{loss=undefined,rate=625e8,cap=250e9,total=500e9,enabled=true,agents=[A]}={}){
  return PhysicalConsumption.initialize(i,['hub:1'],agents.map(agentId=>({agentId,
    config:{capacityKg:.5,thirstReliefPerKg:1},physiology:createBiologicalState({hunger:.75,thirst:.75,fatigue:.25,condition:.875})})),
    loss===undefined?undefined:{wasteOwners:[W],individuals:agents.map(agentId=>({agentId,wasteOwnerId:W,lossMilligramsPerHour:loss}))},
    {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:agents.map(agentId=>({
      agentId,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2}))},
    enabled?agents.map(agentId=>({agentId,digestiveCapacityNg:cap,absorbedCapacityNg:250e9,totalWaterCapacityNg:total,rateNgPerHour:rate})):undefined);
}
function setup(samples=[water(.25),sugar(.125)],opts={}){const i=PhysicalInventory.initialize(samples);return {i,c:authority(i,opts)};}
function interval(s,duration=H,agentId=A){const startMs=s.c.getSolventProvisioning(agentId).throughMs;return {startMs,endMs:startMs+duration,expectedInventoryRevision:s.i.revision};}
const plan=(s,p=policy(),q=interval(s))=>planDigestiveSolventInterval(s.i,s.c,p,q);
const advance=(s,p=policy(),q=interval(s))=>scheduleDigestiveSolventInterval(s.i,s.c,p,q);
const save=s=>JSON.stringify({i:s.i.snapshot(),c:s.c.snapshot(),t:s.t?.snapshot()});
function restore(value){const d=JSON.parse(value),i=PhysicalInventory.restore(d.i),c=PhysicalConsumption.restore(i,d.c);return {i,c,...(d.t?{t:SolventTransport.restore(i,c,d.t)}:{})};}
function reject(s,fn,pattern){const before=save(s);assert.throws(fn,pattern);assert.equal(save(s),before);}
const loss=(s,startMs,endMs)=>s.c.advanceWaterTurnover({agentId:A,startMs,endMs,expectedInventoryRevision:s.i.revision});
const drink=(s,sequence,massKg)=>s.c.drink({kind:'drink',agentId:A,sourceOwnerId:'hub:1',materialId:'water',phase:'liquid',sequence,massKg,expectedInventoryRevision:s.i.revision});
const feed=s=>s.c.feed({kind:'feed',agentId:A,sourceOwnerId:'deposit:5',foodProfileId:F.id,sequence:1,massKg:.125,expectedInventoryRevision:s.i.revision});
function ledger(s){
  let energy=0,carry=0;const masses={};
  for(const x of s.i.snapshot().samples){
    masses[x.materialId]=(masses[x.materialId]??0n)+BigInt(ng(x.massKg));
    const y=sensibleEnergyJ(x)-carry,next=energy+y;carry=(next-energy)-y;energy=next;
  }
  return {masses,energy};
}
function conserve(s,initial){
  const now=ledger(s);assert.deepEqual(now.masses,initial.masses);
  const error=Math.abs(now.energy-initial.energy);
  assert.ok(error<=1e-12*Math.max(1,initial.energy));return error;
}

test('policy validation and disabled mode do not enable provisioning implicitly',()=>{
  const s=setup(undefined,{enabled:false});
  const before=save(s);
  assert.equal(s.c.snapshot().solventProvisioning,undefined);
  assert.throws(()=>advance(s,policy(),{startMs:0,endMs:H,expectedInventoryRevision:0}),/not registered/);
  assert.equal(save(s),before);
  for(const invalid of [{version:2},{maxSelections:0},{maxSelections:65},{solventToFoodPermille:-1},
    {solventToFoodPermille:10001},{bodyReserveQuanta:.5},{maxTargetNg:Infinity},{agentId:0}]) assert.throws(()=>policy(invalid));
  assert.ok(Object.isFrozen(policy()));
});

test('planning is read-only and stable ID selection uses whole samples then a single partial grid split',()=>{
  const s=setup([water(.03125,B,15),water(.25,B,35),sugar(.125)]);
  const before=save(s),body=s.c.getBody(A),nutrition=s.c.getNutrition(A);
  const p=plan(s);assert.equal(save(s),before);assert.deepEqual(plan(s),p);
  assert.equal(p.targetNg,125e9);assert.equal(p.plannedNg,625e8);
  assert.deepEqual(p.request.selections,[{sampleId:1,massKg:.03125},{sampleId:2,massKg:.03125}]);
  assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.request.selections[0]));
  const initial=ledger(s),r=advance(s);
  assert.deepEqual(r.proposal,p);assert.equal(r.receipt.massNg,p.plannedNg);
  assert.deepEqual(r.receipt.movements.map(x=>[x.sampleId,x.transferredSampleId,x.remainingMassKg,x.temperatureC]),[[1,1,0,15],[2,4,.21875,35]]);
  assert.equal(s.c.getBody(A),body);assert.equal(s.c.getNutrition(A),nutrition);
  assert.equal(s.c.reservoirMassKg(A),.21875);conserve(s,initial);
});

test('absent food, empty body, existing solvent and zero ratio produce explicit no-op intervals',()=>{
  for(const [samples,p,factor] of [
    [[water(.25)],policy(),'no-food'],
    [[sugar(.125)],policy(),'body-availability-or-reserve'],
    [[water(.125),sugar(.125),water(.125,S)],policy(),'target-met'],
    [[water(.25),sugar(.125)],policy({solventToFoodPermille:0}),'target-met'],
  ]){
    const s=setup(samples),b=s.i.snapshot(),r=advance(s,p);
    assert.equal(r.receipt.status,'no-op');assert.equal(r.receipt.inventoryReceipt,null);
    assert.equal(r.receipt.massNg,0);assert.deepEqual(s.i.snapshot(),b);
    assert.equal(s.c.getSolventProvisioning(A).throughMs,H);
    assert.ok(r.proposal.limitingFactors.includes(factor));
  }
});

test('rate, destination capacity, grid deficit and configured target cap never round upward',()=>{
  const s=setup([water(.25),sugar(.25),water(.0625,S)],{cap:625e8+Q+1,rate:250e9});
  const r=advance(s,policy({bodyReserveQuanta:0}));assert.equal(r.receipt.massNg,Q);
  assert.equal(r.receipt.after.digestiveNg,625e8+Q);
  const next=advance(s,policy({bodyReserveQuanta:0}));
  assert.equal(next.receipt.massNg,0);assert.ok(next.proposal.limitingFactors.includes('sub-grid-deficit'));
  const short=setup();assert.equal(advance(short,policy(),interval(short,1)).receipt.massNg,0);
  const capped=setup();assert.equal(advance(capped,policy({maxTargetNg:3*Q+1})).receipt.massNg,3*Q);
  const zero=setup(undefined,{rate:0});assert.equal(advance(zero).receipt.massNg,0);
});

test('selection budget stops a fragmented transfer without scanning for larger later samples',()=>{
  const s=setup([water(1/1024),water(1/1024),water(.25),sugar(.125)]);
  const r=advance(s,policy({maxSelections:2,bodyReserveQuanta:0}));
  assert.equal(r.receipt.massNg,2*Q);assert.deepEqual(r.receipt.movements.map(x=>x.sampleId),[1,2]);
  assert.ok(r.proposal.limitingFactors.includes('selection-budget'));
  assert.equal(s.i.get(3).ownerId,B);
  assert.equal(advance(s).receipt.massNg,625e8);
});

test('turnover must commit the same interval first, and only remaining water can provision',()=>{
  const s=setup([water(.125),sugar(.25)],{loss:62500});
  reject(s,()=>advance(s),/Turnover must complete/);
  loss(s,0,H);
  const t=s.c.getWaterTurnover(A),r=advance(s);
  assert.equal(r.receipt.massNg,0);assert.equal(s.c.reservoirMassKg(A),.0625);
  assert.equal(s.c.getWaterTurnover(A),t);
  reject(s,()=>advance(s),/Turnover must complete/);
  loss(s,H,2*H);
  const empty=advance(s);assert.equal(empty.receipt.massNg,0);assert.equal(s.c.reservoirMassKg(A),0);
});

test('fractional turnover carry reserves one grid quantum even with zero configured reserve',()=>{
  const s=setup([water(2/1024),sugar(.125)],{loss:125000,rate:500e9});
  const duration=9375;loss(s,0,duration);
  const t=s.c.getWaterTurnover(A);assert.ok(t.carryNumerator>0);
  // High rate still limits to one available quantum above the carry reserve.
  const r=advance(s,policy({bodyReserveQuanta:0}),interval(s,duration));
  assert.equal(r.proposal.effectiveReserveQuanta,1);
  assert.equal(r.receipt.massNg,Q);assert.equal(s.c.reservoirMassKg(A),1/1024);
  assert.equal(s.c.getWaterTurnover(A),t);assert.equal(save(restore(save(s))),save(s));
  loss(s,duration,2*duration);
  const no=advance(s,policy({bodyReserveQuanta:0}),interval(s,duration));
  assert.equal(no.receipt.massNg,0);assert.equal(s.c.reservoirMassKg(A),1/1024);
});

test('aggregate water cap and off-grid solvent holdings distinguish internal movement from drinking headroom',()=>{
  const s=setup([water(.375),water(.125,S),water(.25,'hub:1'),sugar(.25)],{rate:250e9});
  assert.equal(advance(s).receipt.massNg,125e9);
  assert.equal(s.c.retainedWaterBalances(A).totalNg,500e9);
  reject(s,()=>drink(s,1,.125),/total retained water capacity/);
  assert.equal(s.c.getBody(A).lastSequence,0);
  const off=setup([water(.25),water(.124999999999,S),sugar(.125)]);
  assert.equal(advance(off).receipt.massNg,0);assert.equal(off.c.retainedWaterBalances(A).digestiveNg,124999999999);
});

test('paired identity, stale revision, invalid interval and replay reject without effects',()=>{
  const s=setup(),other=setup(),q=interval(s);
  reject(s,()=>planDigestiveSolventInterval(other.i,s.c,policy(),q),/Mismatched paired inventory/);
  reject(s,()=>advance(s,policy(),{...q,expectedInventoryRevision:1}),/Stale/);
  reject(s,()=>advance(s,policy(),{...q,startMs:1}),/interval/);
  reject(s,()=>advance(s,policy(),{...q,endMs:0}),/interval/);
  advance(s);
  reject(s,()=>advance(s,policy(),{...q,expectedInventoryRevision:s.i.revision}),/interval/);
});

test('actual late allocation failure leaves staged whole transfer and scheduling cursor unchanged',()=>{
  const i0=PhysicalInventory.initialize([water(.03125),water(.25),sugar(.125)]);
  const i=PhysicalInventory.restore({...i0.snapshot(),nextSampleId:Number.MAX_SAFE_INTEGER});
  const s={i,c:authority(i)};
  reject(s,()=>advance(s),/Invalid inventory integer/);
  assert.equal(s.i.get(1).ownerId,B);assert.equal(s.c.getSolventProvisioning(A).throughMs,0);
  const r=advance(s,policy({maxSelections:1}));
  assert.equal(r.receipt.massNg,3125e7);assert.equal(s.i.get(1).ownerId,S);
});

test('paired restoration and independent individuals retain authority-owned scheduling cursors',()=>{
  const s=setup([water(.25),sugar(.125),water(.25,'body-water:3'),sugar(.125,'digestive-food:3')],{agents:[2,3]});
  advance(s);
  assert.equal(s.c.getSolventProvisioning(3).throughMs,0);
  const p3=policy({agentId:3});advance(s,p3,interval(s,H,3));
  const saved=save(s),resumed=restore(saved);
  assert.equal(save(resumed),saved);
  const p=policy();assert.deepEqual(advance(s,p),advance(resumed,createDigestiveSolventPolicy(JSON.parse(JSON.stringify(p)))));
  assert.equal(save(s),save(resumed));
});

test('actual multi-interval finite lifecycle after turnover and before fine transport is deterministic',()=>{
  function run(){
    let s=setup([water(.375,'hub:1',15),sugar(.25,'deposit:5')],{loss:62500});
    const initial=ledger(s),p=policy(),rows=[];let maxErrorJ=0;
    drink(s,1,.25);feed(s);
    s.t=SolventTransport.initialize(s.i,s.c,{agentId:A,compartments:[{role:'digestive-solvent',capacityNg:250e9},
      {role:'absorbed-nutrients',capacityNg:250e9}],permissions:[{from:'digestive-solvent',to:'absorbed-nutrients',rateNgPerHour:250e9}]});
    for(let n=0;n<4;n++){
      if(n===1)drink(s,2,.125);
      const t=loss(s,n*H,(n+1)*H);
      const b=s.c.getBody(A),f=s.c.getNutrition(A),l=s.c.getWaterTurnover(A);
      const r=advance(s,p);assert.equal(s.c.getBody(A),b);assert.equal(s.c.getNutrition(A),f);assert.equal(s.c.getWaterTurnover(A),l);
      const select=n===0?[{sampleId:r.receipt.movements[0].transferredSampleId,massNg:18015000}]:[];
      const fine=s.t.advance({kind:'solvent-transport',agentId:A,from:'digestive-solvent',to:'absorbed-nutrients',
        startMs:n*H,endMs:(n+1)*H,expectedInventoryRevision:s.i.revision,selections:select});
      maxErrorJ=Math.max(maxErrorJ,conserve(s,initial));
      rows.push({interval:n+1,revision:s.i.revision,turnoverNg:ng(t.massKg),provisionedNg:r.receipt.massNg,
        fineNg:fine.massNg,...s.c.retainedWaterBalances(A),wasteNg:ng(s.c.wasteMassKg(W)),
        sourceNg:s.i.forOwner('hub:1').reduce((a,x)=>a+ng(x.massKg),0),limits:r.proposal.limitingFactors});
      if(n===1)s=restore(save(s));
    }
    assert.equal(s.c.reservoirMassKg(A),0);assert.equal(s.c.getBody(A).lastSequence,2);assert.equal(s.c.getNutrition(A).lastFeedingSequence,1);
    assert.equal(s.c.digestiveMassKg(A),.125);
    assert.deepEqual(rows.map(x=>x.provisionedNg),[625e8,625e8,0,0]);
    assert.equal(rows[3].digestiveNg,124981985000);assert.equal(rows[3].absorbedNg,18015000);assert.equal(rows[3].wasteNg,250e9);
    reject(s,()=>drink(s,3,.125),/Insufficient liquid water/);
    return {rows,maxErrorJ,initialEnergyJ:initial.energy,finalEnergyJ:ledger(s).energy,waterNg:initial.masses.water.toString(),snapshot:save(s)};
  }
  const a=run();assert.deepEqual(a,run());const {snapshot,...report}=a;assert.equal(typeof snapshot,'string');
  console.log('GAIA_DIGESTIVE_SOLVENT_SCHEDULING '+JSON.stringify(report));
});
