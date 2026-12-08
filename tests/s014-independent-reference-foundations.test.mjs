import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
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
