import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { CARBON_OXIDATION,getSpecies } from '../.sim-test/chemistry/index.js';
import { REFERENCE_CONTRACTS as contracts,LEGACY_REFERENCE_ID as L,LOCAL_REFERENCE_ID as D,
 CANDIDATE_REFERENCE_ID as C,HISTORICAL_PRODUCER_SHA as SHA,referenceStamp as stamp,
 assertReferenceCombination as compatible,referenceHessCycle as hess,
 planVersionedLegacyBudget as legacy,planVersionedLocalBudget as local,
 planVersionedCandidateBinary as binary,planVersionedCandidateChain as chain,
 inspectHistoricalReferenceBoundary as inspect,assessReferenceMigration as migration,
 referenceSensitivity as sensitivity } from '../.sim-test/physics/reference-contract.js';
const origin={boundaryId:'fixture:inventory:1',producerCommit:SHA};
const kg=1e12;
const bin={kind:'pure-crystal-plus-pure-water',crystalNg:342297000000,solventWaterNg:kg,
 crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,finalTemperatureMilliC:25000,pressurePa:100000};
const cycle={kind:'standard-reference-only',availableCrystalNg:342297000,solventWaterNg:kg,
 extentMicromol:1000,temperatureMilliC:25000,pressurePa:100000};
const cfg={graphiteOwnerId:'chemistry:graphite',oxygenOwnerId:'chemistry:oxygen',
 productOwnerId:'chemistry:product',heatAccountId:'chemistry:heat',referencePressurePa:100000,capacityJ:400000};
const pure=(ownerId,materialId,phase,massKg,temperatureC=25)=>({ownerId,materialId,phase,massKg,temperatureC});
const ox=()=>PhysicalInventory.initialize([pure(cfg.graphiteOwnerId,'graphite','solid',.012011),
 pure(cfg.oxygenOwnerId,'oxygen','gas',.031998)],cfg);
const sc={crystalOwnerId:'solution:crystal',solventOwnerId:'solution:solvent',
 heatOwnerId:'solution:heat',productOwnerId:'solution:product',productCapacityNg:3*kg,pressurePa:100000};
const experiment=()=>PhysicalInventory.initializeSolutionExperiment([
 pure(sc.crystalOwnerId,'sucrose','solid',.002),pure(sc.solventOwnerId,'water','liquid',1),
 pure(sc.heatOwnerId,'water','liquid',.01,30)],sc);
const clone=x=>JSON.parse(JSON.stringify(x));
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
test('immutable distinct reference datasets and standard states; production unchanged',()=>{
 assert.equal(contracts[L].formationJPerMol['sucrose-solid'],-2222900);
 assert.equal(contracts[C].formationJPerMol['sucrose-solid'],-2226690);
 assert.equal(contracts[D].formationJPerMol,null);
 assert.deepEqual(contracts[L].speciesIdentity['carbon-dioxide'],{phase:'gas',molarMassMgPerMol:44009});
 assert.equal(Object.keys(contracts[C].speciesIdentity).length,5);
 assert.equal(contracts[C].speciesIdentity['sucrose-aqueous'].phase,'aqueous');
 assert.ok(Object.isFrozen(contracts[L].speciesIdentity['water-liquid']));
 assert.equal(contracts[D].finiteExcessModel,null);
 assert.equal(contracts[C].finiteExcessModel.linearJkgPerMol2,563.2);
 for(const id of [L,D,C]){
   assert.equal(contracts[id].temperatureK,298.15);assert.equal(contracts[id].pressurePa,100000);
   assert.ok(Object.isFrozen(contracts[id])&&Object.isFrozen(contracts[id].provenance));
 }
 assert.equal(getSpecies('sucrose-solid').formationEnthalpyJPerMol,-2222900);
 assert.ok(Object.isFrozen(contracts[C].formationJPerMol)&&Object.isFrozen(contracts[C].finiteExcessModel));
});
test('reference compatibility matrix rejects all cross-convention pairs, missing and forged stamps',()=>{
 for(const [op,accepted] of [['formal-hess',[L,C]],['legacy-budget',[L]],['local-dissolution-budget',[D]],
 ['candidate-binary-budget',[C]],['candidate-reference-chain',[C]],['finite-hydrolysis',[]],['production-migration',[]]]){
   for(const a of [L,D,C])for(const b of [L,D,C]){
     if(a===b&&accepted.includes(a))assert.deepEqual(compatible(op,[stamp(a),stamp(b)]),stamp(a));
     else assert.throws(()=>compatible(op,[stamp(a),stamp(b)]));
   }
 }
 for(const invalid of [null,{}, {schemaVersion:2,referenceId:C},{schemaVersion:1,referenceId:'unknown'},
 {...stamp(C),temperatureK:298.15},{...stamp(C),formationJPerMol:-2226690}])
 assert.throws(()=>compatible('formal-hess',[invalid]));
 assert.throws(()=>compatible('formal-hess',[]));
 assert.throws(()=>compatible('formal-hess',Array(257).fill(stamp(C))));
 assert.throws(()=>compatible('unknown',[stamp(C)]));
 assert.throws(()=>stamp('__proto__'));
});
test('Hess cycle from independent literal formation sums and exact sensitivity',()=>{
 const p=hess(stamp(C)),q=hess(stamp(L));
 assert.equal(p.dissolutionJPerMol,-2220840-(-2226690));
 assert.equal(p.hydrolysisJPerMol,-1262190-1259410+2220840+285830);
 assert.equal(p.netJPerMol,-1262190-1259410+2226690+285830);
 assert.equal(p.netJPerMol,-9080);assert.equal(q.netJPerMol,-12870);
 assert.equal(p.finiteChainHeatJ,null);assert.throws(()=>hess(stamp(D)));
 const s=sensitivity(1000000);
 assert.equal(s.candidateMinusLegacyMicroJ,3790000000);
 assert.equal(s.localMinusLegacyMicroJ,4080000000);
 assert.equal(s.localMinusCandidateMicroJ,290000000);
 assert.equal(s.candidateSolidFormationDifferenceMicroJ,-3790000000);
 assert.equal(s.observedDissolutionSpreadMicroJ,380000000);
 assert.equal(s.candidateNetMicroJ,-9080000000);
 assert.equal(s.diagnosticOnly,true);assert.equal(s.executable,false);
 console.log('GAIA_REFERENCE_MIGRATION_SENSITIVITY '+JSON.stringify(s));
});
test('candidate binary finite excess and pure-feed sensible terms independently reconstructed',()=>{
 const p=binary(stamp(C),bin).budget;
 assert.equal(p.totalMassNg,1342297000000);
 near(p.diluteReferenceJ,5850);near(p.excessEnthalpyJ,563.2-29.5);
 near(p.requiredHeatIntoSystemJ,6383.7);assert.equal(p.finalSensibleJ,0);
 const r={...bin,crystalTemperatureMilliC:20000,waterTemperatureMilliC:24000};
 const q=binary(stamp(C),r).budget;
 const initial=.342297*1240*(-5)+4182*(-1);
 near(q.initialSensibleJ,initial);near(q.requiredHeatIntoSystemJ,6383.7-initial);
 assert.throws(()=>binary(stamp(D),bin));assert.throws(()=>binary(stamp(L),bin));
 assert.throws(()=>binary(stamp(C),{...bin,crystalNg:684594000001}));
 assert.equal(binary(stamp(C),{...bin,crystalNg:684594000000}).budget.molalityMolPerKgWater,2);
 const tiny=binary(stamp(C),{...bin,crystalNg:1}).budget;
 near(tiny.diluteReferenceJ,5850/342297000000,1e-20);
 assert.deepEqual(binary(stamp(C),bin),binary(clone(stamp(C)),clone(bin)));
 console.log('GAIA_REFERENCE_MIGRATION_BINARY '+JSON.stringify(p));
});
test('candidate chain retains finite solvent and unknown mixed energy, no forced correction',()=>{
 const p=chain(stamp(C),cycle).budget;
 assert.equal(p.product.glucoseAqueousNg,180156000);
 assert.equal(p.product.fructoseAqueousNg,180156000);
 assert.equal(p.product.solventWaterNg,999981985000);
 assert.equal(p.beforeMassNg,p.afterMassNg);
 assert.equal(p.dissolutionReferenceMicroJ,5850000);
 assert.equal(p.hydrolysisReferenceMicroJ,-14930000);
 assert.equal(p.netReferenceMicroJ,-9080000);
 assert.equal(p.finiteChainHeatJ,null);assert.equal(p.finiteHydrolysisHeatJ,null);
 assert.equal(p.productMixedExcessJ,null);assert.equal(p.mixedSolutionHeatCapacityJPerK,null);
 assert.equal(p.mixedSolutionDensityKgPerM3,null);assert.equal(p.executable,false);
 assert.throws(()=>chain(stamp(L),cycle));assert.throws(()=>chain(stamp(D),cycle));
 assert.throws(()=>chain(stamp(C),{...cycle,kind:'physical'}));
 assert.throws(()=>chain(stamp(C),{...cycle,solventWaterNg:1000000000}));
 console.log('GAIA_REFERENCE_MIGRATION_CHAIN '+JSON.stringify(p));
});
test('legacy pure planner keeps graphite reference budget and rejects candidate/local tags',()=>{
 const r={boundary:'constant-pressure',pressurePa:100000,thermal:[],
 reaction:{equation:CARBON_OXIDATION,available:[{speciesId:'carbon-graphite',amountMol:1},{speciesId:'oxygen',amountMol:1}],
 extentMol:1,reactantTemperatureC:25,productTemperatureC:25},
 accounts:[{id:'sink',channel:'heat',authorization:'receive',balanceJ:0,capacityJ:400000,flowJ:-393510}]};
 const p=legacy(stamp(L),r);
 assert.equal(p.budget.chemicalChangeJ,-393510);assert.equal(p.budget.accounts[0].afterJ,393510);
 assert.equal(p.executable,false);
 assert.throws(()=>legacy(stamp(C),r));assert.throws(()=>legacy(stamp(D),r));
});
test('local dilute planner remains explicitly separate from candidate and legacy',()=>{
 const r={mode:'energy-budget',pressurePa:100000,
 crystal:{materialId:'sucrose',phase:'solid',massNg:1e9,temperatureMilliC:25000},
 solvent:{materialId:'water',phase:'liquid',massNg:kg,temperatureMilliC:25000},
 requestedDissolvedNg:1e9,finalTemperatureMilliC:25000};
 const p=local(stamp(D),r);
 near(p.budget.energy.netHeatIntoSystemJ,.001/.342297*6140);
 assert.equal(p.budget.energy.couplingSupported,false);assert.equal(p.executable,false);
 assert.throws(()=>local(stamp(C),r));assert.throws(()=>local(stamp(L),r));
 assert.throws(()=>local(stamp(D),{...r,mode:'mass-only'}));
});
test('historical actual committed graphite account is preserved, not relabeled or spendable',()=>{
 const inv=ox();
 const receipt=inv.transformCarbon({kind:'carbon-oxidation',expectedRevision:0,
 graphiteSampleId:1,oxygenSampleId:2,graphiteOwnerId:cfg.graphiteOwnerId,oxygenOwnerId:cfg.oxygenOwnerId,
 productOwnerId:cfg.productOwnerId,heatAccountId:cfg.heatAccountId,requestedExtentMol:1});
 const s=inv.snapshot(),copy=clone(s),p=inspect(s,origin);
 near(receipt.nextAccount.receivedJ,393510,1e-7);
 assert.equal(p.account.receivedJ,s.referenceChemistry.receivedJ);
 assert.equal(p.account.capacityJ,400000);assert.equal(p.account.spendable,false);
 assert.deepEqual(p.reference,stamp(L));assert.equal(p.revision,1);
 const m=migration(s,origin,stamp(C));
 assert.equal(m.status,'blocked');assert.equal(m.executable,false);assert.deepEqual(m.source,p);
 assert.equal('nextAccount' in m,false);assert.equal('snapshot' in m,false);
 assert.throws(()=>compatible('legacy-budget',[p.reference,stamp(C)]));
 assert.deepEqual(inv.snapshot(),copy);assert.deepEqual(inspect(clone(s),clone(origin)),p);
 console.log('GAIA_REFERENCE_MIGRATION_LEGACY_BOUNDARY '+JSON.stringify(p));
});
test('actual local composite and cooled reservoir stay isolated across snapshot inspection',()=>{
 const inv=experiment();
 const empty=inspect(inv.solutionSnapshot(),origin);
 assert.equal(empty.mode,'isolated-local-experiment');assert.deepEqual(empty.reference,stamp(D));
 assert.deepEqual(empty.localSolutionIds,[]);
 const receipt=inv.dissolveSucroseLocal({kind:'dissolve-sucrose-local',expectedRevision:0,
 crystalSampleId:1,solventSampleId:2,heatSampleId:3,
 crystalOwnerId:sc.crystalOwnerId,solventOwnerId:sc.solventOwnerId,heatOwnerId:sc.heatOwnerId,
 productOwnerId:sc.productOwnerId,requestedDissolvedNg:1e9});
 const s=inv.solutionSnapshot(),copy=clone(s),p=inspect(s,origin);
 assert.deepEqual(p.reference,stamp(D));assert.equal(p.account,null);
 assert.deepEqual(p.localSolutionIds,[receipt.solution.sampleId]);
 assert.equal(p.revision,1);assert.equal(receipt.solution.energyConvention,'local-direct-dissolution-reference');
 const m=migration(s,origin,stamp(C));assert.equal(m.status,'blocked');
 assert.throws(()=>compatible('candidate-binary-budget',[p.reference,stamp(C)]));
 assert.deepEqual(inv.solutionSnapshot(),copy);
 assert.deepEqual(inspect(clone(s),clone(origin)),p);
 console.log('GAIA_REFERENCE_MIGRATION_LOCAL_BOUNDARY '+JSON.stringify(p));
});
test('untagged matter-only inventory is not assigned a formation account',()=>{
 const s=PhysicalInventory.initialize([pure('hub:1','water','liquid',1)]).snapshot();
 const p=inspect(s,origin);
 assert.equal(p.reference,null);assert.equal(p.account,null);assert.equal(p.mode,'matter-only');
 assert.throws(()=>compatible('legacy-budget',[p.reference]));
 assert.equal(migration(s,origin,stamp(C)).status,'blocked');
});
test('historical provenance, snapshot and account spoofing cannot silently reclassify',()=>{
 const s=ox().snapshot();
 for(const o of [{...origin,producerCommit:'unknown'},{...origin,boundaryId:''},
 {...origin,referenceId:C},null])assert.throws(()=>inspect(s,o));
 for(const a of [{...s,referenceId:C},{...s,referenceChemistry:{...s.referenceChemistry,referenceId:C}},
 {...s,referenceChemistry:{...s.referenceChemistry,receivedJ:1}},
 {...s,referenceChemistry:{...s.referenceChemistry,receivedJ:Infinity}},
 {...s,samples:[{...s.samples[0],energyConvention:'local-direct-dissolution-reference'}]},
 {...s,version:3}])assert.throws(()=>inspect(a,origin));
 assert.throws(()=>migration(s,origin,stamp(L)));assert.throws(()=>migration(s,origin,stamp(D)));
 const local=experiment().solutionSnapshot();
 assert.throws(()=>inspect({...local,referenceChemistry:s.referenceChemistry},origin));
 assert.throws(()=>inspect({...local,kind:'global'},origin));
});
test('exact integer microJ range, precision and deterministic detached metadata',()=>{
 for(const e of [0,-1,.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,Number.MAX_SAFE_INTEGER])
 assert.throws(()=>sensitivity(e));
 const max=Math.floor(Number.MAX_SAFE_INTEGER/12870);
 assert.equal(sensitivity(max).legacyNetMicroJ,Number(-12870n*BigInt(max)));
 assert.throws(()=>sensitivity(max+1));
 assert.deepEqual(sensitivity(7),sensitivity(7));assert.equal(sensitivity(7).candidateMinusLegacyMicroJ,26530);
 const s=clone(ox().snapshot()),p=inspect(s,origin);s.referenceChemistry.capacityJ=10;
 assert.equal(p.account.capacityJ,400000);
 assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.account)&&Object.isFrozen(p.reference));
});
