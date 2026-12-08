import test from 'node:test';
import assert from 'node:assert/strict';
import { validateUnifiedScope, describeUnifiedScope, proposeUnifiedFormation, verifyUnifiedWitness } from '../.sim-test/chemistry/unified-digestive-composite.js';
import { planBinary64DigestiveSettlement } from '../.sim-test/physics/digestive-thermal-settlement.js';
import { planDigestiveThermalEndpoint } from '../.sim-test/physics/digestive-dissolution-thermal.js';
import { restoreCompositeProposal, proposeDigestiveDissolution } from '../.sim-test/chemistry/biological-composite-proposal.js';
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
 pureAbsorbedCapacityNg:100e9,bodyWaterCapacityNg:375e9,totalWaterCapacityNg:600e9,minimumFreeSolventNg:0,minimumBodyWaterNg:125e9},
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
 assert.equal(a.drinkHeadroomNg,37.5e9);assert.equal(b.drinkHeadroomNg,a.drinkHeadroomNg);
 assert.equal(b.feedHeadroomNg,187.5e9);assert.equal(b.provisionHeadroomNg,175e9);
 assert.equal(b.compositeHeadroomNg,243.75e9);
 assert.equal(p.executable,false);assert.equal(p.witness.committedRevision,null);assert.equal(p.witness.authorizedHeatJ,null);
 assert.equal(p.witness.metabolicEnergyCreditedJ,0);
 console.log('GAIA_UNIFIED_COMPOSITE_ENDPOINT',JSON.stringify({witness:p.witness,required,loss,accounting:b}));
});
test('repeat with same unrounded cooled donor, exact exhaustion, JSON history reconstruction',()=>{
 const p=proposeUnifiedFormation(fixture(),req()),restored=validateUnifiedScope(copy(p.after));
 const q=req({expectedRevision:10,expectedNextSampleId:21,solventId:4,donorId:3});
 const second=proposeUnifiedFormation(restored,q);
 assert.deepEqual(second.witness.retiredIds,[1,4]);assert.deepEqual(second.witness.createdIds,[21]);
 assert.deepEqual(second.after.samples.map(h=>h.sampleId),[3,5,6,7,20,21]);
 assert.deepEqual(oracle(p.before),oracle(second.after));
 const t1=by(p.after,3).temperatureC,t2=by(second.after,3).temperatureC;
 const n=.03125/.342297,m=n/.125,demand=n*(5850+563.2*m-29.50*m*m);
 assert.notEqual(t1,Math.round(t1*1000)/1000);assert.equal(by(restored,3).temperatureC,t1);
 assert.equal(second.witness.heat.donorBeforeC,t1);assert.equal(t2,t1-demand/(.125*4182));
 assert.ok(Math.abs(.125*4182*(30-t2)-2*demand)<=64*Number.EPSILON*2*demand);
 assert.deepEqual({...by(second.after,3),temperatureC:30},by(p.before,3));
 assert.deepEqual(by(second.after,7),by(p.before,7));
 assert.equal(describeUnifiedScope(second.after).retainedWaterNg,describeUnifiedScope(p.before).retainedWaterNg);
 assert.equal(describeUnifiedScope(second.after).combinedDigestiveNg,describeUnifiedScope(p.before).combinedDigestiveNg);
 assert.equal(by(second.after,21).lineage.donorId,3);
 console.log('GAIA_UNIFIED_BINARY64_REPEAT',JSON.stringify({t1,t2,demand,loss:.125*4182*(30-t2),first:p.witness,second:second.witness}));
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
  s=>s.samples.push(water(2,owner.solvent,.125)),s=>by(s,20).ownerId=owner.absorbed,s=>by(s,20).ownerId='metabolism-digestive-solution:7']){
  const s=copy(p.after);mutate(s);const original=copy(s);assert.throws(()=>validateUnifiedScope(s));assert.deepEqual(s,original);
 }
 const s=copy(p.after),restored=validateUnifiedScope(s);by(s,20).composition.componentsNg[W]=1;
 assert.equal(by(restored,20).composition.componentsNg[W],125e9);assert.ok(Object.isFrozen(by(restored,20).composition.componentsNg));
});
test('capacity and reserve checks include embedded water and occupied products',()=>{
 const cases=[s=>s.policy.totalWaterCapacityNg=500e9,s=>s.policy.compositeCapacityNg=150e9,
 s=>s.policy.combinedDigestiveCapacityNg=300e9,s=>s.policy.crystallineFoodCapacityNg=60e9,
 s=>s.policy.pureDigestiveCapacityNg=249e9,s=>s.policy.pureAbsorbedCapacityNg=60e9,s=>s.policy.bodyWaterCapacityNg=125e9,
 s=>s.policy.bodyWaterCapacityNg=375e9+1,s=>s.policy.crystallineFoodCapacityNg=250e9+1,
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
test('unsupported heat boundary and exact feed temperatures fail closed with named mutations',()=>{
 const cases=[
  ['no heat',s=>by(s,3).temperatureC=25,/Insufficient finite donor heat/],
  ['too hot',s=>by(s,3).temperatureC=30.001,/Unsupported donor temperature/],
  ['insufficient mass',s=>by(s,3).massKg=.001,/Insufficient finite donor heat/],
  ['off-reference crystal',s=>by(s,1).temperatureC=26,/Unsupported binary64 thermal endpoint/],
  ['off-reference solvent',s=>by(s,2).temperatureC=37,/Unsupported binary64 thermal endpoint/],
  ['excess molality',s=>by(s,2).massKg=.01,/molality|domain|concentration/i],
  ['within mass bound but unresolved cooling',s=>by(s,3).massKg=1000,/Unresolved representable thermal movement/],
  ['one ng beyond participant bound',s=>by(s,3).massKg=(2**50-187500000000+1)/1e12,/Thermal participant mass exceeds common bound/],
  ['individual donor exceeds transport bound',s=>by(s,3).massKg=(2**50+1)/1e12,/transport mass/i]];
 for(const [label,mutate,error] of cases){const s=fixture();mutate(s);const original=copy(s);
  assert.throws(()=>proposeUnifiedFormation(s,req()),error,label);assert.deepEqual(s,original,label);}
 const s=fixture();by(s,3).temperatureC=26.2;
 const p=proposeUnifiedFormation(s,req());
 assert.throws(()=>proposeUnifiedFormation(p.after,req({expectedRevision:10,expectedNextSampleId:21,solventId:4})),/Insufficient finite donor heat/);
 assert.deepEqual(verifyUnifiedWitness(p.before,p.witness),p.after);
});
test('1.1 kg donor and non-grid initial Celsius are supported, not arbitrary mass rejection',()=>{
 for(const [mass,temp] of [[1.1,30],[.125,29.1234567]]){
  const s=fixture();by(s,3).massKg=mass;by(s,3).temperatureC=temp;
  const original=copy(s),p=proposeUnifiedFormation(s,req()),cool=by(p.after,3);
  const n=.03125/.342297,m=n/.125,demand=n*(5850+563.2*m-29.50*m*m),loss=mass*4182*(temp-cool.temperatureC);
  assert.equal(cool.temperatureC,temp-demand/(mass*4182));
  assert.ok(Math.abs(loss-demand)<=64*Number.EPSILON*Math.max(loss,demand));
  assert.equal(p.witness.heat.donorBeforeC,temp);assert.deepEqual(oracle(p.before),oracle(p.after));
  assert.deepEqual({...cool,temperatureC:temp},by(s,3));assert.deepEqual(s,original);
  if(mass===1.1){
   const old=planDigestiveThermalEndpoint({reference:ref,crystal:{sampleId:1,materialId:'sucrose',phase:'solid',massNg:625e8,temperatureMilliC:25000},
    solvent:{sampleId:2,materialId:'water',phase:'liquid',massNg:125e9,temperatureMilliC:25000},
    donor:{sampleId:3,materialId:'water',phase:'liquid',massNg:11e11,temperatureMilliC:30000},
    selectedCrystalNg:32*Q,finalTemperatureMilliC:25000,pressurePa:100000});
   assert.equal(old.projectedDonorAfterC,cool.temperatureC);
   assert.equal(old.budget.requiredHeatIntoSystemJ,p.witness.heat.requiredJ);
  }
 }
});
test('exact common participant mass boundary with independently resolved finite heat',()=>{
 const max=2**50,c=256e12,w=512e12,d=max-c-w;
 const q={reference:ref,crystal:pure(1,owner.food,'sucrose','solid',c/1e12),
  solvent:water(2,owner.solvent,w/1e12),donor:water(3,owner.donor,d/1e12,30),selectedCrystalNg:c};
 const p=planBinary64DigestiveSettlement(q);
 assert.equal(p.selectedSystemMassNg,max);assert.equal(p.donorMassNg,d);assert.equal(p.remainingCrystalNg,0);
 const n=256/.342297,m=n/512,demand=n*(5850+563.2*m-29.50*m*m),loss=q.donor.massKg*4182*(30-p.donorAfterC);
 assert.ok(Math.abs(loss-demand)<=64*Number.EPSILON*Math.max(loss,demand));
 assert.equal(BigInt(c)+BigInt(w)+BigInt(d),BigInt(max));assert.equal(p.properties.totalMassNg,c+w);
 assert.throws(()=>planBinary64DigestiveSettlement({...q,donor:{...q.donor,massKg:(d+1)/1e12}}),/common bound/);
 assert.throws(()=>planBinary64DigestiveSettlement({...q,crystal:{...q.crystal,massKg:257}}),/common bound/);
});
test('legacy prospective schema and owner remain separate without aliases',()=>{
 const legacy={schemaVersion:1,kind:'prospective-digestive-inventory-scope',lifecycleId:'legacy',revision:0,nextSampleId:4,
  policy:{individualId:7,heatOwnerId:owner.donor,compositeCapacityNg:200e9,combinedCapacityNg:200e9,minimumFreeSolventNg:0},
  samples:[pure(1,owner.food,'sucrose','solid',.03125),water(2,owner.solvent,.125),water(3,owner.donor,.125,30)]};
 assert.deepEqual(restoreCompositeProposal(copy(legacy)),legacy);
 const old=proposeDigestiveDissolution(legacy,{lifecycleId:'legacy',expectedRevision:0,crystalId:1,solventId:2,heatId:3,dissolvedNg:32*Q});
 assert.equal(by(old.after,4).ownerId,'metabolism-digestive-solution:7');
 assert.equal(by(old.after,4).solventWaterNg,125e9);assert.equal(by(old.after,4).dissolvedSucroseNg,31.25e9);
 assert.throws(()=>validateUnifiedScope(old.after));
 assert.throws(()=>validateUnifiedScope(legacy));assert.throws(()=>restoreCompositeProposal(fixture()));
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
