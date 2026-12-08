import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createWorld,stepWorld,executeAgentAction} from '../.sim-test/world.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {individualFeeding} from '../.sim-test/world-feeding.js';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {capture} from '../scripts/world-digestive-solvent-audit.mjs';
import {Q as massQ,S,W,ledger,rejectionReasons,referenceHeat,verifyFabricatedEndpoint} from '../scripts/qa/unified-transaction-reference.mjs';
import {Q,L,distribution,brier,referenceTrace,progress,classifyTicket,evaluateEvidence} from '../scripts/qa/iccc-reference.mjs';

const reference='calorimetric-reference-candidate-v1';
const pure=(sampleId,ownerId,materialId,massNg,temperatureC=25)=>({kind:'pure',sampleId,ownerId,materialId,massNg,temperatureC,phase:materialId==='water'?'liquid':'solid'});
function fixture(){
 const before={lifecycle:'qa-fabricated-v1',revision:7,nextSampleId:10,samples:[
  pure(1,'digestive-food:1','sucrose',125000000000n),
  pure(2,'metabolism-digestive-solvent:1','water',125000000000n),
  pure(3,'prospective-heat:qa','water',125000000000n,30),
  pure(4,'body-water:1','water',250000000000n),
  pure(5,'metabolism-digestive-solvent:1','water',125000000000n),
  pure(6,'waste-water:1','water',62500000000n),
  pure(8,'deposit:7','water',1000000000000n)]};
 const q={agentId:1,crystalId:1,solventId:2,donorId:3,aliquotNg:31250000000n,expectedRevision:7,lifecycle:before.lifecycle};
 const policy={reference,pressurePa:100000,donorOwner:'prospective-heat:qa',bodyCap:500000000000n,absorbedCap:250000000000n,
  totalWaterCap:500000000000n,combinedCap:375000000000n,crystalCap:125000000000n,freeCap:250000000000n,productCap:200000000000n,freeReserve:125000000000n};
 // Literal fabricated successor, not generated from the oracle.
 const after={lifecycle:before.lifecycle,revision:8,nextSampleId:11,samples:[
  {...before.samples[0],massNg:93750000000n},{...before.samples[2],temperatureC:28.90924493825385},
  ...before.samples.slice(3),{kind:'binary',sampleId:10,ownerId:'metabolism-digestive-lumen:1',phase:'liquid',reference,
   temperatureC:25,pressurePa:100000,waterNg:125000000000n,sucroseNg:31250000000n,lineage:{crystalId:1,solventId:2,donorId:3,formedAtRevision:8}}]};
 return {before,after,q,policy};
}
const printable=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v);
test('QA S014 reference scripts syntax and public sealed holdout metadata',()=>{
 for(const p of ['scripts/qa/unified-transaction-reference.mjs','scripts/qa/iccc-reference.mjs'])execFileSync(process.execPath,['--check',p]);
 const m=JSON.parse(readFileSync(new URL('../docs/qa/ICCC_S014_HOLDOUT_COMMITMENT.json',import.meta.url),'utf8'));
 assert.match(m.manifestSha256,/^[0-9a-f]{64}$/);assert.equal(Buffer.from(m.sealedMasterB64,'base64').length,60);
 assert.equal(m.rows,50);assert.equal(m.distinctSeeds,300);assert.equal(m.families.length,5);assert.equal(m.seeds,undefined);
});
test('QA S014 fabricated binary endpoint exact components, atom numerators, lineage and observed donor loss',()=>{
 const {before,after,q,policy}=fixture(),r=verifyFabricatedEndpoint(before,after,q,policy);
 assert.equal(r.before.retainedWater,500000000000n);assert.equal(r.after.combinedDigestive,375000000000n);
 assert.equal(r.after.retainedFood,125000000000n);assert.equal(r.after.productMass,156250000000n);
 assert.equal(r.before.water,1687500000000n);assert.equal(r.before.sucrose,125000000000n);
 assert.deepEqual(r.before.atoms,{C:12n*125000000000n*W,H:22n*125000000000n*W+2n*1687500000000n*S,O:11n*125000000000n*W+1687500000000n*S});
 assert.ok(Math.abs(r.heat.demandJ-570.1922085278011)<1e-10);
 console.log('GAIA_QA_S014_REFERENCE_PHYSICAL',printable({fabricated:true,waterNg:r.after.water,sucroseNg:r.after.sucrose,retainedWater:r.after.retainedWater,combinedDigestive:r.after.combinedDigestive,productMass:r.after.productMass,heat:r.heat,actualFixtureLossJ:r.actualLossJ,residualJ:r.residualJ}));
});
test('QA S014 precondition rejection vectors, not actual transaction execution',()=>{
 const {before,q,policy}=fixture(),unchanged=structuredClone(before);
 const cases=[
  ['stale-revision',before,{...q,expectedRevision:6},policy],
  ['lifecycle',before,{...q,lifecycle:'other'},policy],
  ['alias',before,{...q,donorId:2},policy],
  ['heat-ownership',before,{...q,donorId:4},policy],
  ['solvent-ownership',before,{...q,solventId:8},policy],
  ['insufficient-solvent',before,{...q,aliquotNg:125000000000n},policy],
  ['insufficient-heat',{...before,samples:before.samples.map(x=>x.sampleId===3?{...x,temperatureC:25}:x)},q,policy],
  ['crystal-extent',before,{...q,aliquotNg:massQ+1n},policy],
  ['free-solvent-reserve',before,q,{...policy,freeReserve:125000000001n}],
  ['product-capacity',before,q,{...policy,productCap:156249999999n}],
  ['existing-capacity',before,q,{...policy,totalWaterCap:499999999999n}],
  ['allocator-or-revision-exhaustion',{...before,nextSampleId:Number.MAX_SAFE_INTEGER},q,policy],
  ['endpoint',before,q,{...policy,pressurePa:99999}]
 ];
 for(const [reason,b,req,p] of cases)assert.ok(rejectionReasons(b,req,p).includes(reason),reason);
 assert.deepEqual(before,unchanged);
 // Model boundary is independently rational; at 2 mol/kg, one ng excess fails.
 const exact=referenceHeat(684594000000n,1000000000000n);assert.equal(exact.m,2);assert.throws(()=>referenceHeat(684594000001n,1000000000000n),/molality/);
 console.log('GAIA_QA_S014_REJECTION_VECTORS',JSON.stringify({fabricated:true,cases:cases.map(x=>x[0]),actualTransactions:0}));
});
test('QA S014 balanced corruptions cannot pass actual-endpoint reconstruction',()=>{
 const {before,after,q,policy}=fixture();
 for(const mutate of [
  a=>{a.nextSampleId++},a=>{a.revision++},
  a=>{a.samples[2].ownerId='body-water:2'},
  a=>{a.samples[1].temperatureC=29},
  a=>{a.samples.at(-1).lineage.solventId=5},
  a=>{a.samples.at(-1).massNg=156250000000n},
  a=>{a.samples.at(-1).reference='legacy'},
  a=>{a.samples.at(-1).waterNg-=1n;a.samples[3].massNg+=1n},
 ]){const bad=structuredClone(after);mutate(bad);assert.throws(()=>verifyFabricatedEndpoint(before,bad,q,policy));}
 assert.throws(()=>ledger({...after,samples:[...after.samples,after.samples.at(-1)]},1),/unique/);
});
test('QA S014 independent categorical quantization and Brier exact vectors',()=>{
 assert.deepEqual(distribution([0n,0n,0n]),[342n,341n,341n]);
 assert.deepEqual(distribution([3n,1n]),[683n,341n]);
 assert.deepEqual(distribution([0n,0n,0n,0n]),[256n,256n,256n,256n]);
 assert.deepEqual(brier([512n,512n],0),{numerator:524288n,denominator:2097152n,lossQ:256n});
 assert.equal(brier([Q,0n],1).lossQ,L);
 assert.equal(brier([Q,0n],0).lossQ,0n);
 assert.deepEqual(distribution([2n,0n]),[768n,256n]);assert.deepEqual(brier([768n,256n],1),{numerator:1179648n,denominator:2097152n,lossQ:576n});
 assert.throws(()=>distribution([4097n,0n]));
});
test('QA S014 prequential ordering, censoring, exact signed progress and count saturation',()=>{
 const trace=referenceTrace([0,null,0,1],2);
 assert.deepEqual(trace[0].pre,[0n,0n]);assert.deepEqual(trace[0].post,[1n,0n]);assert.deepEqual(trace[1].counts,[1n,0n]);assert.deepEqual(trace[2].pre,[1n,0n]);
 assert.deepEqual(progress([...Array(8).fill(100n),...Array(8).fill(200n)]),{signedNumerator:-800n,denominator:8n*L,nonnegativeNumerator:0n});
 assert.equal(progress([...Array(8).fill(200n),...Array(8).fill(100n)]).nonnegativeNumerator,800n);
 const s=referenceTrace(Array(4097).fill(0),2).at(-1);
 assert.deepEqual(s.pre,[4096n,0n]);assert.deepEqual(s.post,[2049n,0n]);assert.deepEqual(s.p,distribution(s.pre));
});
test('QA S014 frozen prediction evaluation separates learnable and alternating streams',()=>{
 const loss=(p,ys)=>ys.reduce((n,y)=>n+brier(p,y).lossQ,0n);
 const train=referenceTrace(Array(16).fill(0),2).at(-1).post,p=distribution(train),uniform=[512n,512n];
 const stable=Array(16).fill(0),alternating=Array.from({length:16},(_,i)=>i%2);
 assert.ok(loss(p,stable)<loss(uniform,stable));assert.ok(loss(p,alternating)>loss(uniform,alternating));
 assert.deepEqual(train,[16n,0n]); // evaluation never updates training
 const stableProgress=progress(referenceTrace(stable,2).map(x=>x.loss.lossQ));
 const misleading=progress(referenceTrace(alternating,2).map(x=>x.loss.lossQ));
 console.log('GAIA_QA_S014_REFERENCE_PREDICTION',printable({fabricated:true,stableLossQ:loss(p,stable),uniformStableQ:loss(uniform,stable),alternatingLossQ:loss(p,alternating),uniformAlternatingQ:loss(uniform,alternating),stableProgress,misleading}));
});
test('QA S014 evidence provenance, actual-request mismatch and occlusion censoring',()=>{
 const ctx={owner:4,scope:'A'},ticket={...ctx,family:'source-recheck',sequence:1,tick:6,expectedTick:7,request:'move',endpoint:'p',target:'source',profile:'food-v1',doseQ:128n,originEvidence:'fact-1'},
  actual={...ctx,sequence:1,tick:6,request:'move',actual:'move',status:'committed',endpoint:'p',originEvidence:'fact-1'},
  obs={...ctx,tick:7,target:'source',visible:true,kindIncluded:true,present:true,eligible:true,profile:'food-v1',stockQ:128n};
 assert.equal(classifyTicket(ticket,actual,obs,ctx),0);
 assert.equal(classifyTicket(ticket,actual,{...obs,stockQ:127n},ctx),1);
 assert.equal(classifyTicket(ticket,actual,{...obs,present:false},ctx),2);
 for(const patch of [{visible:false},{present:null},{target:'other'},{kindIncluded:false},{eligible:false},{profile:'other'}])assert.equal(classifyTicket(ticket,actual,{...obs,...patch},ctx),'censored');
 assert.equal(classifyTicket(ticket,{...actual,actual:'rest'},obs,ctx),'censored');
 assert.equal(classifyTicket(ticket,{...actual,sequence:2},obs,ctx),'unmatched');
 assert.equal(classifyTicket(ticket,{...actual,originEvidence:'forged'},obs,ctx),'unmatched');
 assert.equal(classifyTicket(ticket,actual,{...obs,owner:5},ctx),'foreign');
 assert.equal(classifyTicket(ticket,actual,{...obs,scope:'B'},ctx),'foreign');
 const move={...ticket,family:'local-move'};
 assert.equal(classifyTicket(move,actual,null,ctx),0);
 assert.equal(classifyTicket(move,{...actual,status:'rejected',actualExecutor:true},null,ctx),1);
 assert.equal(classifyTicket(move,{...actual,status:'rejected',actualExecutor:false},null,ctx),'censored');
 assert.equal(classifyTicket(move,{...actual,actual:'rest'},null,ctx),'censored');
 const row={...ctx,tick:7,index:0,target:'source',visible:true,value:'absent'};
 assert.deepEqual(evaluateEvidence([row,row,{...row,tick:8},{...row,tick:9,value:'present'}],4,'A'),{accepted:3,novel:2,duplicates:1});
 assert.throws(()=>evaluateEvidence([row,{...row,tick:6}],4,'A'),/out-of-order/);
 assert.throws(()=>evaluateEvidence([row,{...row,owner:5}],4,'A'));
});

test('QA S014 actual current World scarcity versus occupied-capacity positive controls',()=>{
 // Existing World only, no curiosity or formation. Privileged fixture
 // placement and direct actions are explicit, not autonomous learning.
 function setup({stock=1,loss=0,foodCap=.125}={}){
  const hub=createWorld(42).hub;
  const w=createWorld(42,{agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:0,fatigue:0,condition:1}},tickDurationSeconds:3600,eventCapacity:4096,
   drinking:{sources:[{x:hub.x,y:hub.y,massKg:stock,temperatureC:20}],doseKg:.25,bodyCapacityKg:.5,thirstReliefPerKg:1},
   feeding:{sources:[{x:hub.x,y:hub.y,materialId:F.materialId,foodProfileId:F.id,massKg:.5,temperatureC:25}],biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:foodCap,hungerReliefPerKg:1},
   waterTurnover:{lossMilligramsPerHour:loss},digestiveSolvent:{version:1,digestiveCapacityNg:250000000000,absorbedCapacityNg:250000000000,totalWaterCapacityNg:500000000000,
    rateNgPerHour:500000000000,solventToFoodPermille:1000,maxTargetNg:125000000000,bodyReserveQuanta:0,maxSelections:64,fineTransport:false}});
  const agent=[...w.agents].sort((a,b)=>a.id-b.id)[0];return {w,agent};
 }
 const place=({w,agent})=>Object.assign(agent,{x:w.hub.x,y:w.hub.y,energy:100,resting:false});
 const pair=({w})=>({boundary:capture(w.physicalInventory,w.consumption),history:w.history.snapshot()});
 const masses=({w,agent})=>{
  const samples=w.physicalInventory.snapshot().samples;
  const sum=(owner,material)=>samples.filter(x=>x.ownerId===owner&&x.materialId===material).reduce((n,x)=>n+BigInt(x.massKg*1024)*massQ,0n);
  const id=agent.id;
  return {body:sum('body-water:'+id,'water'),digestive:sum('metabolism-digestive-solvent:'+id,'water'),absorbed:sum('metabolism-absorbed-nutrients:'+id,'water'),
   waste:sum('waste-water:'+id,'water'),crystal:sum('digestive-food:'+id,'sucrose'),sourceWater:sum('deposit:'+w.waterSources[0].id,'water'),sourceFood:sum('deposit:'+w.foodSources[0].id,'sucrose')};
 };
 const drink=(z,sequence)=>{place(z);return executeAgentAction(z.w,z.agent,{kind:'drink',targetId:z.w.waterSources[0].id,sequence});};
 const feed=(z,sequence)=>{place(z);return executeAgentAction(z.w,z.agent,{kind:'feed',targetId:z.w.foodSources[0].id,foodProfileId:F.id,sequence});};
 function reject(z,kind,sequence,message){
  const c=z.w.consumption,fn=c[kind];let caught=null,invocations=0;
  place(z);const b=pair(z);
  c[kind]=function(q){invocations++;try{return fn.call(this,q);}catch(e){caught=e;throw e;}};
  try{assert.equal((kind==='drink'?drink:feed)(z,sequence).status,'failed');}finally{delete c[kind];}
  assert.equal(invocations,1);assert.ok(caught instanceof RangeError);assert.equal(caught.message,message);
  assert.deepEqual(pair(z),b);return {message,revision:b.boundary.inventory.revision,...masses(z)};
 }
 const scarce=setup({stock:.25});
 assert.equal(drink(scarce,1).drinking.massKg,.25);assert.equal(masses(scarce).sourceWater,0n);assert.equal(individualDrinking(scarce.w,scarce.agent).freeCapacityKg,.25);
 const sourceRejection=reject(scarce,'drink',2,'Insufficient liquid water');
 const filled=setup();assert.equal(drink(filled,1).drinking.massKg,.25);assert.equal(drink(filled,2).drinking.massKg,.25);assert.equal(feed(filled,1).feeding.massKg,.125);
 stepWorld(filled.w);const f=masses(filled);
 assert.equal(f.body,375000000000n);assert.equal(f.digestive,125000000000n);assert.equal(f.sourceWater,500000000000n);
 assert.equal(individualDrinking(filled.w,filled.agent).freeCapacityKg,0);
 const waterCapacity=reject(filled,'drink',3,'Insufficient body reservoir capacity');
 // At body .375 kg, .25 kg dose exceeds both body and aggregate cap.
 // Use actual 1/8 kg authority request to discriminate aggregate cap alone.
 const {w,agent}=filled,c=w.consumption,inv=w.physicalInventory,before=pair(filled);
 const request={kind:'drink',materialId:'water',phase:'liquid',agentId:agent.id,sourceOwnerId:'deposit:'+w.waterSources[0].id,expectedInventoryRevision:inv.revision,sequence:3,massKg:.125};
 assert.throws(()=>c.drink(request),{name:'RangeError',message:'Insufficient total retained water capacity'});assert.deepEqual(pair(filled),before);
 assert.equal(individualFeeding(w,agent).freeCapacityKg,0);assert.ok(f.sourceFood>=125000000000n);
 const foodCapacity=reject(filled,'feed',2,'Insufficient digestive reservoir capacity');
 const headroom=setup({loss:250000,foodCap:.25});
 assert.equal(drink(headroom,1).drinking.massKg,.25);assert.equal(drink(headroom,2).drinking.massKg,.25);assert.equal(feed(headroom,1).feeding.massKg,.125);
 stepWorld(headroom.w);const h=masses(headroom);
 assert.equal(h.waste,250000000000n);assert.equal(h.body+h.digestive+h.absorbed,250000000000n);
 assert.equal(individualDrinking(headroom.w,headroom.agent).freeCapacityKg,.25);
 assert.equal(drink(headroom,3).drinking.massKg,.25);assert.equal(feed(headroom,2).feeding.massKg,.125);
 const end=masses(headroom);assert.equal(end.body+end.digestive+end.absorbed,500000000000n);
 assert.equal(end.crystal,250000000000n);
 for(const z of [scarce,filled,headroom]){
  const s=z.w.physicalInventory.snapshot().samples;
  const total=material=>s.filter(x=>x.materialId===material).reduce((n,x)=>n+BigInt(x.massKg*1024)*massQ,0n);
  assert.equal(total('water'),BigInt(z.w.drinking.sources[0].massKg*1024)*massQ);
  assert.equal(total('sucrose'),500000000000n);
 }
 console.log('GAIA_QA_S014_ACTUAL_CAPACITY',printable({existingWorld:true,sourceRejection,waterCapacity,aggregateOnly:{message:'Insufficient total retained water capacity',doseNg:125000000000n},foodCapacity,headroomBefore:h,headroomAfter:end,positiveDrinkNg:250000000000n,positiveFeedNg:125000000000n}));
});
