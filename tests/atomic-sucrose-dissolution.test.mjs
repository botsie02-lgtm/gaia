import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { describePhysicalSolution, isSolutionSample, LOCAL_SOLUTION_ENERGY } from '../.sim-test/chemistry/physical-dissolution.js';
import { planEnergyBudget } from '../.sim-test/physics/energy-accounting.js';
import { stepThermalContact } from '../.sim-test/thermal/index.js';
import { combineSamples } from '../.sim-test/materials/index.js';
import { captureChemicalBoundary } from '../.sim-test/diagnostics/chemical-transformation-audit.js';
import { captureConsumption } from '../.sim-test/diagnostics/consumption-audit.js';
import { captureNutrition } from '../.sim-test/diagnostics/nutrition-audit.js';

const config=Object.freeze({crystalOwnerId:'solution:crystal',solventOwnerId:'solution:solvent',
 heatOwnerId:'solution:heat',productOwnerId:'solution:product',productCapacityNg:3_000_000_000_000,pressurePa:100000});
const crystal=(massKg=.002,temperatureC=25,ownerId=config.crystalOwnerId)=>({ownerId,materialId:'sucrose',phase:'solid',massKg,temperatureC});
const solvent=(massKg=1,temperatureC=25,ownerId=config.solventOwnerId)=>({ownerId,materialId:'water',phase:'liquid',massKg,temperatureC});
const heat=(massKg=.01,temperatureC=30)=>solvent(massKg,temperatureC,config.heatOwnerId);
const setup=(samples=[crystal(),solvent(),heat(),solvent()],c=config)=>PhysicalInventory.initializeSolutionExperiment(samples,c);
const request=(inv,patch={})=>({kind:'dissolve-sucrose-local',expectedRevision:inv.revision,crystalSampleId:1,
 solventSampleId:2,heatSampleId:3,crystalOwnerId:config.crystalOwnerId,solventOwnerId:config.solventOwnerId,
 heatOwnerId:config.heatOwnerId,productOwnerId:config.productOwnerId,requestedDissolvedNg:1_000_000_000,...patch});
const near=(a,b,scale=Math.max(Math.abs(a),Math.abs(b)))=>assert.ok(Math.abs(a-b)<=64*Number.EPSILON*scale,`${a} != ${b}`);
function indexes(inv) {
 const snap=inv.solutionSnapshot();
 for(const o of Object.values(config).filter(x=>typeof x==='string'))
  assert.deepEqual(inv.forExperimentOwner(o),snap.samples.filter(x=>x.ownerId===o));
 for(const x of snap.samples) assert.equal(inv.getExperimentSample(x.sampleId),x);
}
function rollback(inv,f,pattern) {
 const before=inv.solutionSnapshot();
 assert.throws(f,pattern);
 assert.deepEqual(inv.solutionSnapshot(),before);
 for(const x of before.samples) assert.equal(inv.getExperimentSample(x.sampleId),x);
 indexes(inv);
}
// Independent actual component totals and local energy terms. No use of
// receipt totals, production mass codecs or global formation enthalpies.
function ledger(snap) {
 let sucrose=0n,water=0n,localDissolutionJ=0,heatSensibleJ=0;
 for(const x of snap.samples) {
  if(x.kind==='binary-sucrose-water') {
   assert.equal(x.temperatureMilliC,25000);
   assert.equal(x.energyConvention,'local-direct-dissolution-reference');
   sucrose+=BigInt(x.dissolvedSucroseNg);water+=BigInt(x.solventWaterNg);
   localDissolutionJ+=(x.dissolvedSucroseNg/1e12/.342297)*6140;
   assert.equal(Object.hasOwn(x,'massKg'),false);
   assert.equal(Object.hasOwn(x,'totalMassNg'),false);
  } else {
   const n=Math.round(x.massKg*1e12);
   assert.equal(x.massKg,n/1e12);
   if(x.materialId==='sucrose') {assert.equal(x.temperatureC,25);sucrose+=BigInt(n);}
   else {assert.equal(x.materialId,'water');water+=BigInt(n);
    if(x.ownerId===config.heatOwnerId) heatSensibleJ+=x.massKg*4182*(x.temperatureC-25);
    else assert.equal(x.temperatureC,25);}
  }
 }
 const sucroseMol=Number(sucrose)/1e12/.342297,waterMol=Number(water)/1e12/.018015;
 return {sucroseNg:Number(sucrose),waterNg:Number(water),massNg:Number(sucrose+water),
  C:12*sucroseMol,H:22*sucroseMol+2*waterMol,O:11*sucroseMol+waterMol,
  localDissolutionJ,heatSensibleJ,totalLocalJ:localDissolutionJ+heatSensibleJ};
}
function verify(before,after,receipt) {
 const a=ledger(before),b=ledger(after);
 for(const key of ['sucroseNg','waterNg','massNg','C','H','O']) assert.equal(a[key],b[key]);
 near(b.totalLocalJ,a.totalLocalJ);
 near(a.heatSensibleJ-b.heatSensibleJ,receipt.actualHeatLossJ);
 near(b.localDissolutionJ-a.localDissolutionJ,receipt.actualDemandJ);
 near(receipt.actualHeatLossJ,receipt.actualDemandJ);
 return {before:a,after:b,massResidualNg:b.massNg-a.massNg,
  elementalResidualMol:[b.C-a.C,b.H-a.H,b.O-a.O],localEnergyResidualJ:b.totalLocalJ-a.totalLocalJ};
}
test('actual atomic dilute dissolution creates one composite and cools finite authorized water',()=>{
 const inv=setup(),before=inv.solutionSnapshot(),r=inv.dissolveSucroseLocal(request(inv)),after=inv.solutionSnapshot();
 assert.equal(after.version,2);assert.equal(after.revision,1);assert.equal(after.nextSampleId,6);
 assert.deepEqual(r.createdIds,[5]);assert.deepEqual(r.retiredIds,[2]);
 assert.equal(inv.getExperimentSample(2),undefined);
 assert.deepEqual(inv.getExperimentSample(1),{...before.samples[0],massKg:.001});
 assert.equal(inv.getExperimentSample(4),before.samples[3]);
 const p=inv.getExperimentSample(5);
 assert.equal(p,r.solution);assert.ok(isSolutionSample(p));
 assert.deepEqual(p,{version:1,kind:'binary-sucrose-water',model:'binary-sucrose-water-v1',
  energyConvention:LOCAL_SOLUTION_ENERGY,sampleId:5,ownerId:config.productOwnerId,
  solventWaterNg:1_000_000_000_000,dissolvedSucroseNg:1_000_000_000,temperatureMilliC:25000,pressurePa:100000});
 assert.equal(r.heatBefore,before.samples[2]);assert.equal(r.heatAfter,inv.getExperimentSample(3));
 assert.ok(r.heatAfter.temperatureC<30&&r.heatAfter.temperatureC>25);
 assert.equal(r.heatAfter.massKg,.01);
 assert.equal(r.plan.executable,false);assert.equal(r.plan.energy.couplingSupported,false);
 const d=describePhysicalSolution(p),w=.001/1.001;
 assert.equal(d.totalMassNg,1_001_000_000_000);
 near(d.soluteMassFraction,w);
 near(d.specificHeatJPerKgK,4182-(29.7-4.61-.075*25)*100*w);
 near(d.heatCapacityJPerK,1.001*d.specificHeatJPerKgK);
 assert.notEqual(d.specificHeatJPerKgK,4182);assert.equal(d.sensibleEnthalpyJ,0);
 assert.ok(d.diluteEnergySupported);assert.ok(d.densityKgPerM3>0);
 const audit=verify(before,after,r);indexes(inv);
 assert.ok([p,r,r.properties,r.heatAfter,r.componentResidualNg,after,after.samples].every(Object.isFrozen));
 console.log('GAIA_ATOMIC_DISSOLUTION',JSON.stringify({before,after,receipt:r,independent:audit}));
});
test('exact crystal depletion and finite crystal shortage are handled without deleting any matter',()=>{
 const inv=setup([crystal(.001),solvent(),heat()]),before=inv.solutionSnapshot();
 const r=inv.dissolveSucroseLocal(request(inv,{requestedDissolvedNg:2_000_000_000}));
 assert.equal(r.plan.limitedByCrystal,true);assert.equal(r.plan.dissolvedNg,1_000_000_000);
 assert.deepEqual(r.retiredIds,[1,2]);assert.equal(inv.getExperimentSample(1),undefined);
 verify(before,inv.solutionSnapshot(),r);indexes(inv);
});
test('product capacity includes all composite contents and rejects further dissolution atomically',()=>{
 const inv=setup(undefined,{...config,productCapacityNg:1_001_000_000_000});
 inv.dissolveSucroseLocal(request(inv));
 rollback(inv,()=>inv.dissolveSucroseLocal(request(inv,{solventSampleId:4})),/capacity/);
 const small=setup(undefined,{...config,productCapacityNg:1_000_999_999_999});
 rollback(small,()=>small.dissolveSucroseLocal(request(small)),/capacity/);
});
test('unavailable or unresolved finite thermal energy rejects without changing temperature or mass',()=>{
 for(const h of [heat(.0001),heat(.01,25),heat(1000)]) {
  const inv=setup([crystal(),solvent(),h]);
  rollback(inv,()=>inv.dissolveSucroseLocal(request(inv)),/capacity|resolution|endpoint/);
 }
});
test('strict local concentration and reference temperature limits reject unsupported states',()=>{
 const inv=setup();
 rollback(inv,()=>inv.dissolveSucroseLocal(request(inv,{requestedDissolvedNg:2_000_000_000})),/concentration/);
 for(const samples of [[crystal(.002,24),solvent(),heat()],[crystal(),solvent(1,26),heat()],
   [crystal(),solvent(),heat(.01,31)],[crystal(),solvent(),heat(.01,24)]])
  assert.throws(()=>setup(samples),/temperature/);
});
test('registered owners and actual stable disjoint pure participants are required',()=>{
 const inv=setup();
 for(const patch of [{crystalSampleId:2},{solventSampleId:3},{heatSampleId:2},{heatSampleId:99},
  {crystalOwnerId:'solution:other'},{solventOwnerId:'solution:other'},{heatOwnerId:'solution:other'},
  {productOwnerId:'body-water:1'},{expectedRevision:1},{requestedDissolvedNg:0},
  {requestedDissolvedNg:NaN},{requestedDissolvedNg:Infinity},{requestedDissolvedNg:.5},
  {requestedDissolvedNg:2**50+1},{kind:'carbon-oxidation'},{heatJ:100},{finalTemperatureMilliC:30000}])
  rollback(inv,()=>inv.dissolveSucroseLocal(request(inv,patch)));
 for(const patch of [{productOwnerId:'body-water:1'},{heatOwnerId:config.solventOwnerId},
  {productCapacityNg:0},{pressurePa:101325},{productCapacityNg:2**50+1}])
  assert.throws(()=>setup([], {...config,...patch}));
 assert.throws(()=>setup([crystal(.002,25,'solution:other')]),/owner/);
 assert.throws(()=>setup([solvent(1,25,config.productOwnerId)]),/owner/);
});
test('canonical fine-resolution encodings and actual remainders reject rather than normalize',()=>{
 assert.throws(()=>setup([crystal(.1+.2),solvent(),heat()]),/Noncanonical/);
 const inv=setup([crystal(.000001),solvent(),heat()]);
 rollback(inv,()=>inv.dissolveSucroseLocal(request(inv,{requestedDissolvedNg:18015})),/canonical/);
 const legacy=PhysicalInventory.initialize([crystal(.1+.2)]);
 assert.equal(legacy.get(1).massKg,.1+.2);
});
test('allocator exhaustion and rejected stale replay leave complete inventory and indexes unchanged',()=>{
 const inv=setup(),snap=inv.solutionSnapshot();
 const exhausted=PhysicalInventory.restoreSolutionExperiment({...snap,nextSampleId:Number.MAX_SAFE_INTEGER});
 rollback(exhausted,()=>exhausted.dissolveSucroseLocal(request(exhausted)),/Invalid inventory integer/);
 const q=request(inv);inv.dissolveSucroseLocal(q);
 rollback(inv,()=>inv.dissolveSucroseLocal(q),/Stale/);
 rollback(inv,()=>inv.dissolveSucroseLocal(request(inv)),/Missing/);
 rollback(inv,()=>inv.dissolveSucroseLocal(request(inv,{solventSampleId:5})),/unsupported/);
});
test('paired versioned snapshot restoration preserves shared ID cursor, heat and deterministic continuation',()=>{
 const inv=setup();inv.dissolveSucroseLocal(request(inv));
 const snap=JSON.parse(JSON.stringify(inv.solutionSnapshot()));
 const copy=PhysicalInventory.restoreSolutionExperiment(snap);
 assert.deepEqual(copy.solutionSnapshot(),inv.solutionSnapshot());indexes(copy);
 const a=inv.dissolveSucroseLocal(request(inv,{solventSampleId:4}));
 const b=copy.dissolveSucroseLocal(request(copy,{solventSampleId:4}));
 assert.deepEqual(a,b);assert.deepEqual(inv.solutionSnapshot(),copy.solutionSnapshot());
 assert.deepEqual(a.retiredIds,[1,4]);assert.deepEqual(a.createdIds,[6]);
 assert.equal(inv.getExperimentSample(3).temperatureC,a.heatAfter.temperatureC);
 verify(snap,inv.solutionSnapshot(),a);indexes(inv);
 assert.equal(inv.forExperimentOwner(config.productOwnerId).length,2);
});
test('restore rejects incompatible reference, duplicate IDs, invalid components and unauthorized product',()=>{
 const inv=setup();inv.dissolveSucroseLocal(request(inv));
 const snap=inv.solutionSnapshot(),s=snap.samples.find(isSolutionSample);
 const replace=patch=>({...snap,samples:snap.samples.map(x=>x===s?{...s,...patch}:x)});
 for(const patch of [{energyConvention:'standard-formation-enthalpy'},{version:2},{model:'unknown'},
  {solventWaterNg:0},{dissolvedSucroseNg:1_000_000_001},{temperatureMilliC:25001},{pressurePa:101325},
  {ownerId:config.solventOwnerId},{sampleId:1},{sampleId:snap.nextSampleId},{totalMassNg:1},{massKg:1}])
  assert.throws(()=>PhysicalInventory.restoreSolutionExperiment(replace(patch)));
 assert.throws(()=>PhysicalInventory.restoreSolutionExperiment({...snap,revision:0}),/history/);
 assert.throws(()=>PhysicalInventory.restoreSolutionExperiment({...snap,config:{...config,productCapacityNg:1}}),/capacity/);
 assert.throws(()=>PhysicalInventory.restoreSolutionExperiment({...snap,referenceChemistry:{receivedJ:1}}),/fields/);
 assert.throws(()=>PhysicalInventory.restore(snap),/version/);
});
test('legacy views, mutations, thermal functions, global energy and auditors fail closed',()=>{
 const inv=setup();
 for(const f of [()=>inv.snapshot(),()=>inv.get(1),()=>inv.forOwner(config.crystalOwnerId),
   ()=>inv.transact(0,[{kind:'transfer',sampleId:1,fromOwnerId:config.crystalOwnerId,toOwnerId:'other'}]),
   ()=>inv.transformCarbon({}),()=>inv.transformCarbonCoupled({}),()=>captureChemicalBoundary(inv),
   ()=>captureConsumption(inv,null),()=>captureNutrition(inv,null,{owners:[]})])
  rollback(inv,f);
 const r=inv.dissolveSucroseLocal(request(inv)),p=r.solution;
 for(const f of [()=>inv.snapshot(),()=>inv.get(p.sampleId),()=>inv.forOwner(config.productOwnerId),
  ()=>inv.transact(inv.revision,[{kind:'combine',a:1,b:p.sampleId}]),
  ()=>inv.transact(inv.revision,[{kind:'heat',a:3,b:p.sampleId,contact:{conductanceWPerK:1,tickDurationSeconds:1}}]),
  ()=>stepThermalContact(p,r.heatAfter,{conductanceWPerK:1,tickDurationSeconds:1}),
  ()=>combineSamples(p,p),()=>planEnergyBudget({boundary:'constant-pressure',pressurePa:100000,
   thermal:[{id:'solution',sample:p,finalTemperatureC:25}],accounts:[]}),()=>captureChemicalBoundary(inv)])
  rollback(inv,f);
 const legacy=PhysicalInventory.initialize([crystal()]);
 assert.equal(legacy.snapshot().version,1);
 assert.throws(()=>legacy.dissolveSucroseLocal(request(legacy)),/not enabled/);
 assert.throws(()=>legacy.solutionSnapshot(),/not enabled/);
});
