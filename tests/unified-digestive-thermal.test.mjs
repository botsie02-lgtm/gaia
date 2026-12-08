import test from 'node:test';
import assert from 'node:assert/strict';
import {captureUnifiedThermalEvidence as capture,validateUnifiedDigestiveThermal as validate,
 UNIFIED_DIGESTIVE_THERMAL_MODEL as model} from '../.sim-test/physics/unified-digestive-thermal.js';
import {planDigestiveThermalEndpoint} from '../.sim-test/physics/digestive-dissolution-thermal.js';
import {referenceStamp,CANDIDATE_REFERENCE_ID} from '../.sim-test/physics/reference-contract.js';
import {restoreCompositeProposal} from '../.sim-test/chemistry/biological-composite-proposal.js';

const Q=976562500,food='digestive-food:7',water='metabolism-digestive-solvent:7',
 heat='prospective-heat:fixture',product='metabolism-digestive-solution:7';
const pure=(sampleId,ownerId,materialId,phase,massKg,temperatureC=25)=>
 ({sampleId,ownerId,materialId,phase,massKg,temperatureC});
const fixture=()=>({schemaVersion:1,kind:'prospective-digestive-inventory-scope',lifecycleId:'thermal-fixture',
 revision:9,nextSampleId:10,policy:{individualId:7,heatOwnerId:heat,compositeCapacityNg:2e12,
 combinedCapacityNg:3e12,minimumFreeSolventNg:0},
 samples:[pure(1,food,'sucrose','solid',.25),pure(2,water,'water','liquid',.5),
 pure(3,heat,'water','liquid',1,30),pure(4,water,'water','liquid',.5)]});
const req=(patch={})=>({lifecycleId:'thermal-fixture',expectedRevision:9,
 crystalId:1,solventId:2,heatId:3,dissolvedNg:128*Q,...patch});
const contact=(patch={})=>({kind:'hypothetical-direct-contact',donorSampleId:3,
 solventSampleId:2,donorOwnerId:heat,productOwnerId:product,...patch});
const copy=structuredClone;
const near=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t,a+' != '+b);
const check=(s=fixture(),q=req(),c=contact())=>validate(s,q,capture(s,q,c));
const independent=(sugar,waterKg)=>{const n=sugar/.342297,m=n/waterKg;
 return {reference:n*5850,excess:n*(563.2*m-29.5*m*m),required:n*(5850+563.2*m-29.5*m*m)};};
test('unified endpoint agrees with both merged planners and independent literal accounting',()=>{
 const s=fixture(),q=req(),saved=copy(s),e=capture(s,q,contact()),p=validate(s,q,e),t=p.thermal;
 const o=independent(.125,.5);
 near(t.referenceDissolutionJ,o.reference);near(t.finiteExcessJ,o.excess);near(t.requiredJ,o.required);
 near(t.requiredJ,2280.7688341112043);
 const legacy=planDigestiveThermalEndpoint({reference:referenceStamp(CANDIDATE_REFERENCE_ID),
 crystal:{sampleId:1,materialId:'sucrose',phase:'solid',massNg:250e9,temperatureMilliC:25000},
 solvent:{sampleId:2,materialId:'water',phase:'liquid',massNg:500e9,temperatureMilliC:25000},
 donor:{sampleId:3,materialId:'water',phase:'liquid',massNg:1e12,temperatureMilliC:30000},
 selectedCrystalNg:q.dissolvedNg,finalTemperatureMilliC:25000,pressurePa:100000});
 assert.equal(legacy.projectedDonorAfterC,t.donorAfterC);
 const actual=p.proposal.after.samples.find(h=>h.sampleId===3);
 near(4182*(30-actual.temperatureC),o.required);assert.equal(actual.temperatureC,t.donorAfterC);
 assert.deepEqual({...actual,temperatureC:30},s.samples[2]);
 assert.equal(t.selectedSystemMassNg,1750e9);
 assert.equal(p.proposal.after.samples.find(h=>h.sampleId===10).solventWaterNg,500e9);
 assert.equal(p.proposal.after.samples.find(h=>h.sampleId===10).dissolvedSucroseNg,125e9);
 assert.equal(p.proposal.after.samples.find(h=>h.sampleId===1).massKg,.125);
 assert.deepEqual(s,saved);assert.deepEqual(p,validate(copy(s),copy(q),copy(e)));
 assert.ok(Object.isFrozen(p)&&Object.isFrozen(t)&&Object.isFrozen(e.contact));
 assert.equal(model.productionCompatible,false);assert.equal(p.executable,false);
 assert.equal(p.physicalContactVerified,false);assert.equal(p.proposal.committedRevision,null);
 for(const k of ['authorizedHeatJ','thermalConductanceWPerK','nonReferenceDissolutionHeatJ','finiteHydrolysisHeatJ'])
  assert.equal(p[k],null);
 assert.equal(p.usableMetabolicEnergyJ,0);
 console.log('GAIA_UNIFIED_THERMAL_ENDPOINT '+JSON.stringify(t));
});
test('repeat after serialized restore uses original binary64 Celsius and depletes the same donor',()=>{
 const first=check(),s=restoreCompositeProposal(JSON.parse(JSON.stringify(first.proposal.after)));
 const t0=first.thermal.donorAfterC;
 assert.notEqual(t0,Math.round(t0*1000)/1000);
 const q=req({expectedRevision:10,solventId:4}),c=contact({solventSampleId:4});
 const second=check(s,q,c),t=second.thermal;
 assert.equal(t.donorBeforeC,t0);near(t.donorAfterC,28.90924493825385,1e-12);
 near(t.availableBeforeJ,first.thermal.availableAfterJ);
 near(4182*(30-t.donorAfterC),first.thermal.requiredJ+t.requiredJ);
 near(t.availableAfterJ,16348.462331777597);
 assert.deepEqual(second.proposal.after.samples.map(h=>h.sampleId),[3,10,11]);
 const roundingEnergyJ=4182*(Math.round(t0*1000)/1000-t0);
 near(roundingEnergyJ,1.5788341111946096);
 console.log('GAIA_UNIFIED_THERMAL_REPEAT '+JSON.stringify({first:first.thermal,second:t,roundingEnergyJ}));
});
test('stale evidence detects even same-revision changes to selected and unrelated holdings and policy',()=>{
 const s=fixture(),q=req(),e=capture(s,q,contact());
 for(const mutate of [x=>x.samples[2].temperatureC=29.999,x=>x.samples[3].massKg=.25,
 x=>x.policy.minimumFreeSolventNg=1,x=>x.nextSampleId=11,x=>x.lifecycleId='foreign',
 x=>x.revision=10]){
  const x=copy(s);mutate(x);const old=copy(x);
  assert.throws(()=>validate(x,q,e),/Stale/);assert.deepEqual(x,old);
 }
 assert.throws(()=>validate(s,req({dissolvedNg:64*Q}),e),/Stale/);
 assert.throws(()=>validate(s,q,{...e,referenceId:'gaia-formation-reference-v1'}),/incompatible/);
 const first=validate(s,q,e);
 assert.throws(()=>validate(first.proposal.after,q,e),/Stale/);
 // Canonical structural evidence is independent of key order and sample order.
 const reordered=Object.fromEntries(Object.entries(s).reverse());reordered.samples=[...s.samples].reverse();
 assert.deepEqual(validate(reordered,q,e),first);
});
test('contact is a bound explicit fixture declaration, never actual authorization',()=>{
 for(const c of [contact({kind:'authorized-body-water'}),contact({donorSampleId:2}),
 contact({solventSampleId:4}),contact({donorOwnerId:'body-water:7'}),
 contact({productOwnerId:'metabolism-digestive-solution:8'}),{...contact(),conductance:1}]){
  assert.throws(()=>capture(fixture(),req(),c));
 }
 assert.throws(()=>capture(fixture(),req({heatId:2}),contact({donorSampleId:2})),/Aliased/);
 const s=fixture();s.samples[2].ownerId='body-water:7';
 assert.throws(()=>capture(s,req(),contact()));
 const valid=fixture(),e=capture(valid,req(),contact());
 assert.throws(()=>validate(valid,req(),{...e,contact:contact({solventSampleId:4})}),/contact/);
});
test('finite depletion, insufficient energy and unresolved small movement fail closed',()=>{
 const low=fixture();low.samples[2].temperatureC=25.5;
 const before=copy(low);assert.throws(()=>check(low),/Insufficient/);assert.deepEqual(low,before);
 const exact=fixture();exact.samples[2].temperatureC=25;
 assert.throws(()=>check(exact),/Insufficient/);
 const huge=fixture();huge.samples[2].massKg=1000;
 assert.throws(()=>check(huge,req({dissolvedNg:Q})),/Unresolved/);
 // A valid first stage can leave too little donor heat for a second.
 const depleted=fixture();depleted.samples[2].temperatureC=25.8;
 const first=check(depleted);
 assert.throws(()=>check(first.proposal.after,req({expectedRevision:10,solventId:4}),
 contact({solventSampleId:4})),/Insufficient/);
});
test('rejects unsupported phase, endpoint, mass encoding, concentration and overbound systems',()=>{
 for(const mutate of [s=>s.samples[0].temperatureC=25.001,s=>s.samples[1].phase='gas',
 s=>s.samples[2].temperatureC=30.0001,s=>s.samples[2].massKg=1+Number.EPSILON,
 s=>s.samples[1].massKg=.125,s=>s.samples[2].massKg=2**50/1e12]){
  const s=fixture();mutate(s);assert.throws(()=>check(s));
 }
 for(const q of [req({dissolvedNg:Q+1}),req({dissolvedNg:257*Q}),
 req({expectedRevision:8}),{...req(),finalTemperatureMilliC:27000}])
  assert.throws(()=>check(fixture(),q));
});
