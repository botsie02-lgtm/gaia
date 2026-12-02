import test from 'node:test';
import assert from 'node:assert/strict';
import { CANDIDATE_REFERENCE_ID as C, LEGACY_REFERENCE_ID as L,LOCAL_REFERENCE_ID as D,
 referenceStamp,assertReferenceCombination } from '../.sim-test/physics/reference-contract.js';
import { INVERT_DENSITY_EVIDENCE as densityEvidence,INVERT_ACTIVITY_EVIDENCE as activityEvidence,
 HYDROLYSIS_CALORIMETRY_EVIDENCE as heatEvidence,describeCarbohydrateMixture as describe,
 inspectBufferedHydrolysisPoint as measured,projectFiniteHydrolysis as project } from '../.sim-test/physics/mixed-solution-thermodynamics.js';

const stamp=referenceStamp(C),kg=1e12;
const composition=(w,s,g,f)=>({solventWaterNg:w,sucroseAqueousNg:s,glucoseAqueousNg:g,
 fructoseAqueousNg:f,temperatureMilliC:25000,pressurePa:100000});
const invert=(q)=>composition((100-q)*1e10,0,q*5e9,q*5e9);
const request=(e=1000000,s=342297000000,w=kg)=>({reference:stamp,initial:composition(w,s,0,0),extentMicromol:e});
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
test('NBS equation 8 reproduces the seven in-domain observed Table 3 density values',()=>{
 const rows=[[9.6649,1035.27],[11.4917,1042.82],[15.1604,1058.12],[18.7575,1073.58],
 [26.936,1110.10],[30.9614,1128.75],[34.8913,1147.57]];
 let max=0;
 for(const [q,observed] of rows){
   const solute=Math.round(q*1e10);
   const p=describe(stamp,composition(kg-solute,0,solute/2,solute/2));
   const independent=1000*(.997077+.00382778*q+.00001261903*q*q+.00000004235*q**3-.0000000001661*q**4);
   near(p.densityKgPerM3,independent,1e-9);
   near(p.volumeM3,1/independent,1e-15);
   max=Math.max(max,Math.abs(p.densityKgPerM3-observed));
   assert.equal(p.densityUncertaintyKgPerM3,null);
 }
 assert.ok(max>0.04&&max<=densityEvidence.observedFitResidualCeilingKgPerM3);
 console.log('GAIA_MIXED_DENSITY_FIT '+JSON.stringify({count:rows.length,maxObservedFitResidualKgPerM3:max}));
});
test('density strictly limited to equal hexose masses, 5–40 wt%, no extrapolation',()=>{
 for(const q of [5,15,30,40])assert.ok(describe(stamp,invert(q)).densityKgPerM3>1000);
 for(const c of [invert(4),invert(41),composition(950000000001,0,24999999999,25000000000),
 composition(850000000000,1,75000000000,75000000000),
 composition(850000000000,0,75000000001,75000000000),
 composition(850000000000,0,150000000000,0)])
 assert.equal(describe(stamp,c).densityKgPerM3,null);
 const p=describe(stamp,invert(15));assert.equal(p.densityModelId,densityEvidence.id);
 assert.equal(p.mixedHeatCapacityJPerK,null);assert.equal(p.mixedExcessEnthalpyJ,null);
 assert.equal(p.phaseEquilibriumValidated,false);assert.equal(p.executable,false);
});
test('activity is measured point evidence, not ideal water mole fraction or interpolation',()=>{
 const a=describe(stamp,invert(15)),b=describe(stamp,invert(30));
 assert.equal(a.waterActivityEvidence.waterActivity,.9843);
 assert.equal(a.waterActivityEvidence.reportedPlusMinus,.0008);
 assert.equal(b.waterActivityEvidence.waterActivity,.9585);
 assert.equal(b.waterActivityEvidence.reportedPlusMinus,.0005);
 assert.equal(a.waterActivityEvidence.modelId,activityEvidence.id);
 assert.notEqual(a.waterActivityEvidence.waterActivity,a.moleFractions.water);
 assert.equal(describe(stamp,invert(20)).waterActivityEvidence,null);
 assert.equal(describe(stamp,composition(850000000001,0,75000000000,75000000000)).waterActivityEvidence,null);
 assert.equal(b.soluteActivities,null);
 console.log('GAIA_MIXED_ACTIVITY '+JSON.stringify({at15:a.waterActivityEvidence,at30:b.waterActivityEvidence,
 nbsDensity15:a.densityKgPerM3,nbsDensity30:b.densityKgPerM3,reportedOtherDensity15:1038,reportedOtherDensity30:1107.8}));
});
test('composition metrics account for all four components once, not activities',()=>{
 const p=describe(stamp,composition(kg,342297000000,180156000000,360312000000));
 assert.equal(p.totalMassNg,1882765000000);near(p.moles.sucrose,1);near(p.moles.glucose,1);near(p.moles.fructose,2);
 near(p.molalities.sucrose,1);near(p.molalities.glucose,1);near(p.molalities.fructose,2);
 near(Object.values(p.moleFractions).reduce((a,b)=>a+b,0),1);
 assert.equal(p.densityKgPerM3,null);assert.equal(p.waterActivityEvidence,null);assert.equal(p.soluteActivities,null);
});
test('buffered hydrolysis measured points and fit sensitivity are distinct from candidate heat',()=>{
 const rows=[[298150,-15003,71,-14930,-73,160],[304150,-14523,79,-14588,65,244],
 [310150,-14227,84,-14246,19,328],[316150,-13948,85,-13904,-44,412]];
 for(const [t,h,u,fit,d,spread] of rows){
   const p=measured(t);assert.equal(p.measuredJPerMol,h);assert.equal(p.confidence95HalfWidthJPerMol,u);
   assert.equal(p.referenceFitAtTemperatureJPerMol,fit);assert.equal(p.measuredMinusFitJPerMol,d);
   assert.equal(p.marginalFitSensitivityHalfWidthJPerMol,spread);
   assert.equal(p.candidateFiniteHeatJPerMol,null);assert.equal(p.candidateCompatible,false);
   assert.equal(p.executable,false);
 }
 for(const t of [298000,300150,316151,NaN,Infinity,298150.5])assert.throws(()=>measured(t));
 assert.equal(heatEvidence.fittedReactionDeltaCpJPerMolK,57);
 console.log('GAIA_BUFFERED_HYDROLYSIS '+JSON.stringify(rows.map(r=>measured(r[0]))));
});
test('full candidate hydrolysis projection exact mass, reference and known binary terms, unknown mixed heat',()=>{
 const p=project(request());
 assert.equal(p.beforeMassNg,1342297000000);assert.equal(p.afterMassNg,p.beforeMassNg);
 assert.equal(p.product.composition.solventWaterNg,981985000000);
 assert.equal(p.product.composition.sucroseAqueousNg,0);
 assert.equal(p.product.composition.glucoseAqueousNg,180156000000);
 assert.equal(p.product.composition.fructoseAqueousNg,180156000000);
 assert.equal(p.referenceChangeMicroJ,(-1262190-1259410+2220840+285830)*1e6);
 near(p.initialBinaryExcessJ,533.7);near(p.knownSubtotalExcludingUnknownProductExcessJ,-15463.7);
 assert.equal(p.sensibleChangeJ,0);assert.equal(p.productMixedExcessJ,null);assert.equal(p.finiteHydrolysisHeatJ,null);
 assert.ok(p.product.densityKgPerM3>1100);assert.equal(p.executable,false);
 near(p.crossInteractionSensitivity.multiplierMol2PerKgWater,1/.981985);
 near(p.crossInteractionSensitivity.coefficientMagnitudeJkgPerMol2ForEqualShift,160*.981985);
 assert.equal(p.crossInteractionSensitivity.coefficient,null);
 console.log('GAIA_MIXED_HYDROLYSIS_BLOCKER '+JSON.stringify(p));
});
test('partial inversion leaves exact sucrose and disables binary and invert property substitutions',()=>{
 const p=project(request(500000));
 assert.equal(p.product.composition.sucroseAqueousNg,171148500000);
 assert.equal(p.product.composition.solventWaterNg,990992500000);
 assert.equal(p.product.composition.glucoseAqueousNg,90078000000);
 assert.equal(p.product.composition.fructoseAqueousNg,90078000000);
 assert.equal(p.afterMassNg,p.beforeMassNg);
 assert.equal(p.referenceChangeMicroJ,-7465000000);
 near(p.initialBinaryExcessJ,533.7);assert.equal(p.product.densityKgPerM3,null);
 assert.equal(p.product.waterActivityEvidence,null);assert.equal(p.finiteHydrolysisHeatJ,null);
 near(p.crossInteractionSensitivity.multiplierMol2PerKgWater,.25/.9909925);
});
test('dilute and exact upper binary boundary retain unsupported finite hydrolysis',()=>{
 const p=project(request(1000,342297000));
 assert.equal(p.product.densityKgPerM3,null);assert.equal(p.finiteHydrolysisHeatJ,null);
 near(p.initialBinaryExcessJ,.0005631705,1e-15);
 const q=project(request(2000000,684594000000));
 near(q.initialBinaryExcessJ,2016.8);assert.equal(q.product.densityKgPerM3,null);
 assert.equal(q.afterMassNg,q.beforeMassNg);assert.equal(q.finiteHydrolysisHeatJ,null);
 assert.throws(()=>project(request(2000000,684594000001)));
});
test('independent exact stoichiometry over deterministic extents and retained water',()=>{
 for(const e of [1,7,1000,100001,500000,999999,1000000]){
  const p=project(request(e)),n=BigInt(e),c=p.product.composition;
  assert.equal(BigInt(c.sucroseAqueousNg)+342297n*n,342297000000n);
  assert.equal(BigInt(c.solventWaterNg)+18015n*n,1000000000000n);
  assert.equal(BigInt(c.glucoseAqueousNg),180156n*n);assert.equal(BigInt(c.fructoseAqueousNg),180156n*n);
  assert.equal(BigInt(c.solventWaterNg)+BigInt(c.sucroseAqueousNg)+BigInt(c.glucoseAqueousNg)+BigInt(c.fructoseAqueousNg),1342297000000n);
  assert.equal(p.referenceChangeMicroJ,-14930*e);
  assert.equal(p.finiteHydrolysisHeatJ,null);
 }
});
test('reference, domain and representability rejection, no authored corrections or activity/phase flags',()=>{
 for(const id of [L,D]){assert.throws(()=>describe(referenceStamp(id),invert(15)));
 assert.throws(()=>project({...request(),reference:referenceStamp(id)}));}
 assert.throws(()=>assertReferenceCombination('finite-hydrolysis',[stamp]));
 for(const bad of [0,-1,.5,Infinity,NaN,1000001,Number.MAX_SAFE_INTEGER])assert.throws(()=>project(request(bad)));
 for(const c of [composition(0,1,0,0),composition(1,0,0,0),composition(2**50,1,0,0),
 composition(1,-1,0,0),composition(1,0.5,0,0),composition(Infinity,1,0,0),
 {...invert(15),temperatureMilliC:25001},{...invert(15),pressurePa:101325},
 {...invert(15),mixedExcessEnthalpyJ:0}])assert.throws(()=>describe(stamp,c));
 assert.throws(()=>project({...request(),correctionEnergyJ:0}));
 assert.throws(()=>project({...request(),initial:composition(kg,342297000000,1,0)}));
 assert.throws(()=>project(request(1,342297,18015)));
});
test('deterministic detached outputs and finite numerical limits',()=>{
 const r=request(7),p=project(r),q=project(JSON.parse(JSON.stringify(r)));
 assert.deepEqual(p,q);assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.product)&&Object.isFrozen(p.product.composition));
 r.initial.solventWaterNg=0;assert.equal(p.initialComposition.solventWaterNg,kg);
 const tiny=describe(stamp,composition(2**50-2,0,1,1));
 assert.ok(tiny.soluteMassFraction>0);assert.equal(tiny.densityKgPerM3,null);
 assert.equal(tiny.mixedExcessEnthalpyJ,null);
 assert.ok(Object.isFrozen(densityEvidence.coefficients)&&Object.isFrozen(heatEvidence.points[0]));
});
