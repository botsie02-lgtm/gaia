import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';

const config=Object.freeze({graphiteOwnerId:'chemistry:graphite',oxygenOwnerId:'chemistry:oxygen',
 productOwnerId:'chemistry:products',heatAccountId:'chemistry:reference-heat',thermalOwnerId:'chemistry:water',
 referencePressurePa:100000,capacityJ:2_000_000});
const graphite=(massKg=.024022,temperatureC=25)=>({ownerId:config.graphiteOwnerId,materialId:'graphite',phase:'solid',massKg,temperatureC});
const oxygen=(massKg=.031998,temperatureC=25)=>({ownerId:config.oxygenOwnerId,materialId:'oxygen',phase:'gas',massKg,temperatureC});
const water=(massKg=10,temperatureC=25,ownerId=config.thermalOwnerId)=>({ownerId,materialId:'water',phase:'liquid',massKg,temperatureC});
const wood={ownerId:'deposit:9',materialId:'wood',phase:'solid',massKg:2,temperatureC:20};
const setup=(samples=[graphite(),oxygen(),water(),wood],c=config)=>PhysicalInventory.initialize(samples,c);
const participant=(sampleId=3,finalTemperatureC=30,ownerId=config.thermalOwnerId)=>({sampleId,ownerId,finalTemperatureC});
const request=(inv,patch={})=>({kind:'coupled-carbon-oxidation',expectedRevision:inv.revision,
 graphiteSampleId:1,oxygenSampleId:2,graphiteOwnerId:config.graphiteOwnerId,oxygenOwnerId:config.oxygenOwnerId,
 productOwnerId:config.productOwnerId,heatAccountId:config.heatAccountId,requestedExtentMol:2,
 thermalParticipants:[participant()],allowReferenceHeat:true,...patch});
function legacy(inv,patch={}) {
 const {thermalParticipants,allowReferenceHeat,...q}=request(inv);
 return {...q,kind:'carbon-oxidation',...patch};
}
const near=(a,b,rel=1e-12)=>assert.ok(Math.abs(a-b)<=rel*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
function indexes(inv) {
 const s=inv.snapshot();
 for(const owner of new Set([...s.samples.map(x=>x.ownerId),config.graphiteOwnerId,config.oxygenOwnerId,config.productOwnerId,config.thermalOwnerId]))
  assert.deepEqual(inv.forOwner(owner),s.samples.filter(x=>x.ownerId===owner));
 for(const x of s.samples) assert.equal(inv.get(x.sampleId),x);
}
function rollback(inv,fn,pattern) {
 const before=inv.snapshot();
 assert.throws(fn,pattern);
 assert.deepEqual(inv.snapshot(),before);
 for(const x of before.samples) assert.equal(inv.get(x.sampleId),x);
 indexes(inv);
}
// Independent reconstruction from actual records, using literal reference data.
// Formation terms for unchanged water and wood cancel, so only CO2 contributes
// a changing formation term. H/O in water are still explicitly counted.
function ledger(s) {
 let massKg=0,C=0,H=0,O=0,formationJ=0,waterSensibleJ=0;
 for(const x of s.samples) {
  massKg+=x.massKg;
  if(x.materialId==='graphite') C+=x.massKg/.012011;
  else if(x.materialId==='oxygen') O+=2*x.massKg/.031998;
  else if(x.materialId==='carbon-dioxide') {const n=x.massKg/.044009;C+=n;O+=2*n;formationJ-=393510*n;}
  else if(x.materialId==='water') {const n=x.massKg/.018015;H+=2*n;O+=n;waterSensibleJ+=x.massKg*4182*(x.temperatureC-25);}
  else assert.equal(x.materialId,'wood');
 }
 const receivedJ=s.referenceChemistry?.receivedJ??0;
 return {massKg,C,H,O,formationJ,waterSensibleJ,receivedJ,totalJ:formationJ+waterSensibleJ+receivedJ};
}
function verify(before,after,r) {
 const a=ledger(before),b=ledger(after);
 for(const key of ['massKg','C','H','O','totalJ']) near(a[key],b[key]);
 near(b.formationJ-a.formationJ,r.energyBudget.chemicalChangeJ);
 near(b.waterSensibleJ-a.waterSensibleJ,r.actualWaterHeatingJ);
 near(b.receivedJ-a.receivedJ,r.referenceHeatReceivedJ);
 near(r.referenceEnergyResidualJ,0);
 near(r.energyBudget.residualJ,0);
 assert.equal(r.energyBudget.internalEnergyChangeJ,null);
 assert.equal(r.energyBudget.pvWorkBySystemJ,null);
 assert.equal(r.energyBudget.mechanicalWorkIntoSystemJ,0);
 assert.equal(r.energyBudget.storageIntoSystemJ,0);
 return {a,b,massResidualKg:b.massKg-a.massKg,elementResidualMol:[b.C-a.C,b.H-a.H,b.O-a.O],referenceEnergyResidualJ:b.totalJ-a.totalJ};
}

test('oxygen-limited coupled transaction changes actual water temperature and retains all mass and heat',()=>{
 const inv=setup(),before=inv.snapshot();
 const r=inv.transformCarbonCoupled(request(inv));
 const after=inv.snapshot(),audit=verify(before,after,r);
 assert.equal(r.plan.extentMol,1);assert.deepEqual(r.plan.limitingReactants,['oxygen']);
 assert.deepEqual(r.createdIds,[5]);assert.deepEqual(r.retiredIds,[2]);
 assert.equal(after.revision,1);assert.equal(after.nextSampleId,6);
 assert.deepEqual(inv.get(1),{...before.samples[0],massKg:.012011});
 assert.equal(inv.get(2),undefined);assert.equal(inv.get(4),before.samples[3]);
 assert.deepEqual(inv.get(3),{...before.samples[2],temperatureC:30});
 assert.deepEqual(r.product,{sampleId:5,ownerId:config.productOwnerId,materialId:'carbon-dioxide',phase:'gas',massKg:.044009,temperatureC:25});
 assert.equal(r.product,inv.get(5));
 assert.equal(r.actualWaterHeatingJ,209100);assert.equal(r.waterHeatingJ,209100);
 assert.equal(r.referenceHeatReceivedJ,184410);assert.equal(after.referenceChemistry.receivedJ,184410);
 assert.equal(r.energyBudget.chemicalChangeJ,-393510);assert.equal(r.energyBudget.reactionSensibleChangeJ,0);
 assert.equal(r.energyBudget.enthalpyChangeJ,-184410);assert.equal(r.energyBudget.accounts[0].authorization,'receive');
 assert.equal(r.energyBudget.accounts[0].realizedFlowJ,-184410);
 assert.equal(r.thermalMovements[0].before,before.samples[2]);assert.equal(r.thermalMovements[0].after,inv.get(3));
 assert.ok([r,r.energyBudget,r.thermalMovements,r.thermalMovements[0],r.thermalMovements[0].after,r.nextAccount].every(Object.isFrozen));
 indexes(inv);
 console.log('GAIA_COUPLED_OXIDATION',JSON.stringify({before,after,receipt:r,independent:audit}));
});

test('all heat can go into finite water without authorizing or using any reference account',()=>{
 const inv=setup([graphite(.012011),oxygen(),water(393510/20910)],{...config,capacityJ:1});
 const before=inv.snapshot();
 const r=inv.transformCarbonCoupled(request(inv,{allowReferenceHeat:false}));
 assert.equal(r.actualWaterHeatingJ,393510);assert.equal(r.referenceHeatReceivedJ,0);
 assert.equal(r.energyBudget.accounts.length,0);assert.equal(inv.snapshot().referenceChemistry.receivedJ,0);
 assert.deepEqual(r.retiredIds,[1,2]);verify(before,inv.snapshot(),r);indexes(inv);
});

test('multiple distinct water samples have deterministic sorted identities and unchanged mass and ownership',()=>{
 const samples=[graphite(),oxygen(),water(5,25),water(5,20)];
 const a=setup(samples),b=setup(samples),before=a.snapshot();
 const x=a.transformCarbonCoupled(request(a,{thermalParticipants:[participant(4,25),participant(3,30)]}));
 const y=b.transformCarbonCoupled(request(b,{thermalParticipants:[participant(3,30),participant(4,25)]}));
 assert.deepEqual(x,y);assert.deepEqual(a.snapshot(),b.snapshot());
 assert.deepEqual(x.thermalMovements.map(p=>p.after.sampleId),[3,4]);
 assert.equal(x.actualWaterHeatingJ,209100);assert.equal(x.referenceHeatReceivedJ,184410);
 verify(before,a.snapshot(),x);indexes(a);
});

test('finite residual sink capacity, permission and over-allocation reject atomically',()=>{
 const noSink=setup();rollback(noSink,()=>noSink.transformCarbonCoupled(request(noSink,{allowReferenceHeat:false})),/capacity/);
 const small=setup(undefined,{...config,capacityJ:184409});
 rollback(small,()=>small.transformCarbonCoupled(request(small)),/capacity/);
 const exact=setup(undefined,{...config,capacityJ:184410});
 assert.equal(exact.transformCarbonCoupled(request(exact)).nextAccount.receivedJ,184410);
 const tooMuch=setup();rollback(tooMuch,()=>tooMuch.transformCarbonCoupled(request(tooMuch,{requestedExtentMol:.5})),/exceeds/);
});

test('reference heat already received is never a source, including when the account is full',()=>{
 const inv=setup([graphite(.036033),oxygen(.095994),water(10,20)],{...config,capacityJ:393510});
 inv.transformCarbon(legacy(inv,{requestedExtentMol:1}));
 assert.equal(inv.snapshot().referenceChemistry.receivedJ,393510);
 rollback(inv,()=>inv.transformCarbonCoupled(request(inv,{requestedExtentMol:.5,thermalParticipants:[participant(3,25)]})),/exceeds/);
 rollback(inv,()=>inv.transformCarbonCoupled(request(inv,{requestedExtentMol:1,thermalParticipants:[participant(3,25)]})),/capacity/);
});

test('opt-in registration and owner authority reject non-dedicated, unregistered or moved water',()=>{
 const {thermalOwnerId,...old}=config;
 const disabled=setup(undefined,old);
 assert.equal(Object.hasOwn(disabled.snapshot().referenceChemistry,'thermalOwnerId'),false);
 rollback(disabled,()=>disabled.transformCarbonCoupled(request(disabled)),/not enabled/);
 for(const thermalOwnerId of ['body-water:1','deposit:1','',null,config.graphiteOwnerId,config.heatAccountId])
  assert.throws(()=>setup([], {...config,thermalOwnerId}));
 const wrong=setup([graphite(),oxygen(),water(10,25,'chemistry:other')]);
 rollback(wrong,()=>wrong.transformCarbonCoupled(request(wrong,{thermalParticipants:[participant(3,30,'chemistry:other')]})),/Unauthorized/);
 const inv=setup(),stale=request(inv);
 inv.transact(0,[{kind:'transfer',sampleId:3,fromOwnerId:config.thermalOwnerId,toOwnerId:'chemistry:other'}]);
 rollback(inv,()=>inv.transformCarbonCoupled(stale),/Stale/);
 rollback(inv,()=>inv.transformCarbonCoupled(request(inv)),/Unauthorized/);
});

test('duplicate, reacting, absent and unsupported material or temperature participants reject',()=>{
 const inv=setup();
 for(const thermalParticipants of [[],[participant(),participant()],[participant(1)],[participant(2)],[participant(99)],
  [participant(3,31)],[participant(3,19)],[participant(3,25)],[participant(3,24)],[participant(3,NaN)],
  [participant(3,Infinity)],[participant(3,30,'chemistry:other')],Array(17).fill(participant()),[null]])
  rollback(inv,()=>inv.transformCarbonCoupled(request(inv,{thermalParticipants})));
 for(const w of [water(10,19),water(10,31),{...wood,ownerId:config.thermalOwnerId},
   {ownerId:config.thermalOwnerId,materialId:'oxygen',phase:'gas',massKg:10,temperatureC:25}]) {
  const a=setup([graphite(),oxygen(),w]);rollback(a,()=>a.transformCarbonCoupled(request(a)));
 }
 const hot=setup([graphite(.024022,24),oxygen(),water()]);
 rollback(hot,()=>hot.transformCarbonCoupled(request(hot)),/reference reactant/);
});

test('forged energies, destinations, unsupported reactions and general temperature setters reject',()=>{
 const inv=setup();
 for(const patch of [{allowReferenceHeat:undefined},{allowReferenceHeat:1},{kind:'carbon-oxidation'},
  {requestedExtentMol:0},{requestedExtentMol:NaN},{requestedExtentMol:Infinity},{requestedExtentMol:-1},
  {requestedExtentMol:Number.MIN_VALUE},{expectedRevision:1},{graphiteSampleId:2},
  {productOwnerId:'body-water:1'},{heatAccountId:'chemistry:other'},{graphiteOwnerId:'chemistry:other'},
  {oxygenOwnerId:'chemistry:other'},{releaseJ:9999999},{accounts:[]},{thermalParticipants:[{...participant(),massKg:1}]}])
  rollback(inv,()=>inv.transformCarbonCoupled(request(inv,patch)));
 rollback(inv,()=>inv.transformCarbon(request(inv)),/Unauthorized/);
 rollback(inv,()=>inv.transact(inv.revision,[{kind:'set-temperature',sampleId:3,temperatureC:30}]),/Unsupported/);
});

test('allocation and revision exhaustion preserve staged heat, account, matter and indexes',()=>{
 const inv=setup();
 for(const patch of [{nextSampleId:Number.MAX_SAFE_INTEGER},{revision:Number.MAX_SAFE_INTEGER}]) {
  const exhausted=PhysicalInventory.restore({...inv.snapshot(),...patch});
  rollback(exhausted,()=>exhausted.transformCarbonCoupled(request(exhausted)),/Invalid inventory integer/);
 }
});

test('restoration continues exactly, rejects replay and persists optional owner authorization',()=>{
 const inv=setup([graphite(),oxygen(.063996),water(10,20)]);
 const first=request(inv,{requestedExtentMol:1,thermalParticipants:[participant(3,25)]});
 const r=inv.transformCarbonCoupled(first);
 assert.equal(r.nextAccount.receivedJ,184410);
 rollback(inv,()=>inv.transformCarbonCoupled(first),/Stale/);
 const snap=JSON.parse(JSON.stringify(inv.snapshot())),copy=PhysicalInventory.restore(snap);
 assert.deepEqual(copy.snapshot(),inv.snapshot());
 const a=inv.transformCarbonCoupled(request(inv)),b=copy.transformCarbonCoupled(request(copy));
 assert.deepEqual(a,b);assert.deepEqual(inv.snapshot(),copy.snapshot());
 assert.equal(inv.get(3).temperatureC,30);assert.equal(inv.snapshot().referenceChemistry.receivedJ,368820);
 assert.deepEqual(a.retiredIds,[1,2]);
 verify(snap,inv.snapshot(),a);indexes(inv);indexes(copy);
 assert.throws(()=>PhysicalInventory.restore({...snap,referenceChemistry:{...snap.referenceChemistry,thermalOwnerId:'body-water:2'}}));
});

test('legacy reference-only path and ordinary thermal contact retain their original behavior',()=>{
 const inv=setup([graphite(),oxygen(),water(),water(10,20)]);
 const before=inv.snapshot();
 const r=inv.transformCarbon(legacy(inv));
 assert.equal(r.referenceHeatReceivedJ,393510);assert.equal(inv.get(3),before.samples[2]);
 assert.equal(Object.hasOwn(r,'energyBudget'),false);
 const account=inv.snapshot().referenceChemistry;
 inv.transact(inv.revision,[{kind:'heat',a:3,b:4,contact:{conductanceWPerK:100,tickDurationSeconds:10}}]);
 assert.ok(inv.get(3).temperatureC<25&&inv.get(4).temperatureC>20);
 assert.deepEqual(inv.snapshot().referenceChemistry,account);
 indexes(inv);
 const {thermalOwnerId,...old}=config;
 const oldInv=setup(undefined,old);
 const restored=PhysicalInventory.restore(JSON.parse(JSON.stringify(oldInv.snapshot())));
 assert.deepEqual(restored.snapshot(),oldInv.snapshot());
 assert.equal(Object.hasOwn(restored.snapshot().referenceChemistry,'thermalOwnerId'),false);
});

test('unrepresentable reaction and account changes fail closed',()=>{
 const huge=setup([graphite(1e20),oxygen(),water()]);
 rollback(huge,()=>huge.transformCarbonCoupled(request(huge)));
 const inv=setup(undefined,{...config,capacityJ:1e25});
 const stressed=PhysicalInventory.restore({...inv.snapshot(),revision:1,
  referenceChemistry:{...inv.snapshot().referenceChemistry,receivedJ:1e24}});
 rollback(stressed,()=>stressed.transformCarbonCoupled(request(stressed)),/resolution|budget|capacity/);
});
