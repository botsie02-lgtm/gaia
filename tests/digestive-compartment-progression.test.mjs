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

import {describeDigestiveAccounting,comparePendingFoodRetention} from '../.sim-test/biology/metabolism/digestive-progression.js';

const composition=(w,s,g=0,f=0)=>({version:1,kind:'aqueous-carbohydrate-composition-proposal',phase:'liquid-solution',
  reference:{schemaVersion:1,referenceId:'calorimetric-reference-candidate-v1'},temperatureMilliC:25000,pressurePa:100000,
  componentsNg:{'water-liquid':w,'sucrose-aqueous':s,'glucose-aqueous':g,'fructose-aqueous':f}});
const scenario=(overrides={})=>({bodyWaterNg:250e9,pureDigestiveWaterNg:125e9,pureAbsorbedWaterNg:0,
  crystallineFoodNg:125e9,lumen:[],totalWaterCapacityNg:500e9,combinedDigestiveCapacityNg:500e9,
  crystallineFoodCapacityNg:500e9,...overrides});
const compare=(s,p=fine(),q=interval(s))=>comparePendingFoodRetention(s.i,s.c,s.t,p,q);

test('hypothetical replacement preserves water, food matter and combined retention without freeing aggregate capacity',()=>{
  const b=describeDigestiveAccounting(scenario());
  const a=describeDigestiveAccounting(scenario({crystallineFoodNg:9375e7,pureDigestiveWaterNg:0,lumen:[composition(125e9,3125e7)]}));
  assert.equal(a.embeddedWaterNg,125e9);assert.equal(a.lumenMassNg,15625e7);
  assert.equal(a.retainedWaterNg,375e9);assert.equal(a.retainedFoodMatterNg,125e9);
  assert.equal(a.combinedDigestiveNg,250e9);
  for(const k of ['retainedWaterNg','retainedFoodMatterNg','combinedDigestiveNg','waterHeadroomNg','combinedHeadroomNg'])
    assert.equal(a[k],b[k]);
  assert.equal(a.crystallineHeadroomNg-b.crystallineHeadroomNg,3125e7);
  assert.equal(a.executable,false);assert.equal(a.metabolicEnergyCreditedJ,0);
  assert.deepEqual(a.blockers,[]);assert.ok(Object.isFrozen(a));
});
test('multiple proposed lumen compositions count only water species as water and all solutes as retained matter',()=>{
  const s=scenario({pureDigestiveWaterNg:0,crystallineFoodNg:0,pureAbsorbedWaterNg:25e9,
    lumen:[composition(50e9,20e9),composition(50e9,0,180156,180156)]});
  const a=describeDigestiveAccounting(s);
  assert.equal(a.embeddedWaterNg,100e9);assert.equal(a.soluteNg,20e9+360312);
  assert.equal(a.retainedWaterNg,375e9);assert.equal(a.combinedDigestiveNg,120e9+360312);
  assert.deepEqual(describeDigestiveAccounting(JSON.parse(JSON.stringify(s))),a);
  const b=describeDigestiveAccounting({...s,totalWaterCapacityNg:374e9,combinedDigestiveCapacityNg:120e9});
  assert.deepEqual(b.blockers,['aggregate-water-capacity','combined-digestive-capacity']);
  assert.equal(b.waterHeadroomNg,0);assert.equal(b.combinedHeadroomNg,0);
  assert.throws(()=>describeDigestiveAccounting({...s,crystallineFoodNg:1}),/grid/);
  assert.throws(()=>describeDigestiveAccounting({...s,lumen:[composition(1,2**50)]}),/range/);
  assert.throws(()=>describeDigestiveAccounting({...s,lumen:[{...composition(1,1),temperatureMilliC:37000}]}),/endpoint/);
});
test('actual competing selection: 1:1 reserve can permit movement despite pending reference-domain dissolution demand',()=>{
  const s=setup([sugar(.125),water(.25),water(.125,B)]);
  const p=fine({absorbedTargetNg:125e9});
  const before=save(s),x=compare(s,p);
  assert.equal(x.existing.plannedNg,125e9);assert.equal(x.retained.plannedNg,0);
  assert.equal(x.foregoneTransferNg,125e9);
  assert.equal(save(s),before);
  const selected=select({crystalNg:125e9});
  const initial=assess(s,formation(),selected);
  assert.equal(initial.conditionallyEligible,true);
  const other=restore(before);
  const actual=other.t.advance(compare(other,p).existing.request);
  assert.equal(actual.massNg,125e9);
  const reduced=assess(other,formation(),selected);
  assert.ok(reduced.blockers.includes('candidate-reference-domain'));
  assert.ok(!reduced.blockers.includes('saturation'));
  assert.equal(reduced.conditionalBudget,null);
  assert.equal(s.t.advance(x.retained.request).status,'no-op');
  assert.equal(s.i.revision,0);
  assert.deepEqual(ledger(s).mass,ledger(other).mass);
  assert.equal(s.c.retainedWaterBalances(A).totalNg,other.c.retainedWaterBalances(A).totalNg);
  assert.equal(initial.executable,false);assert.equal(initial.authorizedHeatJ,null);
  console.log('GAIA_DIGESTIVE_PROGRESSION_COMPETITION '+JSON.stringify({initial:initial.water,
    retained:s.c.retainedWaterBalances(A),transferred:other.c.retainedWaterBalances(A),movedNg:actual.massNg,
    reducedBlockers:reduced.blockers,metabolicEnergyCreditedJ:0}));
});
test('repeated actual no-op intervals preserve pending food and all solvent; no-food surplus moves once to target',()=>{
  const pending=setup([sugar(.0625),water(.125),water(.25,B)]);
  const free=setup([water(.125),water(.25,B)]);
  const p=fine({absorbedTargetNg:625e8});
  const trace=[];
  for(let k=0;k<4;k++){
    const start=k*H,end=(k+1)*H;
    if(k){completeInterval(pending,start,end);completeInterval(free,start,end);}
    for(const s of [pending,free]){
      const q=interval(s,start,end),before=save(s),copy=restore(before),x=compare(s,p,q);
      assert.deepEqual(compare(copy,p,q),x);
      const b=ledger(s),receipt=s.t.advance(x.retained.request);
      assert.deepEqual(copy.t.advance(compare(copy,p,q).retained.request),receipt);
      assert.equal(save(s),save(copy));assert.deepEqual(ledger(s).mass,b.mass);
      assert.equal(receipt.massNg,s===free&&k===0?625e8:0);
      trace.push({k,pending:s===pending,movedNg:receipt.massNg,water:s.c.retainedWaterBalances(A),revision:s.i.revision});
    }
  }
  assert.equal(pending.c.digestiveMassKg(A),.0625);
  assert.equal(pending.c.retainedWaterBalances(A).digestiveNg,125e9);
  assert.equal(free.c.retainedWaterBalances(A).absorbedNg,625e8);
  console.log('GAIA_DIGESTIVE_PROGRESSION_INTERVALS '+JSON.stringify(trace));
});
test('dry body, saturated absorbed pool, absent solvent, temperature and split failure remain bounded',()=>{
  const p=fine({absorbedTargetNg:250e9});
  const dry=setup([sugar(.03125),water(.125),water(.03125,B)]);
  assert.ok(compare(dry,p).existing.blockers.includes('body-water-reserve'));
  const full=setup([water(.125),water(.25,D),water(.0625,B)]);
  assert.ok(compare(full,p).retained.blockers.includes('absorbed-target-or-capacity'));
  const empty=setup([sugar(.125),water(.25,B)]);
  assert.equal(compare(empty,p).retained.plannedNg,0);
  const hot=setup([water(.125,S,37),water(.25,B)]);
  assert.ok(compare(hot,p).retained.blockers.includes('sample-temperature'));
  const tiny=setup([water(.001),water(.25,B)]);
  assert.ok(compare(tiny,fine({absorbedTargetNg:1})).retained.blockers.includes('unrepresentable-split'));
  const s=setup([sugar(.0625),water(.125),water(.25,B)]);
  const q=interval(s),x=compare(s,p,q);
  s.t.advance(x.retained.request);
  reject(s,()=>compare(s,p,q),/interval/);
});
test('two actual individuals share inventory revision but cannot borrow each other’s solvent or transport cursor',()=>{
  const ids=[2,3],owner=(kind,id)=>kind+':'+id;
  const i=PhysicalInventory.initialize([sugar(.0625),water(.125),water(.25,B),
    water(.125,owner('metabolism-digestive-solvent',3)),water(.25,owner('body-water',3))]);
  const c=PhysicalConsumption.initialize(i,['hub:1'],ids.map(agentId=>({agentId,config:{capacityKg:.5,thirstReliefPerKg:1},
    physiology:createBiologicalState({hunger:.75,thirst:.75,fatigue:.25,condition:.875})})),undefined,
    {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:ids.map(agentId=>({agentId,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2}))},
    ids.map(agentId=>({agentId,digestiveCapacityNg:250e9,absorbedCapacityNg:250e9,totalWaterCapacityNg:500e9,rateNgPerHour:250e9})));
  const ts=ids.map(agentId=>SolventTransport.initialize(i,c,{agentId,
    compartments:[{role:'digestive-solvent',capacityNg:250e9},{role:'absorbed-nutrients',capacityNg:250e9}],
    permissions:[{from:'digestive-solvent',to:'absorbed-nutrients',rateNgPerHour:125e9}]}));
  const p=id=>fine({absorbedTargetNg:625e8,provisioningPolicy:{...fine().provisioningPolicy,agentId:id}});
  const snapshot=()=>JSON.stringify({i:i.snapshot(),c:c.snapshot(),t:ts.map(t=>t.snapshot())});
  const mass=ledger({i}).mass;
  for(let k=0;k<2;k++){
    for(const [index,id] of ids.entries()){
      const q={startMs:k*H,endMs:(k+1)*H,expectedInventoryRevision:i.revision};
      c.provisionDigestiveSolvent({kind:'provision-digestive-solvent',agentId:id,...q,selections:[]});
      const x=comparePendingFoodRetention(i,c,ts[index],p(id),q),before=snapshot();
      assert.throws(()=>comparePendingFoodRetention(i,c,ts[1-index],p(id),q),/identity or interval/);
      assert.equal(snapshot(),before);
      const receipt=ts[index].advance(x.retained.request);
      assert.equal(receipt.massNg,id===3&&k===0?625e8:0);
    }
  }
  assert.deepEqual(ledger({i}).mass,mass);
  assert.equal(c.retainedWaterBalances(2).digestiveNg,125e9);
  assert.equal(c.retainedWaterBalances(2).absorbedNg,0);
  assert.equal(c.retainedWaterBalances(3).digestiveNg,625e8);
  assert.equal(c.retainedWaterBalances(3).absorbedNg,625e8);
  assert.equal(i.revision,1);
  console.log('GAIA_DIGESTIVE_PROGRESSION_INDIVIDUALS '+JSON.stringify({revision:i.revision,water:ids.map(id=>c.retainedWaterBalances(id))}));
});
