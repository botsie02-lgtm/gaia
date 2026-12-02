import test from 'node:test';
import assert from 'node:assert/strict';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {captureCandidateDissolutionBoundary,auditCandidateDissolution,auditRejectedCandidateDissolution} from '../.sim-test/diagnostics/candidate-dissolution-audit.js';
import {captureDissolutionBoundary} from '../.sim-test/diagnostics/physical-dissolution-audit.js';
import {captureChemicalBoundary} from '../.sim-test/diagnostics/chemical-transformation-audit.js';
import {captureCoupledBoundary} from '../.sim-test/diagnostics/coupled-transformation-audit.js';
import {captureConsumption} from '../.sim-test/diagnostics/consumption-audit.js';
import {captureNutrition} from '../.sim-test/diagnostics/nutrition-audit.js';

const ref='calorimetric-reference-candidate-v1',local='local-direct-dissolution-reference',legacy='gaia-formation-reference-v1';
const cfg={referenceId:ref,crystalOwnerId:'solution-candidate:crystal',solventOwnerId:'solution-candidate:solvent',heatOwnerId:'solution-candidate:heat',productOwnerId:'solution-candidate:product',productCapacityNg:4e12,pressurePa:100000};
const crystal=(massKg=.002,temperatureC=25)=>({ownerId:cfg.crystalOwnerId,materialId:'sucrose',phase:'solid',massKg,temperatureC});
const solvent=(massKg=1,temperatureC=25,ownerId=cfg.solventOwnerId)=>({ownerId,materialId:'water',phase:'liquid',massKg,temperatureC});
const heat=(massKg=.01,temperatureC=30)=>solvent(massKg,temperatureC,cfg.heatOwnerId);
const setup=(samples=[crystal(),solvent(),heat(),solvent()],config=cfg)=>PhysicalInventory.initializeCandidateSolutionExperiment(samples,config);
const request=(i,p={})=>({kind:'dissolve-sucrose-candidate',referenceId:ref,expectedRevision:i.revision,crystalSampleId:1,solventSampleId:2,heatSampleId:3,
 crystalOwnerId:cfg.crystalOwnerId,solventOwnerId:cfg.solventOwnerId,heatOwnerId:cfg.heatOwnerId,productOwnerId:cfg.productOwnerId,requestedDissolvedNg:1e9,...p});
function capture(i,prior,q){return captureCandidateDissolutionBoundary(i,prior,['solution-candidate:other'],[1,2,3,4,...[q?.crystalSampleId,q?.solventSampleId,q?.heatSampleId].filter(n=>Number.isSafeInteger(n)&&n>0)]);}
function commit(i,patch={},prior){
 const q=request(i,patch),before=capture(i,prior,q),r=i.dissolveSucroseCandidate(q),after=capture(i,before,q);
 return {q,before,after,r,report:auditCandidateDissolution(before,after,q,r)};
}
function rejected(i,fn,pattern,prior,q){
 const before=capture(i,prior,q),live=i.candidateSolutionSnapshot().samples;let error;
 try{fn();}catch(e){error=e;}
 assert.ok(error instanceof Error);if(pattern)assert.match(error.message,pattern);
 auditRejectedCandidateDissolution(before,capture(i,before,q),error);
 for(const x of live)assert.equal(i.getCandidateSample(x.sampleId),x);
 return error.message;
}
function reject(i,p={},pattern,prior){const q=request(i,p);return rejected(i,()=>i.dissolveSucroseCandidate(q),pattern,prior,q);}
const near=(a,b)=>assert.ok(Math.abs(a-b)<=64*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b)),a+' != '+b);
function conserved(report){
 assert.deepEqual(report.componentResidualNg,{sucrose:'0',water:'0'});assert.equal(report.totalMassResidualNg,'0');
 assert.deepEqual(report.exactElementResidualNumerators,{C:'0',H:'0',O:'0'});
 assert.deepEqual(report.elementalResidualMol,{C:0,H:0,O:0});
 near(report.actualHeatLossJ,report.candidateDemandJ);
}
test('QA actual dilute candidate experiment reconstructs both independent enthalpy terms and stable boundaries',()=>{
 const x=commit(setup()),r=x.report;conserved(r);
 assert.equal(r.consumedCrystalNg,1e9);assert.equal(r.consumedSolventNg,1e12);assert.equal(r.compositeMassNg,1001000000000);
 assert.equal(r.before.totalMassNg,'2012000000000');assert.equal(r.after.totalMassNg,'2012000000000');
 near(r.diluteReferenceJ,17.090421476086558);near(r.excessEnthalpyJ,.004806068963923149);
 near(r.heatAfterC,29.591218853537768);assert.deepEqual(r.createdIds,[5]);assert.deepEqual(r.retiredIds,[2]);
 console.log('GAIA_QA_CANDIDATE_DILUTE',JSON.stringify(x));
});
test('QA actual 1 mol/kg and exact 2 mol/kg boundary, no clipping above by one ng',()=>{
 const a=commit(setup([crystal(.684594),solvent(),heat(1)]),{requestedDissolvedNg:342297000000});
 conserved(a.report);assert.equal(a.report.molalityMolPerKgWater,1);near(a.report.excessEnthalpyJ,533.7);
 near(a.report.candidateDemandJ,6383.7);assert.equal(a.report.properties.diluteEnergySupported,false);
 const b=commit(setup([crystal(.684594),solvent(),heat(1)]),{requestedDissolvedNg:684594000000});
 conserved(b.report);assert.equal(b.report.molalityMolPerKgWater,2);near(b.report.candidateDemandJ,13716.8);
 assert.deepEqual(b.report.retiredIds,[1,2]);assert.equal(b.report.remainingCrystalNg,0);
 const beyond=setup([crystal(684594000001/1e12),solvent(),heat(1)]);
 const error=reject(beyond,{requestedDissolvedNg:684594000001},/molality/);
 console.log('GAIA_QA_CANDIDATE_HIGHER',JSON.stringify(a));
 console.log('GAIA_QA_CANDIDATE_UPPER',JSON.stringify({...b,rejectionAbove:error}));
});
test('QA actual rejection rollback for authority, exact aliquot, reference, heat and capacity',()=>{
 const i=setup(),errors=[];
 for(const p of [{expectedRevision:1},{crystalSampleId:2},{heatSampleId:2},{solventSampleId:3},{heatSampleId:99},
  {crystalOwnerId:'solution-candidate:other'},{heatOwnerId:'solution-candidate:other'},{solventOwnerId:'solution-candidate:other'},{productOwnerId:'solution:product'},
  {referenceId:local},{referenceId:legacy},{referenceId:'gaia-local-direct-dissolution-v1'},{kind:'dissolve-sucrose-local'},
  {requestedDissolvedNg:0},{requestedDissolvedNg:.5},{requestedDissolvedNg:NaN},{requestedDissolvedNg:Infinity},{requestedDissolvedNg:2**50+1},
  {requestedDissolvedNg:2000000001},{heatJ:17.9}])errors.push(reject(i,p));
 for(const h of [heat(.0001),heat(.01,25),heat(1000)])errors.push(reject(setup([crystal(),solvent(),h]),{},/capacity|resolution|endpoint/));
 errors.push(reject(setup([crystal(.000001),solvent(),heat()]),{requestedDissolvedNg:18015},/canonical/));
 errors.push(reject(setup(undefined,{...cfg,productCapacityNg:1000999999999}),{},/capacity/));
 const cap=setup(undefined,{...cfg,productCapacityNg:1001000000000}),first=commit(cap);
 errors.push(reject(cap,{solventSampleId:4},/capacity/,first.after));
 errors.push(reject(PhysicalInventory.restoreCandidateSolutionExperiment({...i.candidateSolutionSnapshot(),nextSampleId:Number.MAX_SAFE_INTEGER}),{},/integer/));
 const a=commit(i);errors.push(reject(i,{expectedRevision:0},/Stale/,a.after));errors.push(reject(i,{},/Missing/,a.after));
 errors.push(reject(i,{solventSampleId:5},/unsupported/,a.after));
 console.log('GAIA_QA_CANDIDATE_REJECTIONS',JSON.stringify(errors));
});
test('QA deterministic restoration with prior product and cumulative finite excess counted per composite',()=>{
 const i=setup(),first=commit(i),j=PhysicalInventory.restoreCandidateSolutionExperiment(JSON.parse(JSON.stringify(i.candidateSolutionSnapshot())));
 assert.deepEqual(capture(i,first.after),capture(j,first.after));
 const a=commit(i,{solventSampleId:4},first.after),b=commit(j,{solventSampleId:4},first.after);
 assert.deepEqual(a,b);conserved(a.report);assert.deepEqual(a.report.retiredIds,[1,4]);assert.deepEqual(a.report.createdIds,[6]);
 assert.equal(a.report.after.productMassNg,'2002000000000');near(a.report.after.excessJ,2*first.report.excessEnthalpyJ);
 assert.equal(a.report.revision,2);
 console.log('GAIA_QA_CANDIDATE_CONTINUATION',JSON.stringify([first.report,a.report]));
});
test('QA all scoped legacy audit captures fail closed before and after candidate formation',()=>{
 const i=setup();
 for(const phase of [0,1]){
  if(phase===1)commit(i);
  const prior=capture(i);
  for(const fn of [()=>captureDissolutionBoundary(i),()=>captureChemicalBoundary(i),()=>captureCoupledBoundary(i),
   ()=>captureConsumption(i,null),()=>captureNutrition(i,null,{owners:[]}),()=>i.snapshot(),()=>i.solutionSnapshot(),
   ()=>PhysicalInventory.restore(i.candidateSolutionSnapshot()),()=>PhysicalInventory.restoreSolutionExperiment(i.candidateSolutionSnapshot())])
   rejected(i,fn,undefined,prior);
 }
 const s=i.candidateSolutionSnapshot();
 for(const energyConvention of [local,legacy,'unknown'])assert.throws(()=>PhysicalInventory.restoreCandidateSolutionExperiment({...s,samples:s.samples.map(x=>x.sampleId===5?{...x,energyConvention}:x)}));
});
function refresh(a){for(const o of a.owners)o.samples=a.inventory.samples.filter(x=>x.ownerId===o.ownerId);for(const l of a.lookups)l.sample=a.inventory.samples.find(x=>x.sampleId===l.sampleId)??null;}
test('QA adversarial balanced component changes and corrupted public indexes/identities',()=>{
 const {q,before,after,r}=commit(setup());
 const bad=f=>{const a=structuredClone(after);f(a);assert.throws(()=>auditCandidateDissolution(before,a,q,r),/Candidate audit/);};
 const patch=(a,id,p)=>{Object.assign(a.inventory.samples.find(x=>x.sampleId===id),p);refresh(a);};
 bad(a=>{patch(a,5,{dissolvedSucroseNg:999999999});patch(a,1,{massKg:1000000001/1e12});});
 bad(a=>{patch(a,5,{solventWaterNg:999999999999});patch(a,4,{massKg:1000000000001/1e12});});
 bad(a=>patch(a,5,{massKg:1.001}));bad(a=>patch(a,5,{totalMassNg:1001000000000}));
 bad(a=>patch(a,5,{energyConvention:local}));bad(a=>patch(a,5,{version:1}));
 bad(a=>patch(a,3,{massKg:.009}));bad(a=>patch(a,3,{temperatureC:29.9}));
 bad(a=>patch(a,4,{ownerId:cfg.heatOwnerId}));bad(a=>patch(a,5,{temperatureMilliC:25001}));
 bad(a=>{a.inventory.samples.push({...before.inventory.samples[1]});a.inventory.samples.sort((x,y)=>x.sampleId-y.sampleId);refresh(a);});
 bad(a=>{a.inventory.config.productCapacityNg=1e12;});
 bad(a=>{a.inventory.config.referenceId=legacy;});
 bad(a=>{a.inventory.nextSampleId++;a.nextSampleId++;});bad(a=>{a.revision++;});
 bad(a=>{a.owners.find(o=>o.ownerId===cfg.productOwnerId).samples=[];});
 bad(a=>{a.lookups.find(x=>x.sampleId===2).sample=before.inventory.samples[1];});
 bad(a=>{a.lookups=a.lookups.filter(x=>x.sampleId!==2);});
 assert.throws(()=>auditRejectedCandidateDissolution(before,after,new Error('fake')),/Candidate audit/);
 assert.throws(()=>auditRejectedCandidateDissolution(before,before,null),/Candidate audit/);
});
test('QA rejects coherently forged alternate settlement and swapped reference/excess terms',()=>{
 const {q,before,after,r,report}=commit(setup());
 const bad=p=>assert.throws(()=>auditCandidateDissolution(before,after,q,{...r,...p}),/Candidate audit/);
 for(const p of [{createdIds:[2]},{retiredIds:[]},{remainingKg:0},{actualHeatLossJ:0},{actualDemandJ:report.legacyAlternativeJ},
  {actualDiluteReferenceJ:r.actualDiluteReferenceJ+r.actualExcessEnthalpyJ,actualExcessEnthalpyJ:0},
  {componentResidualNg:{sucrose:1,water:0}},{properties:{...r.properties,totalMassNg:1}},
  {properties:{...r.properties,specificHeatJPerKgK:4182}},{plan:{...r.plan,executable:true}},
  {plan:{...r.plan,referenceId:local}},{plan:{...r.plan,productionCompatible:true}},
  {plan:{...r.plan,diluteReferenceJ:r.actualDiluteReferenceJ+r.actualExcessEnthalpyJ,excessEnthalpyJ:0}}])bad(p);
 for(const alternate of [report.legacyAlternativeJ,report.localAlternativeJ,report.diluteReferenceJ]){
  const a=structuredClone(after),fake=structuredClone(r),source=a.inventory.samples.find(x=>x.sampleId===3);
  source.temperatureC=30-alternate/(.01*4182);refresh(a);
  fake.heatAfter={...source};fake.finalHeatTemperatureC=source.temperatureC;fake.requiredJ=alternate;fake.actualDemandJ=alternate;
  fake.actualHeatLossJ=.01*4182*(30-source.temperatureC);fake.candidateEnergyResidualJ=fake.actualHeatLossJ-alternate;
  fake.actualDiluteReferenceJ=alternate;fake.actualExcessEnthalpyJ=0;
  fake.plan.diluteReferenceJ=alternate;fake.plan.excessEnthalpyJ=0;fake.plan.requiredHeatIntoSystemJ=alternate;
  assert.throws(()=>auditCandidateDissolution(before,a,q,fake),/actual candidate reference plus excess heat settlement/);
 }
 console.log('GAIA_QA_CANDIDATE_CORRUPTION',JSON.stringify({physicalMutations:18,receiptMutations:13,alternateSettlementsRejected:3}));
});
