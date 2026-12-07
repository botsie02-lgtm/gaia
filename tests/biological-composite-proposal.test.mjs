import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCompositeProposal, proposeDigestiveDissolution, scopedBalances } from '../.sim-test/chemistry/biological-composite-proposal.js';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';

const Q=976562500;
const pure=(sampleId,ownerId,materialId,phase,massKg,temperatureC=25)=>({sampleId,ownerId,materialId,phase,massKg,temperatureC});
const food='digestive-food:7',water='metabolism-digestive-solvent:7',heat='prospective-heat:fixture';
const fixture=()=>({schemaVersion:1,kind:'prospective-digestive-inventory-scope',lifecycleId:'fixture:1',
 revision:9,nextSampleId:10,policy:{individualId:7,heatOwnerId:heat,compositeCapacityNg:2e12,
 combinedCapacityNg:3e12,minimumFreeSolventNg:1},
 samples:[pure(1,food,'sucrose','solid',.25),pure(2,water,'water','liquid',.5),
 pure(3,heat,'water','liquid',1,30),pure(4,water,'water','liquid',.5)]});
const request=(patch={})=>({lifecycleId:'fixture:1',expectedRevision:9,crystalId:1,solventId:2,heatId:3,
 dissolvedNg:128*Q,...patch});
const copy=v=>JSON.parse(JSON.stringify(v));
// Independent product denominator: exact atom-moles scaled by 18015*342297*1e6.
// No production balance helper, species registry, or planner in this oracle.
function oracle(s){
 let w=0n,c=0n;
 for(const h of s.samples){
  if(h.kind){w+=BigInt(h.solventWaterNg);c+=BigInt(h.dissolvedSucroseNg);}
  else if(h.materialId==='water')w+=BigInt(Math.round(h.massKg*1e12));
  else c+=BigInt(Math.round(h.massKg*1e12));
 }
 return {mass:w+c,C:12n*c*18015n,H:2n*w*342297n+22n*c*18015n,O:w*342297n+11n*c*18015n};
}
test('prospective partial dissolution has exact C/H/O and finite endpoint closure',()=>{
 const input=fixture(),original=copy(input),p=proposeDigestiveDissolution(input,request());
 assert.deepEqual(input,original);assert.deepEqual(oracle(p.before),oracle(p.after));
 assert.equal(p.executable,false);assert.equal(p.committedRevision,null);
 assert.deepEqual(p.createdIds,[10]);assert.deepEqual(p.retiredIds,[2]);
 assert.equal(p.after.revision,10);assert.equal(p.after.nextSampleId,11);
 const product=p.after.samples.find(h=>h.sampleId===10);
 assert.equal(product.solventWaterNg,500e9);assert.equal(product.dissolvedSucroseNg,125e9);
 assert.deepEqual(product.lineage,{crystalId:1,solventId:2,heatId:3,formedAtRevision:10});
 assert.equal(p.after.samples.find(h=>h.sampleId===1).massKg,.125);
 assert.equal(p.after.samples.find(h=>h.sampleId===4).massKg,.5);
 const b=scopedBalances(p.after);
 assert.deepEqual(b,{crystalNg:125000000000n,freeWaterNg:500000000000n,boundWaterNg:500000000000n,
 dissolvedNg:125000000000n,heatWaterNg:1000000000000n,compositeNg:625000000000n,combinedNg:1250000000000n});
 const n=product.dissolvedSucroseNg/342297000000,m=n/(product.solventWaterNg/1e12);
 const required=n*(5850+563.2*m-29.50*m*m);
 const cooled=p.after.samples.find(h=>h.sampleId===3);
 const lost=4182*(30-cooled.temperatureC); // catalog water Cp independently pinned
 assert.ok(Math.abs(lost-required)<1e-8);assert.ok(Math.abs(p.heat.requiredJ-required)<1e-8);
 assert.deepEqual({...cooled,temperatureC:30},p.before.samples.find(h=>h.sampleId===3));
 console.log('GAIA_PROSPECTIVE_DIGESTIVE_ENDPOINT',JSON.stringify({before:p.before,after:p.after,required,lost}));
});
test('repeated formation after serialized restore preserves retired IDs and lineage',()=>{
 const initial=fixture();initial.policy.minimumFreeSolventNg=0;
 const first=proposeDigestiveDissolution(initial,request());
 const secondInput=restoreCompositeProposal(copy(first.after));
 const next=request({expectedRevision:10,solventId:4});
 const p=proposeDigestiveDissolution(secondInput,next);
 assert.deepEqual(oracle(p.before),oracle(p.after));
 assert.deepEqual(p.retiredIds,[1,4]);assert.deepEqual(p.createdIds,[11]);
 assert.deepEqual(p.after.samples.map(h=>h.sampleId),[3,10,11]);
 assert.deepEqual(p,proposeDigestiveDissolution(copy(secondInput),next));
 assert.throws(()=>proposeDigestiveDissolution(p.after,next));
 assert.throws(()=>PhysicalInventory.restore(p.after));
});
test('rejects stale, foreign, aliased, wrong owner, off-grid and insufficient crystal selections',()=>{
 for(const q of [request({expectedRevision:8}),request({lifecycleId:'other'}),request({heatId:2}),
 request({crystalId:4}),request({dissolvedNg:Q+1}),request({dissolvedNg:257*Q})]){
  const input=fixture(),before=copy(input);assert.throws(()=>proposeDigestiveDissolution(input,q));assert.deepEqual(input,before);
 }
});
test('rejects finite heat, free solvent and occupied destination capacity failures without staging mutation',()=>{
 const cases=[s=>s.samples[2].temperatureC=25,s=>s.policy.minimumFreeSolventNg=600e9,
 s=>s.policy.compositeCapacityNg=624e9,s=>s.policy.combinedCapacityNg=1e12];
 for(const modify of cases){const s=fixture();modify(s);const before=copy(s);assert.throws(()=>proposeDigestiveDissolution(s,request()));assert.deepEqual(s,before);}
 const first=proposeDigestiveDissolution(fixture(),request());
 const s=copy(first.after);s.policy.minimumFreeSolventNg=0;s.policy.compositeCapacityNg=1e12;
 const before=copy(s);assert.throws(()=>proposeDigestiveDissolution(s,request({expectedRevision:10,solventId:4})));
 assert.deepEqual(s,before);
});
test('restore rejects duplicate IDs, cursor regression, duplicated component aliases and incompatible reference',()=>{
 const first=proposeDigestiveDissolution(fixture(),request());
 const cases=[s=>s.samples.push(s.samples[0]),s=>s.nextSampleId=10,
 s=>s.samples.find(h=>h.kind).massKg=.625,
 s=>s.samples.find(h=>h.kind).referenceId='gaia-local-direct-dissolution-v1',
 s=>s.samples.push(pure(2,water,'water','liquid',.5)),
 s=>s.samples.find(h=>h.kind).lineage.formedAtRevision=11,
 s=>s.samples.find(h=>h.kind).lineage.crystalId=4];
 for(const modify of cases){const s=copy(first.after);modify(s);assert.throws(()=>restoreCompositeProposal(s));}
 const s=copy(first.after),r=restoreCompositeProposal(s);s.samples[0].massKg=999;
 assert.equal(r.samples[0].massKg,.125);assert.ok(Object.isFrozen(r.samples));assert.ok(Object.isFrozen(r.samples.find(h=>h.kind).lineage));
});
test('rejects unsupported concentration rather than clipping; legacy pure inventory untouched',()=>{
 const s=fixture();s.samples[1].massKg=.125;const before=copy(s);
 assert.throws(()=>proposeDigestiveDissolution(s,request()));assert.deepEqual(s,before);
 const inv=PhysicalInventory.initialize([{ownerId:food,materialId:'sucrose',phase:'solid',massKg:.25,temperatureC:25}]);
 const saved=inv.snapshot();assert.throws(()=>restoreCompositeProposal(saved));
 assert.throws(()=>PhysicalInventory.restore(restoreCompositeProposal(fixture())));assert.deepEqual(inv.snapshot(),saved);
});
