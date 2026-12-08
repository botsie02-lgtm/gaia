import test from 'node:test';
import assert from 'node:assert/strict';
import { validateUnifiedScope, describeUnifiedScope, proposeUnifiedFormation, verifyUnifiedWitness } from '../.sim-test/chemistry/unified-digestive-composite.js';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { describeComposition } from '../.sim-test/chemistry/compositional-reactions.js';
const Q=976562500,W='water-liquid',S='sucrose-aqueous',G='glucose-aqueous',F='fructose-aqueous';
const ref={schemaVersion:1,referenceId:'calorimetric-reference-candidate-v1'};
const owner={food:'digestive-food:7',solvent:'metabolism-digestive-solvent:7',donor:'prospective-heat:fixture',
 body:'body-water:7',absorbed:'metabolism-absorbed-nutrients:7',product:'metabolism-digestive-lumen:7'};
const pure=(sampleId,ownerId,materialId,phase,massKg,temperatureC=25)=>({sampleId,ownerId,materialId,phase,massKg,temperatureC});
const water=(id,o,m,t=25)=>pure(id,o,'water','liquid',m,t);
const fixture=()=>({schemaVersion:2,kind:'prospective-unified-digestive-scope',lifecycleId:'fixture:7',
 revision:9,nextSampleId:20,policy:{individualId:7,donorOwnerId:owner.donor,compositeCapacityNg:400e9,
 combinedDigestiveCapacityNg:500e9,crystallineFoodCapacityNg:250e9,pureDigestiveCapacityNg:300e9,
 pureAbsorbedCapacityNg:100e9,totalWaterCapacityNg:600e9,minimumFreeSolventNg:0,minimumBodyWaterNg:125e9},
 samples:[pure(1,owner.food,'sucrose','solid',.0625),water(2,owner.solvent,.125),water(3,owner.donor,.125,30),
 water(4,owner.solvent,.125),water(5,owner.body,.25),water(6,owner.absorbed,.0625),water(7,owner.donor,.125,30)]});
const req=(patch={})=>({kind:'propose-digestive-binary-formation',lifecycleId:'fixture:7',expectedRevision:9,
 expectedNextSampleId:20,individualId:7,reference:ref,propertyModel:'binary-sucrose-water-v1',
 crystalId:1,solventId:2,donorId:3,selectedCrystalNg:32*Q,...patch});
const copy=x=>JSON.parse(JSON.stringify(x));
const by=(s,id)=>s.samples.find(h=>h.sampleId===id);
// Independent literal molecular weights and formula; not implementation ledger.
function oracle(s){
 let w=0n,c=0n;
 for(const h of s.samples){
  if(h.kind){w+=BigInt(h.composition.componentsNg[W]);c+=BigInt(h.composition.componentsNg[S]);
   assert.equal(h.composition.componentsNg[G],0);assert.equal(h.composition.componentsNg[F],0);}
  else if(h.materialId==='water')w+=BigInt(Math.round(h.massKg*1e12));
  else c+=BigInt(Math.round(h.massKg*1e12));
 }
 return {massNg:String(w+c),denominator:String(18015n*342297n*1000000n),
  C:String(12n*c*18015n),H:String(2n*w*342297n+22n*c*18015n),O:String(w*342297n+11n*c*18015n)};
}
test('unified partial formation exact mass, elements, independent candidate heat and biology caps',()=>{
 const s=fixture(),original=copy(s),p=proposeUnifiedFormation(s,req()),h=by(p.after,20);
 assert.deepEqual(s,original);assert.deepEqual(oracle(p.before),oracle(p.after));assert.deepEqual(p.witness.ledger,oracle(p.before));
 assert.equal(h.ownerId,owner.product);assert.deepEqual(h.composition.componentsNg,{[W]:125e9,[S]:31.25e9,[G]:0,[F]:0});
 assert.deepEqual(h.lineage,{crystalId:1,solventId:2,donorId:3,formedAtRevision:10});
 assert.equal(describeComposition(h.composition).totalMassNg,156.25e9);
 assert.equal(by(p.after,1).massKg,.03125);assert.equal(by(p.after,2),undefined);
 assert.deepEqual(p.witness.createdIds,[20]);assert.deepEqual(p.witness.retiredIds,[2]);
 assert.equal(p.after.nextSampleId,21);assert.equal(p.after.revision,10);
 const n=31.25e9/342297e6,m=n/.125,required=n*(5850+563.2*m-29.50*m*m);
 const cooled=by(p.after,3),loss=.125*4182*(30-cooled.temperatureC);
 assert.ok(Math.abs(loss-required)<1e-9);assert.ok(Math.abs(required-p.witness.heat.requiredJ)<1e-9);
 assert.deepEqual({...cooled,temperatureC:30},by(p.before,3));
 for(const id of [4,5,6,7])assert.deepEqual(by(p.after,id),by(p.before,id));
 const a=describeUnifiedScope(p.before),b=describeUnifiedScope(p.after);
 assert.equal(a.retainedWaterNg,b.retainedWaterNg);assert.equal(a.combinedDigestiveNg,b.combinedDigestiveNg);
 assert.equal(a.retainedFoodMatterNg,b.retainedFoodMatterNg);assert.equal(b.embeddedWaterNg,125e9);
 assert.equal(b.freeWaterNg,125e9);assert.equal(b.retainedWaterNg,562.5e9);
 assert.equal(b.crystallineHeadroomNg-a.crystallineHeadroomNg,31.25e9);
 assert.equal(p.executable,false);assert.equal(p.witness.committedRevision,null);assert.equal(p.witness.authorizedHeatJ,null);
 assert.equal(p.witness.metabolicEnergyCreditedJ,0);
 console.log('GAIA_UNIFIED_COMPOSITE_ENDPOINT',JSON.stringify({witness:p.witness,required,loss,accounting:b}));
});
test('repeat with distinct fresh donor, exact exhaustion, JSON history reconstruction',()=>{
 const p=proposeUnifiedFormation(fixture(),req()),restored=validateUnifiedScope(copy(p.after));
 const q=req({expectedRevision:10,expectedNextSampleId:21,solventId:4,donorId:7});
 const second=proposeUnifiedFormation(restored,q);
 assert.deepEqual(second.witness.retiredIds,[1,4]);assert.deepEqual(second.witness.createdIds,[21]);
 assert.deepEqual(second.after.samples.map(h=>h.sampleId),[3,5,6,7,20,21]);
 assert.deepEqual(oracle(p.before),oracle(second.after));
 const replay=verifyUnifiedWitness(verifyUnifiedWitness(copy(p.before),copy(p.witness)),copy(second.witness));
 assert.deepEqual(replay,second.after);assert.throws(()=>verifyUnifiedWitness(replay,second.witness),/Stale/);
 assert.throws(()=>PhysicalInventory.restore(restored));assert.throws(()=>PhysicalInventory.restore(validateUnifiedScope(fixture())));
});
test('aliasing, stale revision, wrong cursor, wrong lifecycle and ownership reject with no mutation',()=>{
 const cases=[req({donorId:2}),req({expectedRevision:8}),req({expectedNextSampleId:19}),
 req({lifecycleId:'foreign'}),req({individualId:8}),req({solventId:5}),req({donorId:6}),
 req({selectedCrystalNg:Q+1}),req({selectedCrystalNg:65*Q}),req({propertyModel:'unknown'}),
 req({reference:{...ref,referenceId:'gaia-local-direct-dissolution-v1'}})];
 for(const q of cases){const s=fixture(),original=copy(s);assert.throws(()=>proposeUnifiedFormation(s,q));assert.deepEqual(s,original);}
});
test('snapshot validates single identity, lineage, physical composition and reference without duplicate fields',()=>{
 const p=proposeUnifiedFormation(fixture(),req());
 for(const mutate of [s=>s.samples.push(s.samples[0]),s=>s.nextSampleId=20,
  s=>by(s,20).massKg=.15625,s=>by(s,20).composition.componentsNg[G]=1,
  s=>by(s,20).composition.componentsNg[W]=0,s=>by(s,20).composition.componentsNg[S]=Q+1,
  s=>by(s,20).composition.componentsNg[S]=250e9,s=>by(s,20).composition.componentsNg[W]=.5,
  s=>by(s,20).composition.reference.referenceId='wrong',
  s=>by(s,20).composition.temperatureMilliC=26000,s=>by(s,20).lineage.crystalId=5,
  s=>s.samples.push(water(2,owner.solvent,.125)),s=>by(s,20).ownerId=owner.absorbed]){
  const s=copy(p.after);mutate(s);const original=copy(s);assert.throws(()=>validateUnifiedScope(s));assert.deepEqual(s,original);
 }
 const s=copy(p.after),restored=validateUnifiedScope(s);by(s,20).composition.componentsNg[W]=1;
 assert.equal(by(restored,20).composition.componentsNg[W],125e9);assert.ok(Object.isFrozen(by(restored,20).composition.componentsNg));
});
test('capacity and reserve checks include embedded water and occupied products',()=>{
 const cases=[s=>s.policy.totalWaterCapacityNg=500e9,s=>s.policy.compositeCapacityNg=150e9,
 s=>s.policy.combinedDigestiveCapacityNg=300e9,s=>s.policy.crystallineFoodCapacityNg=60e9,
 s=>s.policy.pureDigestiveCapacityNg=249e9,s=>s.policy.pureAbsorbedCapacityNg=60e9,
 s=>s.policy.minimumFreeSolventNg=126e9,s=>s.policy.minimumBodyWaterNg=251e9];
 for(const mutate of cases){const s=fixture();mutate(s);const original=copy(s);assert.throws(()=>proposeUnifiedFormation(s,req()));assert.deepEqual(s,original);}
 const s=fixture();s.policy.compositeCapacityNg=300e9;
 const p=proposeUnifiedFormation(s,req()),q=req({expectedRevision:10,expectedNextSampleId:21,solventId:4,donorId:7});
 assert.throws(()=>proposeUnifiedFormation(p.after,q),/capacity/);
});
test('allocator and revision exhaustion reject instead of wrapping',()=>{
 const s=fixture();s.nextSampleId=Number.MAX_SAFE_INTEGER;
 assert.throws(()=>proposeUnifiedFormation(s,req({expectedNextSampleId:s.nextSampleId})),/integer/);
 const r=fixture();r.revision=Number.MAX_SAFE_INTEGER;
 assert.throws(()=>proposeUnifiedFormation(r,req({expectedRevision:r.revision})),/integer/);
});
test('unsupported heat boundary and exact feed temperatures fail closed',()=>{
 const cases=[s=>by(s,3).temperatureC=25,s=>by(s,3).temperatureC=30.001,
 s=>by(s,3).temperatureC=29.1234567,s=>by(s,3).massKg=.001,
 s=>by(s,1).temperatureC=26,s=>by(s,2).temperatureC=37,s=>by(s,2).massKg=.01,
 s=>by(s,3).massKg=1.1];
 for(const mutate of cases){const s=fixture();mutate(s);const original=copy(s);assert.throws(()=>proposeUnifiedFormation(s,req()));assert.deepEqual(s,original);}
 const p=proposeUnifiedFormation(fixture(),req());
 assert.throws(()=>proposeUnifiedFormation(p.after,req({expectedRevision:10,expectedNextSampleId:21,solventId:4})),/Noncanonical thermal/);
});
test('tampered replay witness cannot publish fabricated products or heat',()=>{
 const p=proposeUnifiedFormation(fixture(),req());
 for(const mutate of [w=>w.heat.projectedLossJ+=1,w=>w.createdIds[0]=19,
  w=>w.after.find(h=>h.kind).composition.componentsNg[S]+=Q,w=>w.retiredIds=[],
  w=>w.ledger.C='0',w=>w.policy.minimumBodyWaterNg=0,w=>w.committedRevision=10]){
  const w=copy(p.witness);mutate(w);const s=copy(p.before),original=copy(s);
  assert.throws(()=>verifyUnifiedWitness(s,w),/witness mismatch/);assert.deepEqual(s,original);
 }
});
