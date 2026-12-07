import test from 'node:test';
import assert from 'node:assert/strict';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {captureDissolutionBoundary,auditPhysicalDissolution,auditRejectedDissolution} from '../.sim-test/diagnostics/physical-dissolution-audit.js';
const cfg={crystalOwnerId:'solution:crystal',solventOwnerId:'solution:solvent',heatOwnerId:'solution:heat',productOwnerId:'solution:product',productCapacityNg:3e12,pressurePa:100000};
const crystal=(massKg=.002,temperatureC=25)=>({ownerId:cfg.crystalOwnerId,materialId:'sucrose',phase:'solid',massKg,temperatureC});
const solvent=(massKg=1,temperatureC=25,ownerId=cfg.solventOwnerId)=>({ownerId,materialId:'water',phase:'liquid',massKg,temperatureC});
const heat=(massKg=.01,temperatureC=30)=>solvent(massKg,temperatureC,cfg.heatOwnerId);
const setup=(samples=[crystal(),solvent(),heat(),solvent()],config=cfg)=>PhysicalInventory.initializeSolutionExperiment(samples,config);
const request=(i,p={})=>({kind:'dissolve-sucrose-local',expectedRevision:i.revision,crystalSampleId:1,solventSampleId:2,heatSampleId:3,
 crystalOwnerId:cfg.crystalOwnerId,solventOwnerId:cfg.solventOwnerId,heatOwnerId:cfg.heatOwnerId,productOwnerId:cfg.productOwnerId,requestedDissolvedNg:1e9,...p});
function capture(i,prior,q){return captureDissolutionBoundary(i,prior,['solution:other'],[1,2,3,4,...[q?.crystalSampleId,q?.solventSampleId,q?.heatSampleId].filter(n=>Number.isSafeInteger(n)&&n>0)]);}
function commit(i,patch={},prior){const q=request(i,patch),before=capture(i,prior,q),r=i.dissolveSucroseLocal(q),after=capture(i,before,q);return {q,before,after,r,report:auditPhysicalDissolution(before,after,q,r)};}
function reject(i,patch={},pattern,prior){const q=request(i,patch),before=capture(i,prior,q);let error;try{i.dissolveSucroseLocal(q);}catch(e){error=e;}assert.ok(error instanceof Error);if(pattern)assert.match(error.message,pattern);auditRejectedDissolution(before,capture(i,before,q),error);return error.message;}
const near=(a,b)=>assert.ok(Math.abs(a-b)<=64*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b)));
test('QA actual isolated local-direct experiment and independent exact components/atoms/heat',()=>{
 const {report}=commit(setup());assert.equal(report.consumedCrystalNg,1e9);assert.equal(report.consumedSolventNg,1e12);
 assert.equal(report.compositeMassNg,1001000000000);assert.equal(report.remainingCrystalNg,1e9);
 assert.equal(report.before.totalMassNg,'2012000000000');assert.equal(report.after.totalMassNg,'2012000000000');
 assert.deepEqual(report.componentResidualNg,{sucrose:'0',water:'0'});assert.deepEqual(report.elementalResidualMol,{C:0,H:0,O:0});
 near(report.localDemandJ,17.93763895096948);near(report.actualHeatLossJ,report.localDemandJ);
 assert.equal(report.heatBeforeC,30);near(report.heatAfterC,29.571075108776434);assert.deepEqual(report.createdIds,[5]);assert.deepEqual(report.retiredIds,[2]);
 console.log('GAIA_QA_LOCAL_DISSOLUTION',JSON.stringify(report));
});
test('QA finite crystal shortage and whole sample retirement',()=>{
 const {report}=commit(setup([crystal(.001),solvent(),heat()]),{requestedDissolvedNg:2e9});
 assert.equal(report.consumedCrystalNg,1e9);assert.equal(report.remainingCrystalNg,0);assert.deepEqual(report.retiredIds,[1,2]);
 assert.equal(report.totalMassResidualNg,'0');
});
test('QA deterministic JSON restoration and continuation with previously retired IDs and occupied capacity',()=>{
 const i=setup(),first=commit(i);const j=PhysicalInventory.restoreSolutionExperiment(JSON.parse(JSON.stringify(i.solutionSnapshot())));
 assert.deepEqual(capture(i,first.after),capture(j,first.after));
 const a=commit(i,{solventSampleId:4},first.after),b=commit(j,{solventSampleId:4},first.after);
 assert.deepEqual(a,b);assert.deepEqual(a.report.retiredIds,[1,4]);assert.deepEqual(a.report.createdIds,[6]);
 assert.equal(a.report.after.productMassNg,'2002000000000');assert.equal(a.report.revision,2);
 console.log('GAIA_QA_LOCAL_DISSOLUTION_CONTINUATION',JSON.stringify([first.report,a.report]));
});
test('QA actual rollback for aliases, stale revisions, invalid inputs, capacity and unsupported heat/concentration',()=>{
 const i=setup(),errors=[];
 for(const p of [{expectedRevision:1},{crystalSampleId:2},{heatSampleId:2},{solventSampleId:3},{heatSampleId:99},
  {crystalOwnerId:'solution:other'},{heatOwnerId:'solution:other'},{solventOwnerId:'solution:other'},{productOwnerId:'solution:other'},
  {requestedDissolvedNg:0},{requestedDissolvedNg:.5},{requestedDissolvedNg:NaN},{requestedDissolvedNg:Infinity},{requestedDissolvedNg:2**50+1},
  {requestedDissolvedNg:2e9},{kind:'other'},{heatJ:17.9}])errors.push(reject(i,p));
 for(const h of [heat(.0001),heat(.01,25),heat(1000)])errors.push(reject(setup([crystal(),solvent(),h]),{},/capacity|resolution|endpoint/));
 errors.push(reject(setup([crystal(.000001),solvent(),heat()]),{requestedDissolvedNg:18015},/canonical/));
 errors.push(reject(setup(undefined,{...cfg,productCapacityNg:1000999999999}),{},/capacity/));
 const cap=setup(undefined,{...cfg,productCapacityNg:1001000000000}),first=commit(cap);
 errors.push(reject(cap,{solventSampleId:4},/capacity/,first.after));
 errors.push(reject(PhysicalInventory.restoreSolutionExperiment({...i.solutionSnapshot(),nextSampleId:Number.MAX_SAFE_INTEGER}),{},/integer/));
 const a=commit(i);errors.push(reject(i,{expectedRevision:0},/Stale/,a.after));errors.push(reject(i,{},/Missing/,a.after));
 errors.push(reject(i,{solventSampleId:5},/unsupported/,a.after));
 console.log('GAIA_QA_LOCAL_DISSOLUTION_REJECTIONS',JSON.stringify(errors));
});
test('QA invalid bootstrap and restore remain quarantined',()=>{
 for(const samples of [[crystal(.1+.2),solvent(),heat()],[crystal(.002,24),solvent(),heat()],[crystal(),solvent(1,26),heat()],[crystal(),solvent(),heat(.01,31)]])assert.throws(()=>setup(samples));
 const i=setup(),{after}=commit(i),s=i.solutionSnapshot();
 for(const energyConvention of ['standard-formation-enthalpy','candidate-5850','local-direct-dissolution-reference-v2'])assert.throws(()=>PhysicalInventory.restoreSolutionExperiment({...s,samples:s.samples.map(x=>x.sampleId===5?{...x,energyConvention}:x)}));
 for(const f of [()=>i.snapshot(),()=>i.get(5),()=>i.forOwner(cfg.productOwnerId),()=>i.transformCarbon({}),()=>i.transformCarbonCoupled({})]){
  let error;try{f();}catch(e){error=e;}auditRejectedDissolution(after,capture(i,after),error);
 }
});
function refresh(a){for(const o of a.owners)o.samples=a.inventory.samples.filter(x=>x.ownerId===o.ownerId);for(const l of a.lookups)l.sample=a.inventory.samples.find(x=>x.sampleId===l.sampleId)??null;}
test('QA detects tampered component, duplicated holding, index, identity, convention and capacity boundaries',()=>{
 const {q,before,after,r}=commit(setup());
 const bad=f=>{const a=structuredClone(after);f(a);assert.throws(()=>auditPhysicalDissolution(before,a,q,r),/Dissolution audit/);};
 const patch=(a,id,p)=>{Object.assign(a.inventory.samples.find(x=>x.sampleId===id),p);refresh(a);};
 bad(a=>patch(a,5,{dissolvedSucroseNg:999999999}));
 bad(a=>patch(a,5,{solventWaterNg:999999999999}));
 bad(a=>patch(a,5,{massKg:1.001}));bad(a=>patch(a,5,{totalMassNg:1001000000000}));
 bad(a=>patch(a,5,{energyConvention:'candidate-5850'}));bad(a=>patch(a,5,{model:'other'}));
 bad(a=>patch(a,3,{massKg:.009}));bad(a=>patch(a,3,{temperatureC:29.9}));
 bad(a=>patch(a,4,{massKg:.999}));bad(a=>patch(a,1,{massKg:.0009}));
 bad(a=>{a.inventory.samples.push({...before.inventory.samples[1]});a.inventory.samples.sort((x,y)=>x.sampleId-y.sampleId);refresh(a);});
 bad(a=>{a.inventory.config.productCapacityNg=1e12;});
 bad(a=>{a.inventory.nextSampleId++;a.nextSampleId++;});
 bad(a=>{a.revision++;});
 bad(a=>{a.owners.find(o=>o.ownerId===cfg.productOwnerId).samples=[];});
 bad(a=>{a.lookups.find(x=>x.sampleId===2).sample=before.inventory.samples[1];});
 bad(a=>{a.lookups=a.lookups.filter(x=>x.sampleId!==2);});
 assert.throws(()=>auditRejectedDissolution(before,after,new Error('fake')),/Dissolution audit/);
 assert.throws(()=>auditRejectedDissolution(before,before,null),/Dissolution audit/);
});
test('QA rejects internally consistent alternate heat conventions and fabricated nested receipts',()=>{
 const {q,before,after,r,report}=commit(setup());
 const bad=p=>assert.throws(()=>auditPhysicalDissolution(before,after,q,{...r,...p}),/Dissolution audit/);
 for(const p of [{createdIds:[2]},{retiredIds:[]},{remainingKg:0},{actualHeatLossJ:0},{actualDemandJ:report.legacyAlternativeJ},
  {requiredJ:report.candidateAnchorAlternativeJ},{componentResidualNg:{sucrose:1,water:0}},{properties:{...r.properties,totalMassNg:1}},
  {properties:{...r.properties,specificHeatJPerKgK:4182}},{plan:{...r.plan,freeWaterNg:1}},{plan:{...r.plan,executable:true}},
  {plan:{...r.plan,energy:{...r.plan.energy,convention:'candidate-5850'}}},
  {plan:{...r.plan,energy:{...r.plan.energy,couplingSupported:true}}}])bad(p);
 for(const alternate of [report.legacyAlternativeJ,report.candidateAnchorAlternativeJ,report.candidateAnchorAlternativeJ+report.candidateFiniteExcessJ]){
  // Change the real source boundary and every corresponding energy claim
  // together. Even self-consistent forged receipt cannot replace local oracle.
  const a=structuredClone(after),fake=structuredClone(r),source=a.inventory.samples.find(x=>x.sampleId===3);
  source.temperatureC=30-alternate/(.01*4182);refresh(a);
  fake.heatAfter={...source};fake.finalHeatTemperatureC=source.temperatureC;fake.requiredJ=alternate;fake.actualDemandJ=alternate;
  fake.actualHeatLossJ=.01*4182*(30-source.temperatureC);fake.localEnergyResidualJ=fake.actualHeatLossJ-alternate;
  fake.plan.energy.referenceDissolutionJ=alternate;fake.plan.energy.netHeatIntoSystemJ=alternate;
  assert.throws(()=>auditPhysicalDissolution(before,a,q,fake),/actual local \+6140 J\/mol heat settlement/);
 }
 console.log('GAIA_QA_LOCAL_DISSOLUTION_CORRUPTION',JSON.stringify({physicalMutations:17,receiptMutations:13,alternateSettlementsRejected:3}));
});
