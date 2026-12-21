import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectNestedDigestiveScope,assessNestedBiologicalFormation} from '../.sim-test/biology/metabolism/nested-digestive-biological-contract.js';
const Q=976562500,H=3600000;
const ref={schemaVersion:1,referenceId:'calorimetric-reference-candidate-v1'};
const food='digestive-food:7',water='metabolism-digestive-solvent:7',lumen='metabolism-digestive-lumen:7',donor='prospective-heat:fixture';
const pure=(sampleId,ownerId,materialId,phase,massKg,temperatureC=25)=>({sampleId,ownerId,materialId,phase,massKg,temperatureC});
const fixture=()=>({schemaVersion:2,kind:'prospective-unified-digestive-scope',lifecycleId:'nested:1',revision:9,nextSampleId:10,
 policy:{individualId:7,donorOwnerId:donor,compositeCapacityNg:500e9,combinedDigestiveCapacityNg:500e9,
 crystallineFoodCapacityNg:250e9,pureDigestiveCapacityNg:250e9,pureAbsorbedCapacityNg:250e9,totalWaterCapacityNg:500e9,
 minimumFreeSolventNg:0,minimumBodyWaterNg:125e9},
 samples:[pure(1,food,'sucrose','solid',.0625),pure(2,water,'water','liquid',.125),pure(3,donor,'water','liquid',.125,30),
 pure(4,water,'water','liquid',.125),pure(5,'body-water:7','water','liquid',.1875),pure(6,'metabolism-absorbed-nutrients:7','water','liquid',.0625)]});
const q={kind:'propose-digestive-binary-formation',lifecycleId:'nested:1',expectedRevision:9,expectedNextSampleId:10,individualId:7,
 reference:ref,propertyModel:'binary-sucrose-water-v1',crystalId:1,solventId:2,donorId:3,selectedCrystalNg:32*Q};
const policy={individualId:7,biologicalProfileId:'sucrose-digesting-omnivore-v1',minimumBodyNg:125e9,maxCrystalNgPerHour:625e8};
const stage={startMs:0,endMs:H,formationThroughMs:0,provisioningThroughMs:H,turnoverThroughMs:H,pendingTurnoverCarry:false};
const copy=x=>JSON.parse(JSON.stringify(x));
const cap=250e9;
function successor(s,request=q){
 const {crystalId,solventId,donorId,selectedCrystalNg}=request;
 const out=copy(s),c=out.samples.find(h=>h.sampleId===crystalId),w=out.samples.find(h=>h.sampleId===solventId),
 d=out.samples.find(h=>h.sampleId===donorId);
 c.massKg-=selectedCrystalNg/1e12;
 // Literal independent reference heat calculation solely for fixture endpoints.
 const n=selectedCrystalNg/342297000000,m=n/w.massKg;
 d.temperatureC-=n*(5850+563.2*m-29.50*m*m)/(d.massKg*4182);
 out.samples=out.samples.filter(h=>h.sampleId!==solventId&&(h.sampleId!==crystalId||c.massKg>0));
 out.samples.push({schemaVersion:1,kind:'prospective-unified-digestive-composite',sampleId:out.nextSampleId++,ownerId:lumen,
 propertyModel:'binary-sucrose-water-v1',composition:{version:1,kind:'aqueous-carbohydrate-composition-proposal',phase:'liquid-solution',
 reference:ref,temperatureMilliC:25000,pressurePa:100000,componentsNg:{'water-liquid':w.massKg*1e12,'sucrose-aqueous':selectedCrystalNg,
 'glucose-aqueous':0,'fructose-aqueous':0}},lineage:{crystalId,solventId,donorId,formedAtRevision:++out.revision}});
 return out;
}
const assess=(a,b,request=q,st=stage,p=policy)=>assessNestedBiologicalFormation(a,b,cap,p,st,request);
test('canonical nested composition and adjacent partition conserve full retained water and food at saturated aggregate cap',()=>{
 const s=fixture(),a=successor(s),before=copy(s),after=copy(a),p=assess(s,a);
 assert.equal(p.before.retainedWaterNg,500e9);assert.equal(p.after.retainedWaterNg,500e9);
 assert.equal(p.before.drinkHeadroomNg,0);assert.equal(p.after.drinkHeadroomNg,0);
 assert.equal(p.after.retainedFoodMatterNg,625e8);assert.equal(p.after.combinedDigestiveNg,3125e8);
 assert.equal(p.after.embeddedWaterNg,125e9);assert.equal(p.after.soluteNg,3125e7);
 assert.equal(p.after.lumenMassNg,15625e7);assert.equal(p.after.donorWaterNg,'125000000000');
 // Independent literal bounds: combined occupancy is unchanged, so
 // released crystalline capacity cannot increase effective feed capacity.
 assert.equal(p.before.retainedFoodMatterNg,625e8);
 assert.equal(p.before.combinedDigestiveNg,3125e8);
 assert.equal(p.before.crystallineHeadroomNg,1875e8);
 assert.equal(p.after.crystallineHeadroomNg,21875e7);
 assert.equal(p.after.crystallineHeadroomNg-p.before.crystallineHeadroomNg,3125e7);
 assert.equal(p.before.combinedHeadroomNg,1875e8);
 assert.equal(p.after.combinedHeadroomNg,1875e8);
 assert.equal(p.before.feedHeadroomNg,1875e8);
 assert.equal(p.after.feedHeadroomNg,1875e8);
 // Independent contrasting fixture: crystal-limited feeding genuinely gains
 // 31.25 g when the combined cap has enough unused space.
 const roomy=copy(s);roomy.policy.combinedDigestiveCapacityNg=625e9;
 const contrast=assess(roomy,successor(roomy));
 assert.equal(contrast.before.feedHeadroomNg,1875e8);
 assert.equal(contrast.after.feedHeadroomNg,21875e7);
 assert.equal(contrast.after.combinedHeadroomNg,3125e8);
 assert.equal(contrast.after.retainedWaterNg,500e9);
 assert.equal(contrast.after.retainedFoodMatterNg,625e8);
 assert.equal(p.executable,false);assert.equal(p.physicalHeatVerified,false);assert.equal(p.committedRevision,null);
 assert.deepEqual(s,before);assert.deepEqual(a,after);assert.deepEqual(p,assess(copy(s),copy(a)));
 console.log('GAIA_NESTED_BIOLOGICAL_PARTITION '+JSON.stringify(p));
});
test('repeated nested formation retains original donor binary64, occupied capacity and aggregate saturation',()=>{
 const s=fixture(),a=successor(s),next={...q,expectedRevision:10,expectedNextSampleId:11,solventId:4},
 st={...stage,startMs:H,endMs:2*H,formationThroughMs:H,provisioningThroughMs:2*H,turnoverThroughMs:2*H};
 const b=successor(copy(a),next),p=assess(a,b,next,st);
 assert.equal(p.after.crystalNg,0);assert.equal(p.after.lumenMassNg,3125e8);
 assert.equal(p.after.embeddedWaterNg,250e9);assert.equal(p.after.drinkHeadroomNg,0);
 assert.equal(p.residualTransportUpperNg,0);
 assert.deepEqual(p,assess(copy(a),copy(b),next,st));
 const tight=copy(a);tight.policy.compositeCapacityNg=250e9;
 const tightAfter=copy(b);tightAfter.policy.compositeCapacityNg=250e9;
 assert.throws(()=>assess(tight,tightAfter,next,st),/capacity/i);
});
test('nested scope rejects legacy alias, duplicate components and sample IDs, retired water and foreign owners',()=>{
 const a=successor(fixture());
 for(const mutate of [s=>s.samples.at(-1).ownerId='metabolism-digestive-solution:7',
 s=>s.samples.at(-1).massKg=.15625,s=>s.samples.at(-1).composition.componentsNg['glucose-aqueous']=1,
 s=>s.samples.push(copy(s.samples[0])),s=>s.samples.push(pure(2,water,'water','liquid',.125)),
 s=>s.samples.find(h=>h.sampleId===5).ownerId='body-water:8',
 s=>s.samples.find(h=>h.sampleId===5).massKg=.000001,
 s=>s.policy.totalWaterCapacityNg=499e9]){
 const x=copy(a);mutate(x);const old=copy(x);assert.throws(()=>inspectNestedDigestiveScope(x,cap));assert.deepEqual(x,old);
 }
});
test('adjacent biological witness rejects same-total substitutions, fake headroom, stale allocator, reserves and stage',()=>{
 const s=fixture(),a=successor(s);
 for(const mutate of [x=>x.samples.find(h=>h.sampleId===4).sampleId=8,
 x=>x.samples.find(h=>h.sampleId===5).massKg-=.0625,
 x=>x.samples.at(-1).composition.componentsNg['water-liquid']-=1,
 x=>x.samples.at(-1).lineage.solventId=4,
 x=>x.policy.minimumFreeSolventNg=1,x=>x.nextSampleId++]){const b=copy(a);mutate(b);assert.throws(()=>assess(s,b));}
 assert.throws(()=>assess(s,a,{...q,expectedNextSampleId:9}),/stale/i);
 assert.throws(()=>assess(s,a,q,{...stage,formationThroughMs:1}),/stage/);
 assert.throws(()=>assess(s,a,q,stage,{...policy,minimumBodyNg:250e9}),/reserve/);
 assert.throws(()=>assess(s,a,q,stage,{...policy,maxCrystalNgPerHour:0}),/rate/);
});
