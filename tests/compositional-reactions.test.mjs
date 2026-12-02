import test from 'node:test';
import assert from 'node:assert/strict';
import { compositionRecord, describeComposition, planHydrolysisComposition, projectCandidateComposition,
  planCandidateInventoryHydrolysis, assertPhysicalHydrolysisSupported } from '../.sim-test/chemistry/compositional-reactions.js';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { createReaction } from '../.sim-test/chemistry/reactions.js';
import { planEnergyBudget } from '../.sim-test/physics/energy-accounting.js';
import { combineSamples } from '../.sim-test/materials/index.js';
import { stepThermalContact } from '../.sim-test/thermal/index.js';

const reference=Object.freeze({schemaVersion:1,referenceId:'calorimetric-reference-candidate-v1'});
const MAX=2**50;
const W='water-liquid',S='sucrose-aqueous',G='glucose-aqueous',F='fructose-aqueous';
const components=(w=1e12,s=342_297_000,g=0,f=0)=>({[W]:w,[S]:s,[G]:g,[F]:f});
const composition=(c=components(),patch={})=>({version:1,kind:'aqueous-carbohydrate-composition-proposal',
 phase:'liquid-solution',reference,temperatureMilliC:25000,pressurePa:100000,componentsNg:c,...patch});
const capacity=(patch={})=>({totalMassNg:MAX,componentMaxNg:components(MAX,MAX,MAX,MAX),minimumRetainedWaterNg:1,...patch});
const request=(patch={})=>({kind:'plan-aqueous-sucrose-hydrolysis',reference,extentMicromol:500,
 source:{inventoryLifecycleId:'experiment:1',sampleId:5,expectedRevision:1,ownerId:'solution-candidate:product'},
 destinationOwnerId:'proposed:product',capacity:capacity(),...patch});

// Independent exact ledger, with a product denominator rather than LCM.
// All numbers literal from the rounded C/H/O registry, not implementation.
const D=18015n*342297n*180156n*1000000n;
function independent(c) {
 const w=BigInt(c[W])*(D/(18015n*1000000n)),s=BigInt(c[S])*(D/(342297n*1000000n)),
 g=BigInt(c[G])*(D/(180156n*1000000n)),f=BigInt(c[F])*(D/(180156n*1000000n));
 return {mass:Object.values(c).reduce((a,b)=>a+BigInt(b),0n),C:12n*s+6n*g+6n*f,
  H:2n*w+22n*s+12n*g+12n*f,O:w+11n*s+6n*g+6n*f};
}
function verify(p) {
 const a=independent(p.before.composition.componentsNg),b=independent(p.after.composition.componentsNg);
 assert.deepEqual(a,b);
 for(const d of [p.before,p.after]) {
  assert.equal(BigInt(d.totalMassNg),a.mass);
  assert.equal(d.totalMassKg,d.totalMassNg/1e12);
  for(const e of ['C','H','O']) assert.equal(BigInt(d.elementAtomMol.numerators[e])*D,
   a[e]*BigInt(d.elementAtomMol.denominator));
 }
 const n=BigInt(p.extentMicromol);
 assert.equal(BigInt(p.consumedNg[W]),18015n*n);assert.equal(BigInt(p.consumedNg[S]),342297n*n);
 assert.equal(BigInt(p.producedNg[G]),180156n*n);assert.equal(BigInt(p.producedNg[F]),180156n*n);
 for(const s of [W,S,G,F]) assert.equal(p.after.composition.componentsNg[s],
  p.before.composition.componentsNg[s]-p.consumedNg[s]+p.producedNg[s]);
 assert.deepEqual(p.residual,{massNg:0,elementAtomMolNumerators:{C:'0',H:'0',O:'0'}});
 assert.equal(p.executable,false);assert.equal(p.status,'blocked-missing-physical-energy-contract');
 assert.deepEqual(p.energy,{finiteReactionHeatJ:null,heatSettlement:null,productionCompatible:false});
 assert.equal(p.lineage.successorSampleId,null);assert.equal(p.lineage.committedRevision,null);
 return {massResidualNg:Number(b.mass-a.mass),atomResidualNumerators:{C:(b.C-a.C).toString(),
  H:(b.H-a.H).toString(),O:(b.O-a.O).toString()},atomDenominator:D.toString()};
}
test('four distinct components derive total and exact fractional atom-moles without duplicate holdings',()=>{
 const c=components(1_000_000_000_001,342_297_001,17,19),input=composition(c),d=describeComposition(input);
 const a=independent(c);
 assert.equal(d.totalMassNg,1_000_342_297_038);
 for(const e of ['C','H','O'])assert.equal(BigInt(d.elementAtomMol.numerators[e])*D,a[e]*BigInt(d.elementAtomMol.denominator));
 assert.equal(Object.hasOwn(d.composition,'massKg'),false);assert.equal(Object.hasOwn(d.composition,'totalMassNg'),false);
 assert.equal(Object.hasOwn(d.composition,'sampleId'),false);
 assert.deepEqual(d.physicalProperties,{heatCapacityJPerK:null,densityKgPerM3:null,volumeM3:null,
  finiteExcessEnthalpyJ:null,finiteEnthalpyJ:null,phaseStabilityValidated:false});
 assert.ok(Object.isFrozen(d)&&Object.isFrozen(d.composition)&&Object.isFrozen(d.composition.componentsNg)
  &&Object.isFrozen(d.elementAtomMol.numerators)&&Object.isFrozen(d.physicalProperties));
 assert.deepEqual(describeComposition(JSON.parse(JSON.stringify(d.composition))),d);
 c[W]=1;assert.equal(d.composition.componentsNg[W],1_000_000_000_001);
});
test('partial aqueous hydrolysis preserves retained solvent, unreacted sucrose and prior hexoses exactly',()=>{
 const input=composition(components(1e12,342_297_000,7,11));
 const p=planHydrolysisComposition(input,request());
 assert.equal(p.maximumReactantExtentMicromol,1000);
 assert.deepEqual(p.limitingReactants,[S]);
 assert.deepEqual(p.after.composition.componentsNg,components(999_990_992_500,171_148_500,90_078_007,90_078_011));
 assert.deepEqual(p.consumedNg,components(9_007_500,171_148_500,0,0));
 assert.deepEqual(p.producedNg,components(0,0,90_078_000,90_078_000));
 const independentResidual=verify(p);
 assert.deepEqual(input.componentsNg,components(1e12,342_297_000,7,11));
 console.log('GAIA_COMPOSITION_PARTIAL',JSON.stringify({proposal:p,independentResidual}));
});
test('complete sucrose conversion leaves exact positive solvent and retains products',()=>{
 const p=planHydrolysisComposition(composition(components(1e12,342_297_000,0,0)),request({extentMicromol:1000}));
 assert.deepEqual(p.after.composition.componentsNg,components(999_981_985_000,0,180_156_000,180_156_000));
 verify(p);
});
test('water-limited and minimum-retained-water bounds reject rather than clip',()=>{
 const c=composition(components(36_031,1_026_891,0,0));
 const p=planHydrolysisComposition(c,request({extentMicromol:2}));
 assert.equal(p.maximumReactantExtentMicromol,2);assert.deepEqual(p.limitingReactants,[W]);
 assert.equal(p.after.composition.componentsNg[W],1);verify(p);
 for(const input of [composition(components(18_015,342_297)),composition(components(18_014,342_297))])
  assert.throws(()=>planHydrolysisComposition(input,request({extentMicromol:1})),/solvent/);
 assert.throws(()=>planHydrolysisComposition(c,request({extentMicromol:3})),/solvent/);
 assert.throws(()=>planHydrolysisComposition(c,request({extentMicromol:1,capacity:capacity({minimumRetainedWaterNg:36_032})})),/solvent/);
});
test('unreacted sub-micromole residue is retained, never rounded into a reaction',()=>{
 const p=planHydrolysisComposition(composition(components(18_016,342_298,1,2)),request({extentMicromol:1}));
 assert.deepEqual(p.after.composition.componentsNg,components(1,1,180_157,180_158));verify(p);
 assert.throws(()=>planHydrolysisComposition(composition(components(1e12,342_296)),request({extentMicromol:1})),/sucrose/);
 for(const extentMicromol of [0,-1,.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'1'])
  assert.throws(()=>planHydrolysisComposition(composition(),request({extentMicromol})));
});
test('reject arbitrary stoichiometry, crystalline aliases, duplicate and unsupported component fields',()=>{
 const input=composition();
 for(const patch of [{equation:{reactants:[],products:[]}},{reactionId:'glucose-oxidation-reference'},
  {consumedNg:components(0,1)},{producedNg:components(0,0,1,1)},{kind:'sucrose-hydrolysis-aqueous'}])
  assert.throws(()=>planHydrolysisComposition(input,request(patch)));
 for(const c of [{...components(),'sucrose-solid':1},{...components(),'oxygen':1},
  {[W]:1e12,[S]:342297,[G]:0},{...components(),[F]:-1},{...components(),[W]:0}])
  assert.throws(()=>compositionRecord(composition(c)));
 assert.throws(()=>createReaction({id:'unbalanced',reactants:[{speciesId:S,coefficient:1}],
  products:[{speciesId:G,coefficient:1},{speciesId:F,coefficient:1}]}));
});
test('canonical integer mass bound and representability preserve exact large ledgers and reject overflow',()=>{
 const c=components(MAX-342_297,342_297,0,0),p=planHydrolysisComposition(composition(c),request({extentMicromol:1}));
 assert.equal(p.before.totalMassNg,MAX);verify(p);
 for(const c of [components(MAX,1),components(MAX+1,0),components(1e12,1.5),components(1e12,NaN),
  components(1e12,Infinity),components(1e12,'342297')])
  assert.throws(()=>compositionRecord(composition(c)));
});
test('capacity applies to total and individual proposed product components, including pre-existing solutes',()=>{
 const input=composition(components(1e12,342_297_000,7,11));
 const exact=capacity({totalMassNg:1_000_342_297_018,
  componentMaxNg:components(999_990_992_500,171_148_500,90_078_007,90_078_011),
  minimumRetainedWaterNg:999_990_992_500});
 verify(planHydrolysisComposition(input,request({capacity:exact})));
 for(const cap of [{...exact,totalMassNg:exact.totalMassNg-1},
  {...exact,componentMaxNg:{...exact.componentMaxNg,[G]:90_078_006}},
  {...exact,componentMaxNg:{...exact.componentMaxNg,[F]:90_078_010}},
  {...exact,minimumRetainedWaterNg:0},{...exact,minimumRetainedWaterNg:exact.minimumRetainedWaterNg+1}])
  assert.throws(()=>planHydrolysisComposition(input,request({capacity:cap})));
});
test('candidate reference only, no alternate phase/temperature/pressure or legacy reference inference',()=>{
 for(const referenceId of ['gaia-formation-reference-v1','gaia-local-direct-dissolution-v1',
  'local-direct-dissolution-reference','unknown']) {
  const stamp={schemaVersion:1,referenceId};
  assert.throws(()=>compositionRecord(composition(components(),{reference:stamp})));
  assert.throws(()=>planHydrolysisComposition(composition(),request({reference:stamp})));
 }
 for(const patch of [{reference:{referenceId:reference.referenceId}},
  {reference:{...reference,heatJ:10}},{temperatureMilliC:24999},{temperatureMilliC:25001},
  {pressurePa:101325},{phase:'solid'},{version:2},{massKg:1},{totalMassNg:1}])
  assert.throws(()=>compositionRecord(composition(components(),patch)));
});
test('no energy contract or approval flag can turn a composition proposal into physical execution',()=>{
 assert.throws(()=>assertPhysicalHydrolysisSupported(reference),/Unsupported operation|finite mixed/);
 const p=planHydrolysisComposition(composition(),request());
 for(const patch of [{energy:{finiteReactionHeatJ:0}},{architectureApproved:true},
  {heatCapacityJPerK:4182},{finiteExcessEnthalpyJ:0}])
  assert.throws(()=>planHydrolysisComposition(composition(),request(patch)));
 assert.throws(()=>PhysicalInventory.initialize([p.after.composition]));
 assert.throws(()=>combineSamples(p.after.composition,p.before.composition));
 assert.throws(()=>stepThermalContact(p.after.composition,p.before.composition,{conductanceWPerK:1,tickDurationSeconds:1}));
 assert.throws(()=>planEnergyBudget({boundary:'constant-pressure',pressurePa:100000,
  thermal:[{id:'proposal',sample:p.after.composition,finalTemperatureC:25}],accounts:[]}));
});
test('prospective lineage is immutable, never allocates or claims verified authority',()=>{
 const q=request(),p=planHydrolysisComposition(composition(),q);
 assert.deepEqual(p.lineage.source,q.source);assert.equal(p.lineage.destinationOwnerId,q.destinationOwnerId);
 assert.equal(p.lineage.sourceIdentityVerified,false);assert.equal(p.lineage.successorSampleId,null);
 assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.lineage)&&Object.isFrozen(p.lineage.source)&&Object.isFrozen(p.capacity.componentMaxNg));
 q.source.sampleId=9;q.capacity.componentMaxNg[W]=1;
 assert.equal(p.lineage.source.sampleId,5);assert.equal(p.capacity.componentMaxNg[W],MAX);
 for(const patch of [{sampleId:0},{sampleId:1.5},{expectedRevision:-1},{expectedRevision:Infinity},
  {inventoryLifecycleId:''},{ownerId:' bad'},{successorSampleId:99}])
  assert.throws(()=>planHydrolysisComposition(composition(),request({source:{...request().source,...patch}})));
 assert.throws(()=>planHydrolysisComposition(composition(),request({destinationOwnerId:''})));
});
const cfg={referenceId:reference.referenceId,crystalOwnerId:'solution-candidate:crystal',
 solventOwnerId:'solution-candidate:solvent',heatOwnerId:'solution-candidate:heat',
 productOwnerId:'solution-candidate:product',productCapacityNg:2e12,pressurePa:100000};
const pure=(c)=>[{ownerId:c.crystalOwnerId,materialId:'sucrose',phase:'solid',massKg:.002,temperatureC:25},
 {ownerId:c.solventOwnerId,materialId:'water',phase:'liquid',massKg:1,temperatureC:25},
 {ownerId:c.heatOwnerId,materialId:'water',phase:'liquid',massKg:.01,temperatureC:30}];
function binaryRequest(c,kind) {return {kind,expectedRevision:0,crystalSampleId:1,solventSampleId:2,heatSampleId:3,
 crystalOwnerId:c.crystalOwnerId,solventOwnerId:c.solventOwnerId,heatOwnerId:c.heatOwnerId,
 productOwnerId:c.productOwnerId,requestedDissolvedNg:1e9};}
test('read-only observation of an actual candidate solution yields a proposal without inventory, index or heat mutation',()=>{
 const inv=PhysicalInventory.initializeCandidateSolutionExperiment(pure(cfg),cfg);
 const receipt=inv.dissolveSucroseCandidate({...binaryRequest(cfg,'dissolve-sucrose-candidate'),referenceId:reference.referenceId});
 const before=inv.candidateSolutionSnapshot(),s=receipt.solution;
 const q=request({source:{...request().source,sampleId:s.sampleId,ownerId:s.ownerId}});
 const p=planCandidateInventoryHydrolysis(inv,q);
 assert.equal(p.sourceObservation.sampleMatched,true);assert.equal(p.sourceObservation.lifecycleIdentityVerified,false);
 assert.equal(p.sourceObservation.ownerPermissionVerified,false);assert.equal(p.sourceObservation.freeDestinationCapacityVerified,false);
 assert.deepEqual(p.before.composition,projectCandidateComposition(s));
 assert.deepEqual(p.before.composition.componentsNg,components(1e12,1e9));
 const independentResidual=verify(p);
 assert.deepEqual(inv.candidateSolutionSnapshot(),before);
 for(const x of before.samples)assert.equal(inv.getCandidateSample(x.sampleId),x);
 assert.deepEqual(inv.forCandidateOwner(cfg.productOwnerId),[s]);
 for(const patch of [{expectedRevision:0},{sampleId:1},{sampleId:99},{ownerId:'wrong'}])
  assert.throws(()=>planCandidateInventoryHydrolysis(inv,{...q,source:{...q.source,...patch}}));
 const restored=PhysicalInventory.restoreCandidateSolutionExperiment(JSON.parse(JSON.stringify(before)));
 assert.deepEqual(planCandidateInventoryHydrolysis(restored,q),p);
 assert.deepEqual(restored.candidateSolutionSnapshot(),before);
 console.log('GAIA_COMPOSITION_ACTUAL_SOURCE',JSON.stringify({snapshotBefore:before,snapshotAfter:inv.candidateSolutionSnapshot(),
  proposal:p,independentResidual}));
});
test('local experiment records cannot be retagged by the projection or passed through the candidate observer',()=>{
 const {referenceId,...rest}=cfg;
 const localCfg={...rest,crystalOwnerId:'solution:crystal',solventOwnerId:'solution:solvent',
  heatOwnerId:'solution:heat',productOwnerId:'solution:product'};
 const inv=PhysicalInventory.initializeSolutionExperiment(pure(localCfg),localCfg);
 const r=inv.dissolveSucroseLocal(binaryRequest(localCfg,'dissolve-sucrose-local'));
 const before=inv.solutionSnapshot();
 assert.throws(()=>projectCandidateComposition(r.solution));
 assert.throws(()=>planCandidateInventoryHydrolysis(inv,request({source:{...request().source,
  sampleId:r.solution.sampleId,ownerId:r.solution.ownerId}})));
 assert.deepEqual(inv.solutionSnapshot(),before);
});
test('deterministic arbitrary canonical residuals and sequential proposals retain all atoms',()=>{
 for(let i=1;i<=64;i++){
  const c=composition(components(18015*(i+4)+i,342297*(i+2)+i,11*i,13*i));
  const q=request({extentMicromol:i}),p=planHydrolysisComposition(c,q);
  verify(p);assert.deepEqual(planHydrolysisComposition(JSON.parse(JSON.stringify(c)),JSON.parse(JSON.stringify(q))),p);
  const p2=planHydrolysisComposition(p.after.composition,request({extentMicromol:2}));
  verify(p2);
  assert.equal(p2.after.composition.componentsNg[S],i);
 }
});
