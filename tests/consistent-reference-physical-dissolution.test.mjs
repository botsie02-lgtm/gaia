import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { CANDIDATE_SOLUTION_REFERENCE, describeCandidateSolution, isCandidateSolution } from '../.sim-test/chemistry/candidate-dissolution.js';
import { describePhysicalSolution, LOCAL_SOLUTION_ENERGY } from '../.sim-test/chemistry/physical-dissolution.js';
import { planEnergyBudget } from '../.sim-test/physics/energy-accounting.js';
import { stepThermalContact } from '../.sim-test/thermal/index.js';
import { combineSamples } from '../.sim-test/materials/index.js';
import { captureChemicalBoundary } from '../.sim-test/diagnostics/chemical-transformation-audit.js';
import { captureConsumption } from '../.sim-test/diagnostics/consumption-audit.js';
import { captureNutrition } from '../.sim-test/diagnostics/nutrition-audit.js';

const ref='calorimetric-reference-candidate-v1';
const config=Object.freeze({referenceId:ref,crystalOwnerId:'solution-candidate:crystal',
 solventOwnerId:'solution-candidate:solvent',heatOwnerId:'solution-candidate:heat',
 productOwnerId:'solution-candidate:product',productCapacityNg:4_000_000_000_000,pressurePa:100000});
const crystal=(massKg=.002,temperatureC=25,ownerId=config.crystalOwnerId)=>({ownerId,materialId:'sucrose',phase:'solid',massKg,temperatureC});
const solvent=(massKg=1,temperatureC=25,ownerId=config.solventOwnerId)=>({ownerId,materialId:'water',phase:'liquid',massKg,temperatureC});
const heat=(massKg=.01,temperatureC=30)=>solvent(massKg,temperatureC,config.heatOwnerId);
const setup=(samples=[crystal(),solvent(),heat(),solvent()],c=config)=>PhysicalInventory.initializeCandidateSolutionExperiment(samples,c);
const request=(inv,patch={})=>({kind:'dissolve-sucrose-candidate',referenceId:ref,expectedRevision:inv.revision,
 crystalSampleId:1,solventSampleId:2,heatSampleId:3,crystalOwnerId:config.crystalOwnerId,
 solventOwnerId:config.solventOwnerId,heatOwnerId:config.heatOwnerId,productOwnerId:config.productOwnerId,
 requestedDissolvedNg:1_000_000_000,...patch});
const near=(a,b,scale=Math.max(Math.abs(a),Math.abs(b)))=>assert.ok(Math.abs(a-b)<=64*Number.EPSILON*scale,`${a} != ${b}`);
function indexes(inv) {
 const s=inv.candidateSolutionSnapshot();
 for(const owner of [config.crystalOwnerId,config.solventOwnerId,config.heatOwnerId,config.productOwnerId])
  assert.deepEqual(inv.forCandidateOwner(owner),s.samples.filter(x=>x.ownerId===owner));
 for(const x of s.samples) assert.equal(inv.getCandidateSample(x.sampleId),x);
}
function rollback(inv,f,pattern) {
 const before=inv.candidateSolutionSnapshot();
 assert.throws(f,pattern);
 assert.deepEqual(inv.candidateSolutionSnapshot(),before);
 for(const x of before.samples) assert.equal(inv.getCandidateSample(x.sampleId),x);
 indexes(inv);
}
// Independent oracle from literal published coefficients, not Physics or
// chemistry helpers. Inventory records alone determine components and heat.
function terms(sugarNg,waterNg) {
 const n=sugarNg/1e12/.342297,m=n/(waterNg/1e12);
 return {n,m,referenceJ:n*5850,excessJ:n*(563.2*m-29.50*m*m)};
}
function ledger(snap) {
 let sucrose=0n,water=0n,referenceJ=0,excessJ=0,heatSensibleJ=0;
 for(const x of snap.samples) {
  if(x.kind==='binary-sucrose-water') {
   assert.equal(x.version,2);assert.equal(x.energyConvention,ref);
   assert.equal(x.temperatureMilliC,25000);assert.equal(x.pressurePa,100000);
   assert.equal(Object.hasOwn(x,'massKg'),false);assert.equal(Object.hasOwn(x,'totalMassNg'),false);
   sucrose+=BigInt(x.dissolvedSucroseNg);water+=BigInt(x.solventWaterNg);
   const t=terms(x.dissolvedSucroseNg,x.solventWaterNg);
   referenceJ+=t.referenceJ;excessJ+=t.excessJ;
  } else {
   const ng=Math.round(x.massKg*1e12);assert.equal(x.massKg,ng/1e12);
   if(x.materialId==='sucrose') {sucrose+=BigInt(ng);assert.equal(x.temperatureC,25);}
   else {assert.equal(x.materialId,'water');water+=BigInt(ng);
    if(x.ownerId===config.heatOwnerId) heatSensibleJ+=x.massKg*4182*(x.temperatureC-25);
    else assert.equal(x.temperatureC,25);}
  }
 }
 const n=Number(sucrose)/1e12/.342297,w=Number(water)/1e12/.018015;
 return {sucroseNg:Number(sucrose),waterNg:Number(water),massNg:Number(sucrose+water),
  C:12*n,H:22*n+2*w,O:11*n+w,referenceJ,excessJ,heatSensibleJ,totalJ:referenceJ+excessJ+heatSensibleJ};
}
function verify(before,after,r) {
 const a=ledger(before),b=ledger(after);
 for(const key of ['sucroseNg','waterNg','massNg','C','H','O']) assert.equal(a[key],b[key]);
 near(a.totalJ,b.totalJ);
 const t=terms(r.solution.dissolvedSucroseNg,r.solution.solventWaterNg);
 near(t.referenceJ,r.actualDiluteReferenceJ);near(t.excessJ,r.actualExcessEnthalpyJ);
 near(t.referenceJ+t.excessJ,r.actualDemandJ);
 near(r.actualHeatLossJ,r.actualDemandJ);
 const oldHeat=before.samples.find(x=>x.sampleId===r.heatBefore.sampleId);
 const newHeat=after.samples.find(x=>x.sampleId===oldHeat.sampleId);
 near(oldHeat.massKg*4182*(oldHeat.temperatureC-newHeat.temperatureC),r.actualHeatLossJ);
 near(a.heatSensibleJ-b.heatSensibleJ,r.actualHeatLossJ);
 assert.equal(r.actualFeedSensibleJ,0);assert.equal(r.actualProductSensibleJ,0);
 assert.deepEqual(r.componentResidualNg,{sucrose:0,water:0});
 return {before:a,after:b,massResidualNg:b.massNg-a.massNg,
  elementalResidualMol:[b.C-a.C,b.H-a.H,b.O-a.O],candidateEnergyResidualJ:b.totalJ-a.totalJ};
}
function properties(p) {
 const d=describeCandidateSolution(p),massKg=(p.solventWaterNg+p.dissolvedSucroseNg)/1e12;
 assert.equal(d.properties.totalMassNg,p.solventWaterNg+p.dissolvedSucroseNg);
 const brix=100*p.dissolvedSucroseNg/(p.solventWaterNg+p.dissolvedSucroseNg);
 near(d.properties.specificHeatJPerKgK,4182-(29.7-4.61-.075*25)*brix);
 near(d.properties.heatCapacityJPerK,massKg*d.properties.specificHeatJPerKgK);
 near(d.properties.densityKgPerM3,(1000+brix*(200+brix)/54)*(1-.036*5/135));
 assert.equal(d.properties.sensibleEnthalpyJ,0);
 assert.notEqual(d.properties.specificHeatJPerKgK,4182);
 return d;
}
test('candidate dilute physical experiment settles reference plus finite excess, retains remainder and stable IDs',()=>{
 const inv=setup(),before=inv.candidateSolutionSnapshot();
 const r=inv.dissolveSucroseCandidate(request(inv)),after=inv.candidateSolutionSnapshot();
 assert.equal(CANDIDATE_SOLUTION_REFERENCE,ref);assert.equal(after.config.referenceId,ref);
 assert.equal(after.version,3);assert.equal(after.revision,1);assert.equal(after.nextSampleId,6);
 assert.deepEqual(r.createdIds,[5]);assert.deepEqual(r.retiredIds,[2]);
 assert.deepEqual(inv.getCandidateSample(1),{...before.samples[0],massKg:.001});
 assert.equal(inv.getCandidateSample(2),undefined);assert.equal(inv.getCandidateSample(4),before.samples[3]);
 assert.equal(inv.getCandidateSample(5),r.solution);
 assert.deepEqual(r.solution,{version:2,kind:'binary-sucrose-water',model:'binary-sucrose-water-v1',energyConvention:ref,
  sampleId:5,ownerId:config.productOwnerId,solventWaterNg:1_000_000_000_000,dissolvedSucroseNg:1_000_000_000,
  temperatureMilliC:25000,pressurePa:100000});
 assert.equal(r.plan.referenceId,ref);assert.equal(r.plan.productionCompatible,false);assert.equal(r.plan.executable,false);
 assert.ok(r.actualExcessEnthalpyJ>0);assert.ok(r.actualDemandJ<.001/.342297*6140);
 assert.equal(r.heatBefore,before.samples[2]);assert.equal(r.heatAfter,inv.getCandidateSample(3));
 assert.equal(r.heatAfter.massKg,.01);assert.ok(r.heatAfter.temperatureC>25&&r.heatAfter.temperatureC<30);
 assert.equal(properties(r.solution).properties.diluteEnergySupported,true);
 assert.ok([r,r.solution,r.plan,r.properties,r.heatAfter,after,after.samples,after.config].every(Object.isFrozen));
 const audit=verify(before,after,r);indexes(inv);
 console.log('GAIA_CANDIDATE_DISSOLUTION_DILUTE',JSON.stringify({before,after,receipt:r,independent:audit}));
});
test('higher concentration at 1 mol/kg uses actual 533.7 J excess and independent physical cooling',()=>{
 const inv=setup([crystal(.684594),solvent(),heat(1)]),before=inv.candidateSolutionSnapshot();
 const r=inv.dissolveSucroseCandidate(request(inv,{requestedDissolvedNg:342_297_000_000})),after=inv.candidateSolutionSnapshot();
 assert.equal(r.plan.molalityMolPerKgWater,1);assert.equal(r.actualDiluteReferenceJ,5850);
 near(r.actualExcessEnthalpyJ,533.7);near(r.actualDemandJ,6383.7);
 assert.equal(r.solution.dissolvedSucroseNg,342_297_000_000);assert.equal(r.solution.solventWaterNg,1e12);
 assert.equal(r.properties.totalMassNg,1_342_297_000_000);
 assert.equal(properties(r.solution).properties.diluteEnergySupported,false);
 assert.deepEqual(inv.getCandidateSample(1),{...before.samples[0],massKg:.342297});
 assert.deepEqual(r.createdIds,[4]);assert.deepEqual(r.retiredIds,[2]);
 const audit=verify(before,after,r);indexes(inv);
 console.log('GAIA_CANDIDATE_DISSOLUTION_HIGHER',JSON.stringify({before,after,receipt:r,independent:audit}));
});
test('exact upper binary molality accepted; one ng above rejected without saturation clipping',()=>{
 const inv=setup([crystal(.684594),solvent(),heat(1)]),before=inv.candidateSolutionSnapshot();
 const r=inv.dissolveSucroseCandidate(request(inv,{requestedDissolvedNg:684_594_000_000}));
 assert.equal(r.plan.molalityMolPerKgWater,2);near(r.actualDemandJ,13716.8);
 assert.deepEqual(r.retiredIds,[1,2]);verify(before,inv.candidateSolutionSnapshot(),r);indexes(inv);
 const beyond=setup([crystal(684_594_000_001/1e12),solvent(),heat(1)]);
 rollback(beyond,()=>beyond.dissolveSucroseCandidate(request(beyond,{requestedDissolvedNg:684_594_000_001})),/molality/);
});
test('exact selected crystal aliquot required, no clipping or implicit source',()=>{
 const inv=setup([crystal(.001),solvent(),heat()]);
 rollback(inv,()=>inv.dissolveSucroseCandidate(request(inv,{requestedDissolvedNg:1_000_000_001})),/Insufficient crystal/);
 const before=inv.candidateSolutionSnapshot(),r=inv.dissolveSucroseCandidate(request(inv));
 assert.deepEqual(r.retiredIds,[1,2]);verify(before,inv.candidateSolutionSnapshot(),r);indexes(inv);
});
test('finite warm water capacity, numerical resolution and product capacity all fail closed',()=>{
 for(const h of [heat(.0001),heat(.01,25),heat(1000)]) {
  const inv=setup([crystal(),solvent(),h]);
  rollback(inv,()=>inv.dissolveSucroseCandidate(request(inv)),/capacity|resolution|endpoint/);
 }
 const cap=1_001_000_000_000;
 const exact=setup(undefined,{...config,productCapacityNg:cap});
 exact.dissolveSucroseCandidate(request(exact));
 rollback(exact,()=>exact.dissolveSucroseCandidate(request(exact,{solventSampleId:4})),/capacity/);
 const small=setup(undefined,{...config,productCapacityNg:cap-1});
 rollback(small,()=>small.dissolveSucroseCandidate(request(small)),/capacity/);
});
test('request authority, identity and conventions reject forged fields, wrong owners and duplicate samples',()=>{
 const inv=setup();
 for(const patch of [{referenceId:LOCAL_SOLUTION_ENERGY},{referenceId:'standard-formation-enthalpy'},
  {kind:'dissolve-sucrose-local'},{expectedRevision:1},{crystalSampleId:2},{heatSampleId:2},{heatSampleId:99},
  {crystalOwnerId:'solution-candidate:other'},{solventOwnerId:'solution-candidate:other'},
  {heatOwnerId:'solution-candidate:other'},{productOwnerId:'solution:product'},
  {requestedDissolvedNg:0},{requestedDissolvedNg:1.5},{requestedDissolvedNg:NaN},
  {requestedDissolvedNg:Infinity},{requestedDissolvedNg:2**50+1},{heatJ:500},{finalTemperatureMilliC:30000}])
  rollback(inv,()=>inv.dissolveSucroseCandidate(request(inv,patch)));
 for(const patch of [{referenceId:LOCAL_SOLUTION_ENERGY},{productOwnerId:'solution:product'},
  {heatOwnerId:config.solventOwnerId},{pressurePa:101325},{productCapacityNg:0}])
  assert.throws(()=>setup([], {...config,...patch}));
 for(const samples of [[crystal(.002,24),solvent(),heat()],[crystal(),solvent(1,26),heat()],
  [crystal(),solvent(),heat(.01,31)],[crystal(),solvent(),heat(.01,24)],
  [crystal(.002,25,'solution:crystal'),solvent(),heat()],
  [crystal(),{...solvent(),materialId:'stone',phase:'solid'},heat()]])
  assert.throws(()=>setup(samples));
});
test('noncanonical mass and unrepresentable partial remainder reject without normalization',()=>{
 assert.throws(()=>setup([crystal(.1+.2),solvent(),heat()]),/Noncanonical/);
 const inv=setup([crystal(.000001),solvent(),heat()]);
 rollback(inv,()=>inv.dissolveSucroseCandidate(request(inv,{requestedDissolvedNg:18015})),/canonical/);
});
test('allocator exhaustion and stale replay protect all records, indexes and revision',()=>{
 const inv=setup(),s=inv.candidateSolutionSnapshot();
 const exhausted=PhysicalInventory.restoreCandidateSolutionExperiment({...s,nextSampleId:Number.MAX_SAFE_INTEGER});
 rollback(exhausted,()=>exhausted.dissolveSucroseCandidate(request(exhausted)),/Invalid inventory integer/);
 const q=request(inv);inv.dissolveSucroseCandidate(q);
 rollback(inv,()=>inv.dissolveSucroseCandidate(q),/Stale/);
 rollback(inv,()=>inv.dissolveSucroseCandidate(request(inv)),/Missing/);
 rollback(inv,()=>inv.dissolveSucroseCandidate(request(inv,{solventSampleId:5})),/unsupported/);
});
test('versioned restore and actual second heat debit continue deterministically',()=>{
 const inv=setup();inv.dissolveSucroseCandidate(request(inv));
 const s=JSON.parse(JSON.stringify(inv.candidateSolutionSnapshot()));
 const copy=PhysicalInventory.restoreCandidateSolutionExperiment(s);
 assert.deepEqual(copy.candidateSolutionSnapshot(),inv.candidateSolutionSnapshot());
 const a=inv.dissolveSucroseCandidate(request(inv,{solventSampleId:4}));
 const b=copy.dissolveSucroseCandidate(request(copy,{solventSampleId:4}));
 assert.deepEqual(a,b);assert.deepEqual(inv.candidateSolutionSnapshot(),copy.candidateSolutionSnapshot());
 assert.deepEqual(a.retiredIds,[1,4]);assert.deepEqual(a.createdIds,[6]);
 assert.equal(inv.forCandidateOwner(config.productOwnerId).length,2);
 verify(s,inv.candidateSolutionSnapshot(),a);indexes(inv);indexes(copy);
});
test('restore rejects incompatible tags, duplicate IDs, forged totals and unsupported concentration',()=>{
 const inv=setup();inv.dissolveSucroseCandidate(request(inv));
 const s=inv.candidateSolutionSnapshot(),p=s.samples.find(isCandidateSolution);
 const replace=patch=>({...s,samples:s.samples.map(x=>x===p?{...x,...patch}:x)});
 for(const patch of [{energyConvention:LOCAL_SOLUTION_ENERGY},{version:1},{model:'unknown'},
  {solventWaterNg:0},{dissolvedSucroseNg:684_594_000_001},{temperatureMilliC:25001},{pressurePa:101325},
  {ownerId:config.solventOwnerId},{sampleId:1},{sampleId:s.nextSampleId},{massKg:1},{totalMassNg:1}])
  assert.throws(()=>PhysicalInventory.restoreCandidateSolutionExperiment(replace(patch)));
 assert.throws(()=>PhysicalInventory.restoreCandidateSolutionExperiment({...s,config:{...config,referenceId:LOCAL_SOLUTION_ENERGY}}));
 assert.throws(()=>PhysicalInventory.restoreCandidateSolutionExperiment({...s,config:{...config,productCapacityNg:1}}),/capacity/);
 assert.throws(()=>PhysicalInventory.restoreCandidateSolutionExperiment({...s,revision:0}),/history/);
 assert.throws(()=>PhysicalInventory.restoreCandidateSolutionExperiment({...s,referenceChemistry:{receivedJ:1}}),/fields/);
});
test('local and candidate experiments remain mutually quarantined, including empty-product state',()=>{
 const inv=setup();
 const lc={crystalOwnerId:'solution:crystal',solventOwnerId:'solution:solvent',
  heatOwnerId:'solution:heat',productOwnerId:'solution:product',productCapacityNg:4e12,pressurePa:100000};
 const local=PhysicalInventory.initializeSolutionExperiment([crystal(.002,25,lc.crystalOwnerId),
  solvent(1,25,lc.solventOwnerId),solvent(.01,30,lc.heatOwnerId)],lc);
 const localBefore=local.solutionSnapshot();
 const {referenceId,...lq}=request(inv);
 const localRequest={...lq,kind:'dissolve-sucrose-local',crystalOwnerId:lc.crystalOwnerId,
  solventOwnerId:lc.solventOwnerId,heatOwnerId:lc.heatOwnerId,productOwnerId:lc.productOwnerId};
 for(const f of [()=>local.dissolveSucroseCandidate(request(inv)),()=>local.candidateSolutionSnapshot(),
  ()=>local.getCandidateSample(1),()=>local.forCandidateOwner(lc.crystalOwnerId),
  ()=>PhysicalInventory.restoreCandidateSolutionExperiment(localBefore)]) assert.throws(f);
 assert.deepEqual(local.solutionSnapshot(),localBefore);
 for(const f of [()=>inv.dissolveSucroseLocal(localRequest),()=>inv.solutionSnapshot(),
  ()=>inv.getExperimentSample(1),()=>inv.forExperimentOwner(config.crystalOwnerId),
  ()=>PhysicalInventory.restoreSolutionExperiment(inv.candidateSolutionSnapshot())]) rollback(inv,f);
 const lr=local.dissolveSucroseLocal(localRequest),cr=inv.dissolveSucroseCandidate(request(inv));
 assert.equal(lr.solution.energyConvention,LOCAL_SOLUTION_ENERGY);assert.equal(lr.solution.version,1);
 assert.equal(local.solutionSnapshot().version,2);
 assert.equal(isCandidateSolution(lr.solution),false);
 near(lr.actualDemandJ,.001/.342297*6140);assert.notEqual(lr.actualDemandJ,cr.actualDemandJ);
 assert.throws(()=>describePhysicalSolution(cr.solution));assert.throws(()=>describeCandidateSolution(lr.solution));
 assert.throws(()=>PhysicalInventory.restoreCandidateSolutionExperiment(local.solutionSnapshot()));
 assert.throws(()=>PhysicalInventory.restoreSolutionExperiment(inv.candidateSolutionSnapshot()));
 const ls=JSON.parse(JSON.stringify(local.solutionSnapshot()));
 assert.deepEqual(PhysicalInventory.restoreSolutionExperiment(ls).solutionSnapshot(),ls);
});
test('legacy inventory views, mutations, thermal and global energy operations, audit captures reject candidate mode',()=>{
 const inv=setup();
 for(const f of [()=>inv.snapshot(),()=>inv.get(1),()=>inv.forOwner(config.crystalOwnerId),
  ()=>inv.transact(0,[{kind:'transfer',sampleId:1,fromOwnerId:config.crystalOwnerId,toOwnerId:'other'}]),
  ()=>inv.transformCarbon({}),()=>inv.transformCarbonCoupled({}),()=>captureChemicalBoundary(inv),
  ()=>captureConsumption(inv,null),()=>captureNutrition(inv,null,{owners:[]})]) rollback(inv,f);
 const r=inv.dissolveSucroseCandidate(request(inv)),p=r.solution;
 for(const f of [()=>PhysicalInventory.restore(inv.candidateSolutionSnapshot()),()=>inv.snapshot(),
  ()=>inv.transact(inv.revision,[{kind:'combine',a:1,b:p.sampleId}]),
  ()=>inv.transact(inv.revision,[{kind:'heat',a:3,b:p.sampleId,contact:{conductanceWPerK:1,tickDurationSeconds:1}}]),
  ()=>stepThermalContact(p,r.heatAfter,{conductanceWPerK:1,tickDurationSeconds:1}),
  ()=>combineSamples(p,p),()=>planEnergyBudget({boundary:'constant-pressure',pressurePa:100000,
   thermal:[{id:'solution',sample:p,finalTemperatureC:25}],accounts:[]}),()=>captureChemicalBoundary(inv)])
  rollback(inv,f);
 const legacy=PhysicalInventory.initialize([crystal()]);
 assert.equal(legacy.snapshot().version,1);assert.throws(()=>legacy.dissolveSucroseCandidate(request(legacy)),/not enabled/);
});
