import test from 'node:test';
import assert from 'node:assert/strict';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption,SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {createBiologicalState} from '../.sim-test/biology/index.js';
import {SolventTransport,transportKgToNg as ng} from '../.sim-test/biology/metabolism/solvent-transport.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {observeDigestiveBoundary,assessDigestiveFormation} from '../.sim-test/biology/metabolism/digestive-reaction-eligibility.js';
import {planFineSolventSelection} from '../.sim-test/biology/metabolism/fine-solvent-selection.js';
import {CONSUMPTION_QUANTUM_NG as Q,MS_PER_HOUR as H} from '../.sim-test/biology/metabolism/compartments.js';

const A=2,B='body-water:2',FOD='digestive-food:2',S='metabolism-digestive-solvent:2',D='metabolism-absorbed-nutrients:2',W='waste-water:2';
const water=(massKg,ownerId=S,temperatureC=25)=>({materialId:'water',phase:'liquid',massKg,ownerId,temperatureC});
const sugar=(massKg,ownerId=FOD,temperatureC=25)=>({materialId:'sucrose',phase:'solid',massKg,ownerId,temperatureC});
const formation=(overrides={})=>({version:1,agentId:A,maxCrystalNgPerHour:125e9,proposedProductCapacityNg:500e9,
  combinedDigestiveCapacityNg:500e9,minBodyWaterNg:625e8,minFreeDigestiveSolventNg:0,
  minTemperatureMilliC:20000,maxTemperatureMilliC:30000,...overrides});
const fine=(overrides={})=>({version:1,provisioningPolicy:{version:1,agentId:A,solventToFoodPermille:1000,
  maxTargetNg:250e9,bodyReserveQuanta:64,maxSelections:64},minDigestiveReserveNg:0,minBodyWaterNg:625e8,
  absorbedTargetNg:18015000,maxSelections:64,minTemperatureMilliC:20000,maxTemperatureMilliC:30000,...overrides});
function setup(samples=[sugar(.125),water(.125),water(.25,B)],{turnover=false,permission=true,rate=250e9,complete=true}={}){
  const i=PhysicalInventory.initialize(samples);
  const c=PhysicalConsumption.initialize(i,['hub:1'],[{agentId:A,config:{capacityKg:.5,thirstReliefPerKg:1},
    physiology:createBiologicalState({hunger:.75,thirst:.75,fatigue:.25,condition:.875})}],
    turnover?{wasteOwners:[W],individuals:[{agentId:A,wasteOwnerId:W,lossMilligramsPerHour:62500}]}:undefined,
    {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:[{agentId:A,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2}]},
    [{agentId:A,digestiveCapacityNg:250e9,absorbedCapacityNg:250e9,totalWaterCapacityNg:500e9,rateNgPerHour:250e9}]);
  const t=SolventTransport.initialize(i,c,{agentId:A,compartments:[{role:'digestive-solvent',capacityNg:250e9},{role:'absorbed-nutrients',capacityNg:250e9}],
    permissions:permission?[{from:'digestive-solvent',to:'absorbed-nutrients',rateNgPerHour:rate}]:[]});
  const s={i,c,t};
  if(complete)completeInterval(s,0,H,turnover);
  return s;
}
function completeInterval(s,startMs,endMs,turnover=false){
  if(turnover)s.c.advanceWaterTurnover({agentId:A,startMs,endMs,expectedInventoryRevision:s.i.revision});
  return s.c.provisionDigestiveSolvent({kind:'provision-digestive-solvent',agentId:A,startMs,endMs,expectedInventoryRevision:s.i.revision,selections:[]});
}
const interval=(s,startMs=0,endMs=H)=>({startMs,endMs,expectedInventoryRevision:s.i.revision});
const select=(overrides={})=>({crystalSampleId:1,solventSampleId:2,crystalNg:3125e7,...overrides});
const assess=(s,p=formation(),sel=select(),q=interval(s))=>assessDigestiveFormation(s.i,s.c,p,q,sel);
const plan=(s,p=fine(),q=interval(s))=>planFineSolventSelection(s.i,s.c,s.t,p,q);
const save=s=>JSON.stringify({i:s.i.snapshot(),c:s.c.snapshot(),t:s.t.snapshot()});
function restore(value){const a=JSON.parse(value),i=PhysicalInventory.restore(a.i),c=PhysicalConsumption.restore(i,a.c);return {i,c,t:SolventTransport.restore(i,c,a.t)};}
function reject(s,fn,pattern){const before=save(s);assert.throws(fn,pattern);assert.equal(save(s),before);}
function ledger(s){
  const mass={};let e=0,correction=0;
  for(const x of s.i.snapshot().samples){mass[x.materialId]=(mass[x.materialId]??0n)+BigInt(ng(x.massKg));
    const y=sensibleEnergyJ(x)-correction,n=e+y;correction=(n-e)-y;e=n;}
  return {mass,e};
}
test('actual retained food and pure solvent give a conditional reference assessment, never execution',()=>{
  const s=setup(),before=save(s),p=assess(s);
  assert.equal(p.conditionallyEligible,true);assert.equal(p.executable,false);assert.equal(p.authorizedHeatJ,null);
  assert.deepEqual(p.blockers,['no-authorized-heat-settlement','no-biological-composite-executor']);
  assert.equal(p.foodNg,125e9);assert.equal(p.crystalNg,3125e7);assert.equal(p.waterNg,125e9);
  assert.equal(p.crystalRemainingNg,9375e7);assert.equal(p.projectedCompositeNg,15625e7);
  assert.equal(p.conditionalBudget.referenceId,'calorimetric-reference-candidate-v1');
  assert.ok(p.conditionalBudget.requiredHeatIntoSystemJ>0);assert.equal(p.conditionalBudget.executable,false);
  assert.equal(p.conditionalProperties.totalMassNg,p.projectedCompositeNg);
  assert.equal(p.metabolicEnergyCreditedJ,0);assert.equal(s.c.digestiveMassKg(A),.125);
  assert.deepEqual(assess(s),p);assert.equal(save(s),before);
  assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.blockers));
});
test('saturation and candidate energy domain are distinct, no warm reservoir is inferred',()=>{
  const concentrated=setup([sugar(.125),water(.125),water(.25,B),water(.125,'hub:1',30)]);
  const x=assess(concentrated,formation(),select({crystalNg:125e9}));
  assert.ok(x.blockers.includes('candidate-reference-domain'));assert.ok(!x.blockers.includes('saturation'));
  assert.equal(x.conditionalBudget,null);
  const saturated=setup([sugar(.125),water(.03125),water(.25,B)]);
  const y=assess(saturated,formation(),select({crystalNg:125e9}));
  assert.ok(y.blockers.includes('saturation'));assert.equal(y.executable,false);
  const warm=assess(concentrated);
  assert.ok(warm.conditionalBudget.requiredHeatIntoSystemJ>0);assert.equal(warm.authorizedHeatJ,null);
});
test('scenario temperature, exact reference endpoints, capacity, reserve and rate screen independently',()=>{
  const s=setup();
  for(const [overrides,reason] of [[{minTemperatureMilliC:26000},'scenario-temperature'],
    [{proposedProductCapacityNg:1},'proposed-product-capacity'],[{combinedDigestiveCapacityNg:249e9},'combined-digestive-capacity'],
    [{minFreeDigestiveSolventNg:1},'free-solvent-reserve'],[{minBodyWaterNg:251e9},'body-water-reserve'],
    [{maxCrystalNgPerHour:0},'formation-rate']]){
    const p=assess(s,formation(overrides));assert.equal(p.conditionallyEligible,false);assert.ok(p.blockers.includes(reason));
  }
  const hot=setup([sugar(.125,FOD,37),water(.125),water(.25,B)]);
  const p=assess(hot);assert.ok(p.blockers.includes('scenario-temperature'));assert.ok(p.blockers.includes('candidate-endpoint-temperature'));assert.equal(p.conditionalBudget,null);
  const cool=setup([sugar(.125,FOD,24),water(.125),water(.25,B)]);
  assert.ok(assess(cool).blockers.includes('candidate-endpoint-temperature'));
});
test('missing stock and foreign, duplicate, off-grid or excessive selected mass cannot be authorized',()=>{
  const s=setup([sugar(.125),water(.125),water(.25,B),water(.125,'hub:1')]);
  reject(s,()=>assess(s,formation(),select({solventSampleId:4})),/Unauthorized/);
  reject(s,()=>assess(s,formation(),select({solventSampleId:1})),/Unauthorized/);
  reject(s,()=>assess(s,formation(),select({crystalNg:1})),/legacy grid/);
  assert.ok(assess(s,formation(),select({crystalNg:250e9})).blockers.includes('insufficient-crystal'));
  const empty=setup([water(.25,B)]);
  const b=observeDigestiveBoundary(empty.i,empty.c,A,interval(empty));
  assert.equal(b.foodKg,0);assert.equal(b.water.digestiveNg,0);
  reject(empty,()=>assess(empty),/Unauthorized/);
});
test('turnover and provisioning must precede observation; stale and mismatched inventory reject',()=>{
  const s=setup(undefined,{turnover:true,complete:false});
  reject(s,()=>assess(s),/must complete/);
  completeInterval(s,0,H,true);
  assert.equal(assess(s).water.bodyNg,1875e8);
  reject(s,()=>assess(s,formation(),select(),{...interval(s),expectedInventoryRevision:0}),/stale/);
  const other=setup();
  reject(s,()=>assessDigestiveFormation(other.i,s.c,formation(),interval(other),select()),/Mismatched paired/);
  reject(s,()=>assess(s,formation(),select(),interval(s,H,2*H)),/must complete/);
});
test('fine selection reserves food-linked solvent and body water, not abstract hunger or thirst',()=>{
  const s=setup();const before=save(s);
  const p=plan(s);assert.equal(p.plannedNg,0);assert.equal(p.digestiveReserveNg,125e9);
  assert.ok(p.blockers.includes('digestive-reserve'));assert.equal(save(s),before);
  const r=s.t.advance(p.request);assert.equal(r.status,'no-op');assert.equal(s.i.revision,0);
  reject(s,()=>plan(s),/interval/);
  const dry=setup([sugar(.0625),water(.125),water(.03125,B)]);
  assert.ok(plan(dry).blockers.includes('body-water-reserve'));assert.equal(plan(dry).plannedNg,0);
});
test('deterministic actual fine transport of surplus delegates to existing authority and preserves physiology',()=>{
  const s=setup([sugar(.0625),water(.125),water(.25,B)]);
  const initial=ledger(s),before=save(s),body=s.c.getBody(A),nutrition=s.c.getNutrition(A);
  const p=plan(s);assert.deepEqual(plan(s),p);assert.equal(save(s),before);
  assert.equal(p.plannedNg,18015000);assert.deepEqual(p.request.selections,[{sampleId:2,massNg:18015000}]);
  const resumed=restore(before);assert.deepEqual(plan(resumed),p);
  const receipt=s.t.advance(p.request);assert.deepEqual(resumed.t.advance(plan(resumed).request),receipt);
  assert.equal(save(s),save(resumed));assert.equal(s.c.getBody(A),body);assert.equal(s.c.getNutrition(A),nutrition);
  const after=ledger(s),balances=s.c.retainedWaterBalances(A);
  assert.deepEqual(after.mass,initial.mass);assert.equal(balances.digestiveNg,124981985000);
  assert.equal(balances.absorbedNg,18015000);assert.equal(balances.totalNg,375e9);
  assert.ok(Math.abs(after.e-initial.e)<=1e-12*Math.max(1,initial.e));
  console.log('GAIA_DIGESTIVE_REACTION_FOUNDATION '+JSON.stringify({
    reference:assess(restore(before)).conditionalBudget,transport:{plannedNg:p.plannedNg,actualNg:receipt.massNg,
      balances,initialEnergyJ:initial.e,finalEnergyJ:after.e,errorJ:Math.abs(after.e-initial.e),waterNg:initial.mass.water.toString()},
    executableReaction:false,metabolicEnergyCreditedJ:0}));
});
test('fine rate and target capacity clamp; absent route or foreign executor fails closed',()=>{
  const s=setup([sugar(.03125),water(.125),water(.25,B)],{rate:125e9});
  const p=plan(s,fine({absorbedTargetNg:250e9,minDigestiveReserveNg:625e8}));
  assert.equal(p.plannedNg,625e8);assert.equal(p.digestiveReserveNg,625e8);
  const full=setup([water(.125),water(.25,D),water(.0625,B)]);
  assert.equal(plan(full).plannedNg,0);assert.ok(plan(full).blockers.includes('absorbed-target-or-capacity'));
  const denied=setup(undefined,{permission:false});reject(denied,()=>plan(denied),/permission/);
  const other=setup();
  reject(s,()=>planFineSolventSelection(s.i,s.c,other.t,fine(),interval(s)),/Mismatched paired transport/);
  const limited=setup([water(.125),water(.25,B)],{rate:0});
  assert.equal(plan(limited).plannedNg,0);
});
test('fine selection stops on unresolved split or ineligible temperature, never rounds or skips',()=>{
  const s=setup([water(.001),water(.125),water(.25,B)]);
  const p=plan(s,fine({absorbedTargetNg:1}));
  assert.equal(p.plannedNg,0);assert.ok(p.blockers.includes('unrepresentable-split'));
  const t=setup([water(.125,S,31),water(.125),water(.25,B)]);
  const q=plan(t,fine({absorbedTargetNg:125e9}));
  assert.equal(q.plannedNg,0);assert.ok(q.blockers.includes('sample-temperature'));
});
test('fine stable whole-sample prefix respects selection budget and rejects stale committed request',()=>{
  const s=setup([water(.03125),water(.03125),water(.125),water(.25,B)]);
  const p=plan(s,fine({absorbedTargetNg:125e9,maxSelections:2}));
  assert.deepEqual(p.request.selections,[{sampleId:1,massNg:3125e7},{sampleId:2,massNg:3125e7}]);
  assert.ok(p.blockers.includes('selection-budget'));assert.equal(s.t.advance(p.request).massNg,625e8);
  reject(s,()=>s.t.advance(p.request),/interval/);
  completeInterval(s,H,2*H);
  const q=plan(s,fine({absorbedTargetNg:125e9}),interval(s,H,2*H));
  assert.equal(q.plannedNg,625e8);assert.equal(q.request.selections[0].sampleId,3);
});
