import assert from 'node:assert/strict';
import test from 'node:test';
import { SOLUTION_REFERENCE, saturationSucroseNg, describeSucroseSolution, planSucroseDissolution } from '../.sim-test/physics/solution.js';
import { getSpecies } from '../.sim-test/chemistry/index.js';
const kg=1e12;
const req=(s,w,t=25000,mode='mass-only',requested=s)=>({
 mode,pressurePa:100000,crystal:{materialId:'sucrose',phase:'solid',massNg:s,temperatureMilliC:t},
 solvent:{materialId:'water',phase:'liquid',massNg:w,temperatureMilliC:t},
 requestedDissolvedNg:requested,finalTemperatureMilliC:t});
const plan=planSucroseDissolution;
const close=(a,b,tol=1e-12)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b)),a+' != '+b);
function audit(r,p){
 const s=p.solution?.dissolvedSucroseNg??0,w=p.solution?.solventWaterNg??0;
 assert.equal(BigInt(s)+BigInt(p.remainingCrystalNg),BigInt(r.crystal.massNg));
 assert.equal(BigInt(w)+BigInt(p.freeWaterNg),BigInt(r.solvent.massNg));
 assert.equal(BigInt(p.solution?.totalMassNg??0)+BigInt(p.remainingCrystalNg)+BigInt(p.freeWaterNg),
 BigInt(r.crystal.massNg)+BigInt(r.solvent.massNg));
 assert.equal(p.beforeMassNg,p.afterMassNg);
 if(p.solution){
   const f=s/(s+w), t=r.finalTemperatureMilliC/1000;
   close(p.solution.soluteMassFraction,f);
   close(p.solution.molalityMolPerKgWater,(s/kg/.342297)/(w/kg));
   close(p.solution.volumeM3,(s+w)/kg/((1000+100*f*(200+100*f)/54)*(1-.036*(t-20)/(160-t))));
   close(p.solution.heatCapacityJPerK,(s+w)/kg*(4182-2321.5*f));
 }
 if(p.energy){
   const direct=s/kg/.342297*6140;
   const before=s/kg*1240*(r.crystal.temperatureMilliC/1000-25)+w/kg*4182*(r.solvent.temperatureMilliC/1000-25);
   const after=(s+w)/kg*(4182-2321.5*(s+w?s/(s+w):0))*(r.finalTemperatureMilliC/1000-25);
   close(p.energy.referenceDissolutionJ,direct);
   close(p.energy.netHeatIntoSystemJ,direct+after-before);
 }
}
test('tabulated saturation and rational interpolation, never round above capacity',()=>{
 assert.equal(saturationSucroseNg(kg,20000),2038000000000);
 assert.equal(saturationSucroseNg(kg,25000),2113000000000);
 assert.equal(saturationSucroseNg(kg,30000),2194000000000);
 assert.equal(saturationSucroseNg(kg,22500),2075500000000);
 assert.equal(saturationSucroseNg(1,25000),2);
});
test('finite solvent saturation, retained solid and solution mass exactly once',()=>{
 for(const t of [20000,25000,30000]){
   const r=req(3*kg,kg,t),p=plan(r);audit(r,p);
   assert.equal(p.dissolvedNg,saturationSucroseNg(kg,t));
   assert.equal(p.solution.atModeledSaturation,true);
   assert.equal(p.limitedBySolvent,true);assert.equal(p.energy,null);
   assert.equal(p.energyStatus,'unsupported-concentration');
   console.log('GAIA_SOLUTION_SATURATION '+JSON.stringify({t,dissolvedNg:p.dissolvedNg,remainingCrystalNg:p.remainingCrystalNg,solutionMassNg:p.solution.totalMassNg,massFraction:p.solution.soluteMassFraction}));
 }
});
test('unsaturated finite requested aliquot and crystal shortage',()=>{
 const r=req(kg,2*kg,25000,'mass-only',kg/2),p=plan(r);audit(r,p);
 assert.equal(p.solution.totalMassNg,2.5*kg);assert.equal(p.solution.soluteMassFraction,.2);
 assert.equal(p.remainingCrystalNg,kg/2);assert.equal(p.solution.atModeledSaturation,false);
 const q=plan(req(kg,2*kg,25000,'mass-only',2*kg));assert.equal(q.limitedByCrystal,true);
 assert.equal(q.dissolvedNg,kg);
});
test('no solvent or no requested material produces no solution or temperature change',()=>{
 for(const r of [req(kg,0),req(0,kg),req(kg,kg,25000,'energy-budget',0)]){
   const p=plan({...r,finalTemperatureMilliC:30000});audit(r,p);
   assert.equal(p.solution,null);assert.equal(p.remainingCrystalNg,r.crystal.massNg);
   assert.equal(p.freeWaterNg,r.solvent.massNg);
   assert.equal(p.freeWaterTemperatureMilliC,25000);
   if(p.energy)assert.equal(p.energy.netHeatIntoSystemJ,0);
 }
});
test('dilute direct calorimetry independent of incompatible registry formation difference',()=>{
 const r=req(kg/1000,kg,25000,'energy-budget'),p=plan(r);audit(r,p);
 assert.equal(p.solution.diluteEnergySupported,true);
 close(p.energy.referenceDissolutionJ,6140*.001/.342297);
 assert.equal(p.energy.sensibleChangeJ,0);assert.equal(p.energy.couplingSupported,false);
 const registry=getSpecies('sucrose-aqueous').formationEnthalpyJPerMol-getSpecies('sucrose-solid').formationEnthalpyJPerMol;
 assert.equal(registry,2060);assert.notEqual(registry,SOLUTION_REFERENCE.diluteDissolutionJPerMol);
 console.log('GAIA_SOLUTION_DILUTE '+JSON.stringify({massNg:p.solution.totalMassNg,soluteMol:p.solution.soluteMol,heatRequiredJ:p.energy.netHeatIntoSystemJ,registryDifferenceJPerMol:registry}));
});
test('sensible reference terms reconstruct non-isothermal local budget with untouched crystal',()=>{
 const r=req(2*kg/1000,kg,25000,'energy-budget',kg/1000);
 r.crystal.temperatureMilliC=20000;r.solvent.temperatureMilliC=24000;r.finalTemperatureMilliC=26000;
 const p=plan(r);audit(r,p);assert.equal(p.remainingCrystalNg,kg/1000);
 assert.equal(p.remainingCrystalTemperatureMilliC,20000);
 assert.ok(p.energy.netHeatIntoSystemJ>8000);
 console.log('GAIA_SOLUTION_SENSIBLE '+JSON.stringify(p.energy));
});
test('reject unsupported enthalpy concentrations and supersaturation',()=>{
 assert.throws(()=>plan(req(kg/1000+1,kg,25000,'energy-budget')));
 assert.throws(()=>plan(req(3*kg,kg,25000,'energy-budget')));
 assert.throws(()=>describeSucroseSolution({solventWaterNg:kg,dissolvedSucroseNg:2113000000001,temperatureMilliC:25000,pressurePa:100000}));
});
test('reject invalid feed phases, wrong species, invalid pressure and unsupported temperatures',()=>{
 const r=req(kg,kg);
 for(const p of [{...r,pressurePa:101325},{...r,finalTemperatureMilliC:19999},{...r,finalTemperatureMilliC:30001},
 {...r,finalTemperatureMilliC:25000.1},{...r,crystal:{...r.crystal,phase:'liquid'}},
 {...r,solvent:{...r.solvent,phase:'gas'}},{...r,solvent:{...r.solvent,materialId:'sucrose'}},
 {...r,solvent:{...r.solvent,temperatureMilliC:NaN}},{...r,mode:'other'},{...r,grossEnergyJ:100}])
 assert.throws(()=>plan(p));
});
test('exact integer limits, no rounding and deterministic detached output',()=>{
 for(const n of [-1,.1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>plan(req(n,kg)));
 assert.throws(()=>plan(req(Number.MAX_SAFE_INTEGER,1)));
 assert.throws(()=>saturationSucroseNg(Number.MAX_SAFE_INTEGER,25000));
 const r=req(3,1),p=plan(r);audit(r,p);assert.equal(p.dissolvedNg,2);
 const q=req(kg,kg);const a=plan(q);assert.deepEqual(a,plan(JSON.parse(JSON.stringify(q))));
 q.crystal.massNg=0;assert.equal(a.dissolvedNg,kg);assert.ok(Object.isFrozen(a)&&Object.isFrozen(a.solution));
});
test('deterministic exhaustive small integer mass oracle across temperatures and requests',()=>{
 for(const t of [20000,22500,25000,27500,30000]){
   const ratio={20000:2038,22500:2075.5,25000:2113,27500:2153.5,30000:2194}[t];
   for(let w=0;w<20;w++)for(let s=0;s<20;s++)for(const ask of [0,7,23]){
     const r=req(s,w,t,'mass-only',ask),p=plan(r);audit(r,p);
     assert.equal(p.dissolvedNg,Math.min(s,ask,Math.floor(w*ratio/1000)));
   }
 }
});
