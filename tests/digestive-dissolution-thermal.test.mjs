import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceStamp,CANDIDATE_REFERENCE_ID,LEGACY_REFERENCE_ID,LOCAL_REFERENCE_ID}
 from '../.sim-test/physics/reference-contract.js';
import {inspectBinaryDilution,planDigestiveThermalEndpoint,DILUTION_EVIDENCE}
 from '../.sim-test/physics/digestive-dissolution-thermal.js';
const near=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t,a+' != '+b);
const input=()=>({reference:referenceStamp(CANDIDATE_REFERENCE_ID),
 crystal:{sampleId:1,materialId:'sucrose',phase:'solid',massNg:125e9,temperatureMilliC:25000},
 solvent:{sampleId:2,materialId:'water',phase:'liquid',massNg:125e9,temperatureMilliC:25000},
 donor:{sampleId:3,materialId:'water',phase:'liquid',massNg:125e9,temperatureMilliC:30000},
 selectedCrystalNg:31.25e9,finalTemperatureMilliC:25000,pressurePa:100000});
const dilute=(temperatureMilliK=298150,initialMolalityMicro=1e6,finalMolalityMicro=1e5)=>
 ({temperatureMilliK,initialMolalityMicro,finalMolalityMicro});
test('IUPAC dilution temperature evidence reproduces independent literal calculations',()=>{
 const rows=[[293150,-464.9268908859749],[298150,-485.69867340097494],[303150,-506.6916714159749]];
 const output=rows.map(([t,h])=>{
  const p=inspectBinaryDilution(dilute(t));near(p.dilutionJPerMol,h);
  assert.equal(p.crystalDissolutionJPerMol,null);
  assert.equal(p.candidateReferenceReplacement,false);assert.equal(p.executable,false);
  return p;
 });
 assert.equal(DILUTION_EVIDENCE.approximateReportedRelativeAccuracy,.01);
 console.log('GAIA_DIGESTIVE_BINARY_DILUTION '+JSON.stringify(output));
});
test('dilution only inside documented ranges and direction',()=>{
 for(const r of [dilute(292999),dilute(313001),dilute(298150,99999),
 dilute(298150,2000001),dilute(298150,1e6,9999),dilute(298150,1e6,200001),
 dilute(298150,1e5,2e5),dilute(298150,1e5,1e5),dilute(298150.5),
 dilute(NaN),{...dilute(),hydrolysis:true}])assert.throws(()=>inspectBinaryDilution(r));
 for(const r of [dilute(293000,1e5,1e4),dilute(313000,2e6,2e5)])
  assert.ok(inspectBinaryDilution(r).dilutionJPerMol<0);
});
test('conditional digestive endpoint reconstructs finite heat and exact mass independently',()=>{
 const r=input(),before=structuredClone(r),p=planDigestiveThermalEndpoint(r);
 const n=.03125/.342297,m=n/.125,q=n*(5850+563.2*m-29.5*m*m);
 near(p.budget.requiredHeatIntoSystemJ,q);near(q,570.1922085278011);
 near(p.projectedDonorAfterC,30-q/(.125*4182),1e-12);
 near((30-p.projectedDonorAfterC)*.125*4182,q);
 assert.equal(p.remainingCrystalNg,93.75e9);
 assert.equal(p.properties.totalMassNg,156.25e9);
 assert.equal(p.beforeMassNg,375e9);
 assert.equal(p.afterMassNg,p.remainingCrystalNg+p.properties.totalMassNg+p.donorMassNg);
 for(const k of ['nonReferenceDissolutionHeatJ','finiteHydrolysisHeatJ','authorizedHeatJ','thermalConductanceWPerK'])
  assert.equal(p[k],null);
 assert.equal(p.usableMetabolicEnergyJ,0);assert.equal(p.executable,false);
 assert.equal(p.physicalContactVerified,false);assert.deepEqual(r,before);
 assert.deepEqual(p,planDigestiveThermalEndpoint(structuredClone(r)));
 assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.budget)&&Object.isFrozen(p.properties));
 console.log('GAIA_DIGESTIVE_THERMAL_ENDPOINT '+JSON.stringify(p));
});
test('finite donor must have adequate positive heat and cannot alias feed',()=>{
 for(const donor of [{massNg:27e9},{temperatureMilliC:25000},{temperatureMilliC:24999},
 {temperatureMilliC:30001},{sampleId:1},{sampleId:2},{phase:'solid'},
 {materialId:'sucrose'},{massNg:0},{sampleId:0}]){
  const r=input();Object.assign(r.donor,donor);
  assert.throws(()=>planDigestiveThermalEndpoint(r));
 }
 const r=input();r.donor.massNg=28e9;
 assert.ok(planDigestiveThermalEndpoint(r).projectedDonorAfterC>25);
});
test('candidate molality boundary exact and nonreference or foreign inputs rejected',()=>{
 const r=input();r.crystal.massNg=684594000000;r.selectedCrystalNg=r.crystal.massNg;
 r.solvent.massNg=1e12;r.donor.massNg=1e12;
 const p=planDigestiveThermalEndpoint(r);near(p.budget.requiredHeatIntoSystemJ,13716.8);
 r.selectedCrystalNg++;r.crystal.massNg++;assert.throws(()=>planDigestiveThermalEndpoint(r));
 for(const changes of [{finalTemperatureMilliC:25001},{pressurePa:101325},
 {reference:referenceStamp(LEGACY_REFERENCE_ID)},{reference:referenceStamp(LOCAL_REFERENCE_ID)},
 {selectedCrystalNg:125e9+1},{selectedCrystalNg:1.5},{selectedCrystalNg:0},
 {authorizedHeatJ:1000},{hydrolysis:true}]){
  assert.throws(()=>planDigestiveThermalEndpoint({...input(),...changes}));
 }
 for(const [key,value] of [['crystal',{temperatureMilliC:24000}],['solvent',{temperatureMilliC:25001}],
 ['crystal',{materialId:'water'}],['solvent',{phase:'solid'}],
 ['donor',{massNg:2**50}],['crystal',{massNg:Infinity}]]){
  const x=input();Object.assign(x[key],value);assert.throws(()=>planDigestiveThermalEndpoint(x));
 }
});
test('unresolved temperature decrement rejects instead of adding correction energy',()=>{
 const r=input();r.selectedCrystalNg=1;r.donor.massNg=1e15;
 assert.throws(()=>planDigestiveThermalEndpoint(r),/Unresolved/);
});
