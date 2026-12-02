import test from 'node:test';
import assert from 'node:assert/strict';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {captureChemicalBoundary,auditCarbonTransformation,auditRejectedCarbon} from '../.sim-test/diagnostics/chemical-transformation-audit.js';
const cfg={graphiteOwnerId:'chemistry:graphite',oxygenOwnerId:'chemistry:oxygen',productOwnerId:'chemistry:products',heatAccountId:'chemistry:reference-heat',referencePressurePa:100000,capacityJ:2e6};
const graphite=(massKg=.024022)=>({ownerId:cfg.graphiteOwnerId,materialId:'graphite',phase:'solid',massKg,temperatureC:25});
const oxygen=(massKg=.031998)=>({ownerId:cfg.oxygenOwnerId,materialId:'oxygen',phase:'gas',massKg,temperatureC:25});
const wood={ownerId:'deposit:9',materialId:'wood',phase:'solid',massKg:2,temperatureC:20};
const setup=(samples=[graphite(),oxygen(),wood],config=cfg)=>PhysicalInventory.initialize(samples,config);
const request=(i,patch={})=>({kind:'carbon-oxidation',expectedRevision:i.revision,graphiteSampleId:1,oxygenSampleId:2,graphiteOwnerId:cfg.graphiteOwnerId,oxygenOwnerId:cfg.oxygenOwnerId,productOwnerId:cfg.productOwnerId,heatAccountId:cfg.heatAccountId,requestedExtentMol:2,...patch});
function boundary(i){return captureChemicalBoundary(i,[cfg.graphiteOwnerId,cfg.oxygenOwnerId,cfg.productOwnerId,'deposit:9','chemistry:other'],[1,2]);}
function commit(i,patch={}){const q=request(i,patch),before=boundary(i),r=i.transformCarbon(q),after=boundary(i);return {q,before,r,after,report:auditCarbonTransformation(before,after,q,r)};}
function reject(i,patch={},pattern){const before=boundary(i);let error;try{i.transformCarbon(request(i,patch));}catch(e){error=e;}assert.ok(error instanceof Error);if(pattern)assert.match(error.message,pattern);auditRejectedCarbon(before,boundary(i),error);return error.message;}
test('QA reproduces actual reference oxidation with independently audited adjacent boundaries',()=>{
 const {report}=commit(setup());
 assert.equal(report.extentMol,1);assert.equal(report.before.massKg,2.05602);assert.equal(report.after.massKg,2.05602);
 assert.deepEqual(report.elementResidualMol,{C:0,H:0,O:0});
 assert.equal(report.chemicalEnthalpyChangeJ,-393510);assert.equal(report.referenceHeatAccountDeltaJ,393510);
 assert.equal(report.referenceResidualJ,0);assert.equal(report.commonReferenceSensibleChangeJ,0);assert.notEqual(report.legacySensibleEnergyChangeJ,0);
 assert.deepEqual(report.createdIds,[4]);assert.deepEqual(report.retiredIds,[2]);
 console.log('GAIA_QA_CHEMICAL_REFERENCE',JSON.stringify(report));
});
test('QA checks graphite-limited, both exhausted, request-limited, and existing product',()=>{
 for(const [c,o,extent,retired] of [[.012011,.063996,2,[1]],[.012011,.031998,2,[1,2]],[.024022,.063996,.125,[]]]){
  const i=setup([graphite(c),oxygen(o),{ownerId:cfg.productOwnerId,materialId:'carbon-dioxide',phase:'gas',massKg:.044009,temperatureC:25}]);
  const {report}=commit(i,{requestedExtentMol:extent});assert.deepEqual(report.retiredIds,retired);assert.equal(report.referenceResidualJ,0);
  assert.equal(i.get(3).massKg,.044009);
 }
});
test('QA verifies actual rejections and public rollback including allocator exhaustion',()=>{
 const i=setup(), errors=[];
 for(const patch of [{expectedRevision:1},{graphiteSampleId:2},{oxygenSampleId:99},{graphiteOwnerId:'chemistry:other'},{productOwnerId:'chemistry:other'},{heatAccountId:'chemistry:other'},{requestedExtentMol:0},{requestedExtentMol:Infinity}])errors.push(reject(i,patch));
 errors.push(reject(setup([graphite(),oxygen()],{...cfg,capacityJ:393509}),{},/capacity/));
 errors.push(reject(setup([{...graphite(),temperatureC:26},oxygen()]),{},/incompatible/));
 errors.push(reject(setup([{...graphite(),materialId:'water',phase:'liquid'},oxygen()]),{},/incompatible/));
 errors.push(reject(PhysicalInventory.initialize([graphite(),oxygen()]),{},/not enabled/));
 errors.push(reject(PhysicalInventory.restore({...i.snapshot(),nextSampleId:Number.MAX_SAFE_INTEGER}),{},/integer/));
 errors.push(reject(PhysicalInventory.restore({...i.snapshot(),revision:Number.MAX_SAFE_INTEGER}),{},/integer/));
 commit(i);errors.push(reject(i,{expectedRevision:0},/Stale/));errors.push(reject(i,{},/retired/));
 console.log('GAIA_QA_CHEMICAL_REJECTIONS',JSON.stringify(errors));
});
test('QA repeated reference transactions and deterministic JSON restore continuation',()=>{
 const i=setup([graphite(),oxygen(.063996),wood]);
 const a=commit(i,{requestedExtentMol:.5});
 const j=PhysicalInventory.restore(JSON.parse(JSON.stringify(i.snapshot())));
 assert.deepEqual(boundary(i),boundary(j));
 const b=commit(i,{requestedExtentMol:.75}),c=commit(j,{requestedExtentMol:.75});
 assert.deepEqual(b,c);assert.equal(i.snapshot().referenceChemistry.receivedJ,491887.5);
 console.log('GAIA_QA_CHEMICAL_CONTINUATION',JSON.stringify([a.report,b.report]));
});
test('QA detects corrupted actual boundaries and independent receipt lineage/energy claims',()=>{
 const {before,after,q,r}=commit(setup());
 const corrupt=(change)=>{const a=structuredClone(after);change(a);assert.throws(()=>auditCarbonTransformation(before,a,q,r),/Chemical audit/);};
 // Keep indexes consistent in some corruptions to challenge physical oracle.
 const refresh=a=>{for(const o of a.owners)o.samples=a.inventory.samples.filter(s=>s.ownerId===o.ownerId);for(const l of a.lookups)l.sample=a.inventory.samples.find(s=>s.sampleId===l.sampleId)??null;};
 corrupt(a=>{a.inventory.samples.find(s=>s.sampleId===4).massKg+=.001;refresh(a);});
 corrupt(a=>{a.inventory.samples.find(s=>s.sampleId===1).massKg-=.001;refresh(a);});
 corrupt(a=>{a.inventory.samples.find(s=>s.sampleId===3).massKg-=.001;refresh(a);});
 corrupt(a=>{a.inventory.samples.find(s=>s.sampleId===4).temperatureC=26;refresh(a);});
 corrupt(a=>{a.inventory.samples.find(s=>s.sampleId===4).phase='liquid';refresh(a);});
 corrupt(a=>{a.inventory.referenceChemistry.receivedJ+=1;});
 corrupt(a=>{a.inventory.nextSampleId++;});
 corrupt(a=>{a.inventory.revision++;});
 corrupt(a=>{a.owners.find(o=>o.ownerId===cfg.oxygenOwnerId).samples.push(before.inventory.samples[1]);});
 corrupt(a=>{a.lookups.find(l=>l.sampleId===2).sample=before.inventory.samples[1];});
 for(const patch of [{retiredIds:[]},{createdIds:[2]},{referenceHeatReceivedJ:0},{legacySensibleEnergyChangeJ:0},{productMassKg:.05},{plan:{...r.plan,extentMol:2}},{movements:[{...r.movements[0],consumedMassKg:.001},r.movements[1]]}]){
   assert.throws(()=>auditCarbonTransformation(before,after,q,{...r,...patch}),/Chemical audit/);
 }
 assert.throws(()=>auditRejectedCarbon(before,after,new Error('injected')),/Chemical audit/);
 assert.throws(()=>auditRejectedCarbon(before,before,null),/Chemical audit/);
});
