import test from 'node:test';
import assert from 'node:assert/strict';
import { SOLUTION_THERMOCHEMISTRY_REFERENCE as ref,compareSolutionReferences as compare,
 planBinaryDissolutionReferenceBudget as binary,planDissolutionHydrolysisReferenceChain as chain } from '../.sim-test/physics/solution-thermochemistry.js';
import { getSpecies } from '../.sim-test/chemistry/index.js';
import { planEnergyBudget } from '../.sim-test/physics/energy-accounting.js';

const kg=1e12;
const B=(crystalNg=342297000,solventWaterNg=kg)=>({kind:'pure-crystal-plus-pure-water',
 crystalNg,solventWaterNg,crystalTemperatureMilliC:25000,waterTemperatureMilliC:25000,
 finalTemperatureMilliC:25000,pressurePa:100000});
const C=(extentMicromol=1000,solventWaterNg=kg,availableCrystalNg=342297000)=>({
 kind:'standard-reference-only',extentMicromol,solventWaterNg,availableCrystalNg,
 temperatureMilliC:25000,pressurePa:100000});
const close=(a,b,tol=1e-11)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b)),a+' != '+b);
test('source constrained candidate and production discrepancy, no registry edits',()=>{
 const a=compare();
 assert.equal(a.legacyDissolutionJPerMol,2060);
 assert.equal(a.direct6140DifferenceJPerMol,4080);
 assert.equal(a.candidateDifferenceJPerMol,3790);
 assert.equal(ref.formationJPerMol['sucrose-solid'],-2226690);
 assert.equal(ref.formationJPerMol['sucrose-aqueous'],-2220840);
 assert.equal(ref.netHydrolysisOfCrystalJPerMol,-9080);
 assert.equal(a.candidateCombustionJPerMol,-5639560);
 assert.equal(a.legacyCombustionJPerMol,-5643350);
 assert.equal(getSpecies('sucrose-solid').formationEnthalpyJPerMol,-2222900);
 assert.equal(a.productionCompatible,false);
 console.log('GAIA_SOLUTION_REFERENCE_COMPARISON '+JSON.stringify(a));
});
test('independent literal Hess cycle and all five species formation terms',()=>{
 const h=ref.formationJPerMol;
 assert.equal(h['sucrose-aqueous']-h['sucrose-solid'],5850);
 assert.equal(h['glucose-aqueous']+h['fructose-aqueous']-h['sucrose-aqueous']-h['water-liquid'],-14930);
 assert.equal(h['glucose-aqueous']+h['fructose-aqueous']-h['sucrose-solid']-h['water-liquid'],-9080);
 assert.equal(h['fructose-aqueous']-h['glucose-aqueous'],2780);
 assert.equal(Object.isFrozen(h),true);
});
test('binary excess enthalpy is separate from dilute reference and mass',()=>{
 const r=B(),p=binary(r);
 assert.equal(p.totalMassNg,r.crystalNg+r.solventWaterNg);
 close(p.soluteMol,.001);close(p.molalityMolPerKgWater,.001);
 close(p.diluteReferenceJ,5.85);close(p.excessEnthalpyJ,.001*(563.2*.001-29.5*.001**2));
 close(p.requiredHeatIntoSystemJ,5.85+.0005631705);
 assert.equal(p.finalSensibleJ,0);assert.equal(p.executable,false);
 const m=binary(B(342297000000));close(m.molalityMolPerKgWater,1);
 close(m.excessEnthalpyJ,533.7);close(m.requiredHeatIntoSystemJ,6383.7);
 console.log('GAIA_SOLUTION_BINARY_EXCESS '+JSON.stringify(m));
});
test('reference endpoint sensible budget independently reconstructed with actual pure-feed masses',()=>{
 const r={...B(),crystalTemperatureMilliC:20000,waterTemperatureMilliC:24000};
 const p=binary(r);
 const inH=.000342297*1240*(-5)+1*4182*(-1);
 close(p.initialSensibleJ,inH);close(p.requiredHeatIntoSystemJ,5.85+.0005631705-inH);
 close(p.requiredHeatIntoSystemJ+p.initialSensibleJ,p.diluteReferenceJ+p.excessEnthalpyJ);
 console.log('GAIA_SOLUTION_BINARY_SENSIBLE '+JSON.stringify(p));
});
test('exact component mass and independently reconstructed standard-reference cycle',()=>{
 const r=C(),p=chain(r),n=BigInt(r.extentMicromol);
 assert.equal(BigInt(p.dissolvedCrystalNg),342297n*n);
 assert.equal(BigInt(p.consumedWaterNg),18015n*n);
 assert.equal(BigInt(p.product.glucoseAqueousNg),180156n*n);
 assert.equal(BigInt(p.product.fructoseAqueousNg),180156n*n);
 assert.equal(BigInt(p.product.solventWaterNg)+18015n*n,BigInt(r.solventWaterNg));
 assert.equal(BigInt(p.product.totalMassNg)+BigInt(p.remainingCrystalNg),BigInt(r.availableCrystalNg)+BigInt(r.solventWaterNg));
 assert.equal(p.intermediate.totalMassNg,p.product.totalMassNg);
 assert.equal(p.dissolutionReferenceMicroJ,Number(n*5850n));
 assert.equal(p.hydrolysisReferenceMicroJ,Number(n*(-14930n)));
 assert.equal(p.netReferenceMicroJ,Number(n*((-1262190n-1259410n)-(-2226690n-285830n))));
 assert.equal(p.sensibleChangeJ,0);
 assert.equal(p.finiteChainHeatJ,null);assert.equal(p.finiteHydrolysisHeatJ,null);
 assert.equal(p.productMixedExcessJ,null);assert.equal(p.mixedSolutionHeatCapacityJPerK,null);
 assert.equal(p.mixedSolutionDensityKgPerM3,null);assert.equal(p.executable,false);
 console.log('GAIA_SOLUTION_REFERENCE_CHAIN '+JSON.stringify(p));
});
test('retain unselected crystal and exact water, deterministic finite reference chain',()=>{
 const r=C(1000,kg,342297001),p=chain(r);
 assert.equal(p.remainingCrystalNg,1);
 assert.equal(p.afterMassNg,p.beforeMassNg);
 assert.deepEqual(p,chain(JSON.parse(JSON.stringify(r))));
 assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.product)&&Object.isFrozen(p.intermediate));
 r.availableCrystalNg=0;assert.equal(p.remainingCrystalNg,1);
});
test('reject insufficient matter and finite mixture heat requests',()=>{
 for(const r of [C(1001),C(1000,18015000),C(1000,18015001),C(1000,1000000000),
 {...C(),kind:'physical'}, {...C(),finiteMixingCorrectionJ:0}, {...C(),temperatureMilliC:26000},
 {...C(),pressurePa:101325}])assert.throws(()=>chain(r));
});
test('bounded molality and reference-only solution endpoints, no arbitrary material properties',()=>{
 assert.equal(binary(B(684594000000)).molalityMolPerKgWater,2);
 assert.throws(()=>binary(B(684594000001)));
 for(const r of [{...B(),finalTemperatureMilliC:25001},{...B(),crystalTemperatureMilliC:19999},
 {...B(),waterTemperatureMilliC:30001},{...B(),pressurePa:101325},{...B(),kind:'mixed-sugars'},
 {...B(),heatCapacityJPerKgK:4182},B(0),B(1,0),B(-1),B(.5),B(Infinity),B(Number.MAX_SAFE_INTEGER,1)])
 assert.throws(()=>binary(r));
});
test('exact dilute fixture boundary and deterministic mass/energy oracle',()=>{
 for(const e of [1,7,100,1000,4999]){
   const w=200000000*e+18015*e, s=342297*e;
   const p=chain(C(e,w,s+1));
   assert.equal(p.remainingCrystalNg,1);assert.equal(p.product.solventWaterNg,200000000*e);
   assert.equal(p.netReferenceMicroJ,-9080*e);assert.equal(p.afterMassNg,p.beforeMassNg);
   assert.throws(()=>chain(C(e,w-1,s)));
 }
 for(const bad of [0,-1,.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>chain(C(bad)));
});
test('production energy planner still rejects dissolution, candidate cannot be applied as a reaction',()=>{
 assert.throws(()=>planEnergyBudget({boundary:'constant-pressure',pressurePa:100000,thermal:[],accounts:[],
  reaction:{equation:{id:'dissolve',reactants:[{speciesId:'sucrose-solid',coefficient:1}],
  products:[{speciesId:'sucrose-aqueous',coefficient:1}]},available:[{speciesId:'sucrose-solid',amountMol:1}],
  extentMol:1,reactantTemperatureC:25,productTemperatureC:25}}));
 assert.throws(()=>binary({...B(),referenceId:ref.id}));
});
