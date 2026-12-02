import test from 'node:test';
import assert from 'node:assert/strict';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {captureCoupledBoundary,auditCoupledTransformation,auditRejectedCoupled} from '../.sim-test/diagnostics/coupled-transformation-audit.js';

const cfg={graphiteOwnerId:'chemistry:graphite',oxygenOwnerId:'chemistry:oxygen',productOwnerId:'chemistry:products',heatAccountId:'chemistry:reference-heat',thermalOwnerId:'chemistry:water',referencePressurePa:100000,capacityJ:2e6};
const graphite=(massKg=.024022)=>({ownerId:cfg.graphiteOwnerId,materialId:'graphite',phase:'solid',massKg,temperatureC:25});
const oxygen=(massKg=.031998)=>({ownerId:cfg.oxygenOwnerId,materialId:'oxygen',phase:'gas',massKg,temperatureC:25});
const water=(massKg=10,temperatureC=25,ownerId=cfg.thermalOwnerId)=>({ownerId,materialId:'water',phase:'liquid',massKg,temperatureC});
const wood={ownerId:'deposit:9',materialId:'wood',phase:'solid',massKg:2,temperatureC:20};
const setup=(samples=[graphite(),oxygen(),water(),wood],config=cfg)=>PhysicalInventory.initialize(samples,config);
const participant=(sampleId=3,finalTemperatureC=30,ownerId=cfg.thermalOwnerId)=>({sampleId,ownerId,finalTemperatureC});
const request=(i,patch={})=>({kind:'coupled-carbon-oxidation',expectedRevision:i.revision,graphiteSampleId:1,oxygenSampleId:2,graphiteOwnerId:cfg.graphiteOwnerId,oxygenOwnerId:cfg.oxygenOwnerId,productOwnerId:cfg.productOwnerId,heatAccountId:cfg.heatAccountId,requestedExtentMol:2,thermalParticipants:[participant()],allowReferenceHeat:true,...patch});
function capture(i,prior,q){
 const owners=[cfg.graphiteOwnerId,cfg.oxygenOwnerId,cfg.productOwnerId,cfg.thermalOwnerId,'deposit:9','chemistry:other',...(prior?.owners.map(x=>x.ownerId)??[])];
 const ids=[1,2,3,...(prior?.lookups.map(x=>x.sampleId)??[]),...([q?.graphiteSampleId,q?.oxygenSampleId,...(Array.isArray(q?.thermalParticipants)?q.thermalParticipants.map(p=>p?.sampleId):[])].filter(x=>Number.isSafeInteger(x)&&x>0))];
 return captureCoupledBoundary(i,owners,ids);
}
function commit(i,patch={}){
 const q=request(i,patch),before=capture(i,undefined,q),r=i.transformCarbonCoupled(q),after=capture(i,before,q);
 return {q,before,after,r,report:auditCoupledTransformation(before,after,q,r)};
}
function reject(i,patch={},pattern){
 const q=request(i,patch),before=capture(i,undefined,q);let error;
 try{i.transformCarbonCoupled(q);}catch(e){error=e;}
 assert.ok(error instanceof Error);if(pattern)assert.match(error.message,pattern);
 auditRejectedCoupled(before,capture(i,before,q),error);return error.message;
}
test('QA reproduces actual coupled reference oxidation and independently reconstructs both destinations',()=>{
 const {report}=commit(setup());
 assert.equal(report.extentMol,1);assert.equal(report.before.massKg,12.05602);assert.equal(report.after.massKg,12.05602);
 assert.deepEqual(report.elementResidualMol,{C:0,H:0,O:0});assert.equal(report.chemicalEnthalpyChangeJ,-393510);
 assert.equal(report.waterHeatingJ,209100);assert.equal(report.referenceHeatAccountDeltaJ,184410);assert.equal(report.referenceResidualJ,0);
 assert.deepEqual(report.createdIds,[5]);assert.deepEqual(report.retiredIds,[2]);
 console.log('GAIA_QA_COUPLED_REFERENCE',JSON.stringify(report));
});
test('QA water-only destination, exact finite sink, and separate ordered water samples',()=>{
 const all=commit(setup([graphite(.012011),oxygen(),water(393510/20910)],{...cfg,capacityJ:1}),{allowReferenceHeat:false});
 assert.equal(all.report.waterHeatingJ,393510);assert.equal(all.report.referenceHeatAccountDeltaJ,0);assert.deepEqual(all.report.retiredIds,[1,2]);
 const exact=commit(setup(undefined,{...cfg,capacityJ:184410}));
 assert.equal(exact.report.referenceHeatAccountDeltaJ,184410);
 const samples=[graphite(),oxygen(),water(5,25),water(5,20),wood];
 const a=commit(setup(samples),{thermalParticipants:[participant(4,25),participant(3,30)]});
 const b=commit(setup(samples),{thermalParticipants:[participant(3,30),participant(4,25)]});
 assert.deepEqual(a.report,b.report);assert.deepEqual(a.r,b.r);assert.equal(a.report.waterHeatingJ,209100);
 console.log('GAIA_QA_COUPLED_DESTINATIONS',JSON.stringify([all.report,exact.report,a.report]));
});
test('QA numeric participant IDs and lexical energy IDs are independently matched',()=>{
 const samples=[graphite(),oxygen(),water(5,25),...Array.from({length:6},()=>wood),water(5,20)];
 const {report,r}=commit(setup(samples),{thermalParticipants:[participant(10,25),participant(3,30)]});
 assert.deepEqual(report.thermalMovements.map(x=>x.after.sampleId),[3,10]);
 assert.deepEqual(r.energyBudget.thermal.map(x=>x.id),['sample:10','sample:3']);assert.equal(report.referenceResidualJ,0);
});
test('QA actual rejection and rollback across authorization, alias, capacity, endpoint and late allocator failures',()=>{
 const i=setup(),errors=[];
 for(const patch of [{expectedRevision:1},{graphiteSampleId:2},{heatAccountId:'chemistry:other'},{allowReferenceHeat:false},
  {requestedExtentMol:.5},{thermalParticipants:[]},{thermalParticipants:[participant(),participant()]},{thermalParticipants:[participant(1)]},
  {thermalParticipants:[participant(99)]},{thermalParticipants:[participant(3,30,'chemistry:other')]},{thermalParticipants:[participant(3,31)]},
  {thermalParticipants:[participant(3,25)]},{thermalParticipants:[participant(3,24)]},{thermalParticipants:[participant(3,NaN)]},{releaseJ:393510}])errors.push(reject(i,patch));
 errors.push(reject(setup(undefined,{...cfg,capacityJ:184409}),{},/capacity/));
 errors.push(reject(setup([graphite(),oxygen(),water(10,19)])));
 errors.push(reject(setup([graphite(),oxygen(),water(10,25,'chemistry:other')])));
 errors.push(reject(setup([graphite(),oxygen(),{...wood,ownerId:cfg.thermalOwnerId}])));
 const {thermalOwnerId,...disabled}=cfg;errors.push(reject(setup(undefined,disabled),{},/not enabled/));
 for(const patch of [{nextSampleId:Number.MAX_SAFE_INTEGER},{revision:Number.MAX_SAFE_INTEGER}])errors.push(reject(PhysicalInventory.restore({...i.snapshot(),...patch}),{},/integer/));
 const moved=setup();moved.transact(0,[{kind:'transfer',sampleId:3,fromOwnerId:cfg.thermalOwnerId,toOwnerId:'chemistry:other'}]);
 errors.push(reject(moved,{expectedRevision:0},/Stale/));errors.push(reject(moved,{},/Unauthorized/));
 commit(i);errors.push(reject(i,{expectedRevision:0},/Stale/));errors.push(reject(i,{},/retired/));
 console.log('GAIA_QA_COUPLED_REJECTIONS',JSON.stringify(errors));
});
test('QA deterministic restoration and continuation preserves heat balance and does not spend prior credit',()=>{
 const i=setup([graphite(),oxygen(.063996),water(10,20),wood]);
 const first=commit(i,{requestedExtentMol:1,thermalParticipants:[participant(3,25)]});
 const j=PhysicalInventory.restore(JSON.parse(JSON.stringify(i.snapshot())));
 assert.deepEqual(capture(i),capture(j));
 reject(i,{requestedExtentMol:.5},/exceeds/);
 const a=commit(i),b=commit(j);assert.deepEqual(a,b);assert.equal(i.snapshot().referenceChemistry.receivedJ,368820);
 assert.equal(i.get(3).temperatureC,30);assert.deepEqual(a.report.retiredIds,[1,2]);
 console.log('GAIA_QA_COUPLED_CONTINUATION',JSON.stringify([first.report,a.report]));
});
test('QA rejects independently corrupted physical boundaries, including consistent-looking indexes',()=>{
 const {before,after,q,r}=commit(setup());
 const refresh=a=>{for(const o of a.owners)o.samples=a.inventory.samples.filter(s=>s.ownerId===o.ownerId);for(const l of a.lookups)l.sample=a.inventory.samples.find(s=>s.sampleId===l.sampleId)??null;};
 const bad=change=>{const a=structuredClone(after);change(a);assert.throws(()=>auditCoupledTransformation(before,a,q,r),/Coupled audit/);};
 bad(a=>{a.inventory.samples.find(s=>s.sampleId===3).massKg-=.01;refresh(a);});
 bad(a=>{a.inventory.samples.find(s=>s.sampleId===3).temperatureC=29;refresh(a);});
 bad(a=>{a.inventory.samples.find(s=>s.sampleId===3).ownerId='chemistry:other';refresh(a);});
 bad(a=>{a.inventory.samples.find(s=>s.sampleId===3).phase='gas';refresh(a);});
 bad(a=>{a.inventory.samples.find(s=>s.sampleId===4).temperatureC=21;refresh(a);});
 bad(a=>{a.inventory.samples.find(s=>s.sampleId===5).massKg+=.001;refresh(a);});
 bad(a=>{a.inventory.referenceChemistry.receivedJ=393510;});
 bad(a=>{a.inventory.referenceChemistry.receivedJ=0;});
 bad(a=>{a.inventory.referenceChemistry.thermalOwnerId='chemistry:other';});
 bad(a=>{a.inventory.nextSampleId++;});
 bad(a=>{a.inventory.revision++;});
 bad(a=>{a.owners.find(o=>o.ownerId===cfg.thermalOwnerId).samples=[];});
 bad(a=>{a.lookups.find(x=>x.sampleId===2).sample=before.inventory.samples[1];});
 assert.throws(()=>auditRejectedCoupled(before,after,new Error('injected')),/Coupled audit/);
 assert.throws(()=>auditRejectedCoupled(before,before,null),/Coupled audit/);
});
test('QA rejects false receipt, nested budget, duplicate energy and unsupported work claims',()=>{
 const {before,after,q,r}=commit(setup());
 const bad=patch=>assert.throws(()=>auditCoupledTransformation(before,after,q,{...r,...patch}),/Coupled audit/);
 for(const patch of [{createdIds:[2]},{retiredIds:[]},{actualWaterHeatingJ:0},{waterHeatingJ:393510},{referenceHeatReceivedJ:393510},
  {referenceEnergyResidualJ:1},{legacySensibleEnergyChangeJ:393510},{thermalMovements:[]},{plan:{...r.plan,referenceEnergyReleaseJ:184410}}])bad(patch);
 const e=r.energyBudget;
 for(const patch of [{thermalChangeJ:393510},{chemicalChangeJ:0},{enthalpyChangeJ:0},{storageIntoSystemJ:1},{mechanicalWorkIntoSystemJ:1},
  {pvWorkBySystemJ:0},{internalEnergyChangeJ:0},{accounts:[...e.accounts,...e.accounts]},{accounts:[{...e.accounts[0],realizedFlowJ:-393510}]},
  {thermal:[{...e.thermal[0],sensibleChangeJ:393510}]},{thermal:[{...e.thermal[0],id:'sample:1'}]},{chemistry:{...e.chemistry,extentMol:2}}])bad({energyBudget:{...e,...patch}});
});
