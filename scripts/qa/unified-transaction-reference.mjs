// Test-only independent ledger for fabricated, narrow 25 C reference fixtures.
// NOT a candidate planner, inventory adapter, commit API or authority.
import assert from 'node:assert/strict';
export const Q=976562500n, MAX=2n**50n, S=342297000000n, W=18015000000n;
const maxId=Number.MAX_SAFE_INTEGER;
const reference='calorimetric-reference-candidate-v1';
const nat=(x,label)=>{assert.ok(typeof x==='bigint'&&x>=0n,label);return x;};
const id=x=>assert.ok(Number.isSafeInteger(x)&&x>0,'identity');
const min=(a,b)=>a<b?a:b;
const positive=x=>{nat(x,'mass');assert.ok(x>0n&&x<=MAX,'mass domain');};
const roles=agent=>({crystal:'digestive-food:'+agent,solvent:'metabolism-digestive-solvent:'+agent,
 product:'metabolism-digestive-solution:'+agent,body:'body-water:'+agent,absorbed:'metabolism-absorbed-nutrients:'+agent,waste:'waste-water:'+agent});
function components(x){
 if(x.kind==='binary'){
  positive(x.waterNg);positive(x.sucroseNg);positive(x.waterNg+x.sucroseNg);
  assert.equal(x.reference,reference);assert.equal(x.temperatureC,25);assert.equal(x.pressurePa,100000);
  assert.equal(x.phase,'liquid');assert.equal(Object.hasOwn(x,'massNg'),false,'composite must not have separately counted mass');
  assert.equal(Object.hasOwn(x,'materialId'),false,'composite not a pure material');
  assert.ok(x.sucroseNg*1000000000000n<=2n*S*x.waterNg,'candidate molality');
  return {water:x.waterNg,sucrose:x.sucroseNg};
 }
 assert.equal(x.kind,'pure');positive(x.massNg);
 assert.ok(['water','sucrose'].includes(x.materialId),'unsupported scope');
 assert.equal(x.phase,x.materialId==='water'?'liquid':'solid');
 assert.ok(Number.isFinite(x.temperatureC)&&x.temperatureC>=25&&x.temperatureC<=30,'temperature domain');
 return {water:x.materialId==='water'?x.massNg:0n,sucrose:x.materialId==='sucrose'?x.massNg:0n};
}
export function ledger(snapshot,agent){
 const r=roles(agent),ids=new Set(),owners=new Map();
 let water=0n,sucrose=0n,body=0n,free=0n,bound=0n,absorbed=0n,crystal=0n,dissolved=0n;
 id(snapshot.nextSampleId);assert.ok(Number.isSafeInteger(snapshot.revision)&&snapshot.revision>=0);
 let last=0;
 for(const x of snapshot.samples){
  id(x.sampleId);assert.ok(x.sampleId>last&&x.sampleId<snapshot.nextSampleId&&!ids.has(x.sampleId),'ordered unique live IDs');last=x.sampleId;ids.add(x.sampleId);
  assert.ok(typeof x.ownerId==='string'&&x.ownerId.length>0);
  const c=components(x);water+=c.water;sucrose+=c.sucrose;
  const indexed=owners.get(x.ownerId)??[];indexed.push(x.sampleId);owners.set(x.ownerId,indexed);
  if(x.ownerId===r.crystal){assert.equal(x.kind,'pure');assert.equal(x.materialId,'sucrose');assert.equal(x.massNg%Q,0n);assert.equal(x.temperatureC,25);crystal+=c.sucrose;}
  if(x.ownerId===r.body||x.ownerId===r.absorbed||x.ownerId===r.solvent||x.ownerId===r.waste){
   assert.equal(x.kind,'pure');assert.equal(x.materialId,'water');if(x.ownerId===r.body){assert.equal(x.massNg%Q,0n);body+=c.water;}
   if(x.ownerId===r.absorbed)absorbed+=c.water;
   if(x.ownerId===r.solvent)free+=c.water;
  }
  if(x.kind==='binary'){assert.equal(x.ownerId,r.product);bound+=c.water;dissolved+=c.sucrose;}
  if(x.ownerId===r.product)assert.equal(x.kind,'binary');
 }
 // Exact atom-mole numerator over common denominator S*W. Molecular water
 // distinct from elemental hydrogen/oxygen already in carbohydrate.
 return {water,sucrose,total:water+sucrose,atoms:{C:12n*sucrose*W,H:22n*sucrose*W+2n*water*S,O:11n*sucrose*W+water*S},
  body,free,bound,absorbed,crystal,dissolved,retainedWater:body+free+bound+absorbed,
  combinedDigestive:crystal+free+bound+dissolved,productMass:bound+dissolved,retainedFood:crystal+dissolved,
  ownerIndex:Object.fromEntries([...owners].sort(([a],[b])=>a<b?-1:a>b?1:0))};
}
export function referenceHeat(crystalNg,waterNg){
 positive(crystalNg);positive(waterNg);
 assert.ok(crystalNg*1000000000000n<=2n*S*waterNg,'candidate molality');
 const n=Number(crystalNg)/Number(S),m=n/(Number(waterNg)/1e12);
 return {n,m,referenceJ:n*5850,excessJ:n*(563.2*m-29.50*m*m),demandJ:n*(5850+563.2*m-29.50*m*m)};
}
// Classify fixture prerequisites only; no selection, proposed successor or
// execution. Reasons are independent expected categories, not production errors.
export function rejectionReasons(before,request,policy){
 const {agentId,crystalId,solventId,donorId,aliquotNg,expectedRevision,lifecycle}=request;
 const r=roles(agentId),l=ledger(before,agentId),find=id=>before.samples.find(x=>x.sampleId===id);
 const a=find(crystalId),w=find(solventId),h=find(donorId),out=[];
 if(lifecycle!==before.lifecycle)out.push('lifecycle');
 if(expectedRevision!==before.revision)out.push('stale-revision');
 if(new Set([crystalId,solventId,donorId]).size!==3)out.push('alias');
 if(!a||a.kind!=='pure'||a.ownerId!==r.crystal||a.materialId!=='sucrose')out.push('crystal-ownership');
 if(!w||w.kind!=='pure'||w.ownerId!==r.solvent||w.materialId!=='water')out.push('solvent-ownership');
 if(!h||h.kind!=='pure'||h.ownerId!==policy.donorOwner||h.materialId!=='water'||[r.body,r.solvent,r.absorbed,r.waste].includes(h.ownerId))out.push('heat-ownership');
 if(typeof aliquotNg!=='bigint'||aliquotNg<=0n||aliquotNg%Q!==0n||!a||typeof a.massNg!=='bigint'||aliquotNg>a.massNg)out.push('crystal-extent');
 if(a?.temperatureC!==25||w?.temperatureC!==25||policy.reference!==reference||policy.pressurePa!==100000)out.push('endpoint');
 if(before.nextSampleId>=maxId||before.revision>=maxId)out.push('allocator-or-revision-exhaustion');
 if(l.retainedWater>policy.totalWaterCap||l.combinedDigestive>policy.combinedCap||l.crystal>policy.crystalCap||l.free>policy.freeCap||l.productMass>policy.productCap||l.body>policy.bodyCap||l.absorbed>policy.absorbedCap)out.push('existing-capacity');
 if(w?.kind==='pure'&&w.materialId==='water'&&typeof aliquotNg==='bigint'&&aliquotNg>0n){
  if(aliquotNg*1000000000000n>2n*S*w.massNg)out.push('insufficient-solvent');
  else if(h?.kind==='pure'&&h.materialId==='water'){
   const d=referenceHeat(aliquotNg,w.massNg).demandJ;
   if(Number(h.massNg)/1e12*4182*(h.temperatureC-25)<d)out.push('insufficient-heat');
  }
  if(l.free-w.massNg<policy.freeReserve)out.push('free-solvent-reserve');
  if(l.productMass+w.massNg+aliquotNg>policy.productCap||w.massNg+aliquotNg>MAX)out.push('product-capacity');
 }
 return out;
}
export function verifyFabricatedEndpoint(before,after,q,policy){
 assert.deepEqual(rejectionReasons(before,q,policy),[]);
 const a=ledger(before,q.agentId),b=ledger(after,q.agentId),r=roles(q.agentId);
 const x=before.samples.find(s=>s.sampleId===q.crystalId),w=before.samples.find(s=>s.sampleId===q.solventId),h=before.samples.find(s=>s.sampleId===q.donorId);
 const newId=before.nextSampleId,product=after.samples.find(s=>s.sampleId===newId),donor=after.samples.find(s=>s.sampleId===h.sampleId);
 assert.equal(after.lifecycle,before.lifecycle);assert.equal(after.revision,before.revision+1);assert.equal(after.nextSampleId,newId+1);
 assert.deepEqual(product,{kind:'binary',sampleId:newId,ownerId:r.product,phase:'liquid',reference,temperatureC:25,pressurePa:100000,
  waterNg:w.massNg,sucroseNg:q.aliquotNg,lineage:{crystalId:x.sampleId,solventId:w.sampleId,donorId:h.sampleId,formedAtRevision:after.revision}});
 assert.ok(donor.temperatureC<h.temperatureC&&donor.temperatureC>=25);
 assert.deepEqual(donor,{...h,temperatureC:donor.temperatureC});
 const remainder=x.massNg-q.aliquotNg;
 const unaffected=before.samples.filter(s=>![x.sampleId,w.sampleId,h.sampleId].includes(s.sampleId));
 const expected=[...unaffected,...(remainder?[{...x,massNg:remainder}]:[]),donor,product].sort((a,b)=>a.sampleId-b.sampleId);
 assert.deepEqual(after.samples,expected,'identity, owner and lineage reconstruction');
 for(const key of ['water','sucrose','total','atoms','retainedWater','combinedDigestive','retainedFood'])assert.deepEqual(b[key],a[key],key);
 assert.equal(b.crystal,a.crystal-q.aliquotNg);assert.equal(b.free,a.free-w.massNg);
 assert.equal(b.bound,a.bound+w.massNg);assert.equal(b.dissolved,a.dissolved+q.aliquotNg);
 assert.equal(b.body,a.body);assert.equal(b.absorbed,a.absorbed);
 assert.ok(b.free>=policy.freeReserve&&b.productMass<=policy.productCap);
 const heat=referenceHeat(q.aliquotNg,w.massNg),actual=Number(h.massNg)/1e12*4182*(h.temperatureC-donor.temperatureC);
 assert.ok(actual>0);assert.ok(Math.abs(actual-heat.demandJ)<=64*Number.EPSILON*Math.max(actual,heat.demandJ),'movement-scale energy discrepancy');
 return {before:a,after:b,heat,actualLossJ:actual,residualJ:actual-heat.demandJ};
}
