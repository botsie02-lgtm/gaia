// Independent finite-run synchronous observer. No production planner or World mutation.
import assert from 'node:assert/strict';
const isAssertion=e=>e?.code==='ERR_ASSERTION'||e?.name==='AssertionError';
import {stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {WasteMaintenance} from '../.sim-test/inventory/maintenance/index.js';
import {verifyMaintenanceBoundary} from '../.sim-test/inventory/maintenance/verify.js';
import {reconcileTransaction,replayJournal,eligibleFromSnapshot} from './integrated-maintenance-audit.mjs';

const Q=976562500n, D=3600000000000n;
const min=(...n)=>n.reduce((a,b)=>a<b?a:b),max=(a,b)=>a>b?a:b;
const clone=x=>JSON.parse(JSON.stringify(x));
const ordered=rows=>[...rows].sort((a,b)=>a.sampleId-b.sampleId);
const close=(a,b)=>assert.ok(Math.abs(a-b)<=1e-12*Math.max(1,Math.abs(a),Math.abs(b)),a+' != '+b);
export function massNg(s){const n=Math.round(s.massKg*1e12);assert.ok(Number.isSafeInteger(n)&&n>0&&n/1e12===s.massKg,'noncanonical fixture mass');return BigInt(n);}
const grid=s=>{const n=massNg(s);assert.equal(n%Q,0n);return n/Q;};
const rows=(s,o)=>s.samples.filter(x=>x.ownerId===o);
const sum=(s,o)=>rows(s,o).reduce((a,x)=>a+massNg(x),0n);
const byId=(a,id)=>{const v=a.find(x=>x.agentId===id);assert.ok(v);return v;};
const owners=id=>({body:'body-water:'+id,food:'digestive-food:'+id,digestive:'metabolism-digestive-solvent:'+id,absorbed:'metabolism-absorbed-nutrients:'+id,waste:'waste-water:'+id});
const totals=s=>{const m={};for(const x of s.samples)m[x.materialId]=(m[x.materialId]??0n)+massNg(x);return Object.fromEntries(Object.entries(m).sort().map(([k,v])=>[k,String(v)]));};
function waterEnergy(s){let e=0,c=0;for(const x of s.samples.filter(x=>x.materialId==='water')){assert.equal(x.phase,'liquid');const y=x.massKg*4182*(x.temperatureC+273.15)-c,t=e+y;c=(t-e)-y;e=t;}return e;}
function verifyMass(a,b){assert.deepEqual(totals(a),totals(b));close(waterEnergy(a),waterEnergy(b));}
export function capture(inv,c,priorIds=[],extraOwners=[]){
 const inventory=inv.snapshot(),consumption=c.snapshot();
 assert.equal(inventory.version,1);assert.equal(inventory.referenceChemistry,undefined);
 assert.equal(consumption.inventoryRevision,inventory.revision);
 assert.equal(inv.revision,inventory.revision);assert.equal(inv.nextSampleId,inventory.nextSampleId);
 const groups=new Map(),live=new Map();
 for(const s of inventory.samples){assert.ok(!live.has(s.sampleId)&&s.sampleId<inventory.nextSampleId);live.set(s.sampleId,s);const a=groups.get(s.ownerId)??[];a.push(s);groups.set(s.ownerId,a);}
 const registered=[...consumption.sourceOwners,...consumption.nutrition.sources.map(x=>x.sourceOwnerId),
  ...consumption.bodies.flatMap(x=>Object.values(owners(x.agentId))),...extraOwners];
 const ownerViews=[...new Set([...groups.keys(),...registered])].sort().map(ownerId=>{
  const actual=inv.forOwner(ownerId);assert.deepEqual(actual,groups.get(ownerId)??[]);return {ownerId,samples:actual};});
 const queries=[...new Set([...live.keys(),...priorIds,inventory.nextSampleId])].sort((a,b)=>a-b).map(sampleId=>{
  const actual=inv.get(sampleId);assert.equal(actual,live.get(sampleId));return {sampleId,sample:actual??null};});
 return {inventory,consumption,ownerViews,queries};
}
function balance(s,id){
 const o=owners(id);
 for(const k of ['body','digestive','absorbed','waste'])for(const x of rows(s,o[k])){assert.equal(x.materialId,'water');assert.equal(x.phase,'liquid');grid(x);}
 for(const x of rows(s,o.food)){assert.equal(x.materialId,'sucrose');assert.equal(x.phase,'solid');grid(x);}
 const b=sum(s,o.body),d=sum(s,o.digestive),a=sum(s,o.absorbed);
 return {bodyNg:Number(b),digestiveNg:Number(d),absorbedNg:Number(a),totalNg:Number(b+d+a)};
}
function selections(s,owner,budget,limit=Infinity,material=null){
 const out=[];let left=budget;
 for(const x of rows(s,owner)){if(left===0n||out.length===limit)break;if(material&&x.materialId!==material)continue;const n=min(left,grid(x));out.push({sampleId:x.sampleId,massKg:Number(n)/1024});left-=n;}
 return out;
}
function replace(a,id,value){return a.map(x=>x.agentId===id?value:x);}
// Independently reconstruct demand from actual food and water, never planner.
export function expectedProvision(before,policy,id,startMs,endMs){
 const {inventory:s,consumption:c}=before,o=owners(id),reg=byId(c.solventProvisioning.individuals,id),turn=byId(c.waterTurnover.individuals,id),b=balance(s,id);
 assert.equal(reg.throughMs,startMs);assert.equal(turn.throughMs,endMs);assert.ok(endMs>startMs);
 assert.equal(b.bodyNg%Number(Q),0);assert.ok(b.totalNg<=reg.totalWaterCapacityNg&&b.digestiveNg<=reg.digestiveCapacityNg&&b.absorbedNg<=reg.absorbedCapacityNg);
 for(const k of ['totalWaterCapacityNg','digestiveCapacityNg','absorbedCapacityNg','rateNgPerHour'])assert.equal(reg[k],policy[k]);
 const target=min(sum(s,o.food)*BigInt(policy.solventToFoodPermille)/1000n,BigInt(policy.maxTargetNg),BigInt(reg.digestiveCapacityNg));
 const reserve=BigInt(Math.max(policy.bodyReserveQuanta,turn.carryNumerator?1:0));
 const bounds={demand:max(0n,target-BigInt(b.digestiveNg))/Q,destination:(BigInt(reg.digestiveCapacityNg)-BigInt(b.digestiveNg))/Q,
  body:max(0n,BigInt(b.bodyNg)/Q-reserve),rate:BigInt(reg.rateNgPerHour)*BigInt(endMs-startMs)/(3600000n*Q)};
 const chosen=selections(s,o.body,min(...Object.values(bounds)),policy.maxSelections);
 return {request:{kind:'provision-digestive-solvent',agentId:id,startMs,endMs,expectedInventoryRevision:s.revision,selections:chosen},
  targetNg:String(target),reserveQuanta:Number(reserve),carryNumerator:turn.carryNumerator,bounds:Object.fromEntries(Object.entries(bounds).map(([k,v])=>[k,String(v)]))};
}
function transfer(before,after,source,destination,selected,receipt,material){
 const s=before.inventory,expected=new Map(s.samples.map(x=>[x.sampleId,x])),moves=[],created=[];let next=s.nextSampleId,ng=0n;
 for(const q of selected){const x=expected.get(q.sampleId);assert.ok(x&&x.ownerId===source&&x.materialId===material);
  const remaining=x.massKg-q.massKg;assert.ok(remaining>=0);const id=remaining?next++:x.sampleId;
  if(remaining){expected.set(x.sampleId,{...x,massKg:remaining});created.push(id);}
  expected.set(id,{...x,sampleId:id,ownerId:destination,massKg:q.massKg});
  moves.push(receipt.kind==='provision-digestive-solvent'?{...q,transferredSampleId:id,beforeMassKg:x.massKg,remainingMassKg:remaining,temperatureC:x.temperatureC}:{sourceSampleId:q.sampleId,transferredSampleId:id,massKg:q.massKg});ng+=massNg(q);
 }
 assert.deepEqual(receipt.movements,moves);assert.equal(receipt.massKg,Number(ng)/1e12);
 assert.equal(after.inventory.revision,s.revision+(ng?1:0));assert.equal(receipt.inventoryRevision,after.inventory.revision);
 assert.equal(after.inventory.nextSampleId,next);assert.deepEqual(after.inventory.samples,ordered(expected.values()));
 if('inventoryReceipt' in receipt)assert.deepEqual(receipt.inventoryReceipt,ng?{revision:after.inventory.revision,createdIds:created,retiredIds:[],heat:[]}:null);
 verifyMass(s,after.inventory);return ng;
}
export function verifyProvision(before,after,q,r,policy){
 const id=q.agentId,o=owners(id),e=expectedProvision(before,policy,id,q.startMs,q.endMs),b=before.consumption;
 assert.deepEqual(q,e.request);
 assert.equal(r.kind,q.kind);assert.equal(r.agentId,id);assert.equal(r.startMs,q.startMs);assert.equal(r.endMs,q.endMs);
 assert.equal(r.sourceOwnerId,o.body);assert.equal(r.destinationOwnerId,o.digestive);assert.equal(r.materialId,'water');assert.equal(r.phase,'liquid');
 const moved=transfer(before,after,o.body,o.digestive,q.selections,r,'water');
 assert.equal(r.massNg,Number(moved));assert.equal(r.status,moved?'committed':'no-op');
 assert.deepEqual(r.after,balance(after.inventory,id));assert.equal(r.after.totalNg,balance(before.inventory,id).totalNg);
 assert.equal(r.after.absorbedNg,0);
 assert.deepEqual(after.consumption,{...b,inventoryRevision:after.inventory.revision,solventProvisioning:{...b.solventProvisioning,
  individuals:replace(b.solventProvisioning.individuals,id,{...byId(b.solventProvisioning.individuals,id),throughMs:q.endMs})}});
 return {...e,massNg:Number(moved),revision:after.inventory.revision};
}
function verifyTurnover(before,after,q,r){
 const id=q.agentId,o=owners(id),b=before.consumption,t=byId(b.waterTurnover.individuals,id),available=sum(before.inventory,o.body)/Q;
 assert.equal(q.startMs,t.throughMs);assert.equal(q.expectedInventoryRevision,before.inventory.revision);
 const demand=BigInt(t.carryNumerator)+BigInt(t.lossMilligramsPerHour)*BigInt(q.endMs-q.startMs)*1024n,moved=min(available,demand/D);
 const carry=available===moved?0:Number(demand%D);
 assert.equal(r.bodyOwnerId,o.body);assert.equal(r.wasteOwnerId,o.waste);assert.equal(r.agentId,id);
 assert.equal(r.startMs,q.startMs);assert.equal(r.endMs,q.endMs);assert.equal(r.carryNumerator,carry);assert.equal(r.limitedByAvailableWater,demand>available*D);
 transfer(before,after,o.body,o.waste,selections(before.inventory,o.body,moved),r,'water');
 assert.equal(r.bodyMassKgAfter,Number(sum(after.inventory,o.body))/1e12);assert.equal(r.wasteMassKgAfter,Number(sum(after.inventory,o.waste))/1e12);
 assert.deepEqual(after.consumption,{...b,inventoryRevision:after.inventory.revision,waterTurnover:{...b.waterTurnover,
  individuals:replace(b.waterTurnover.individuals,id,{...t,throughMs:q.endMs,carryNumerator:carry})}});
 return {movedNg:String(moved*Q),carry,limited:r.limitedByAvailableWater};
}
// Classify rejection from actual holdings and authoritative registration,
 // not from the error message alone. World supplies the normal valid requests.
function actionConstraints(before,q,k){
 const {inventory:s,consumption:c}=before,id=q.agentId,o=owners(id),body=byId(c.bodies,id),nutrition=byId(c.nutrition.individuals,id),drink=k==='drink';
 const need=massNg({massKg:q.massKg}),source=s.samples.filter(x=>x.ownerId===q.sourceOwnerId&&x.materialId===(drink?'water':'sucrose')&&x.phase===(drink?'liquid':'solid')).reduce((a,x)=>a+massNg(x),0n);
 const held=drink?BigInt(balance(s,id).bodyNg):sum(s,o.food),cap=BigInt(Math.round((drink?body.config.capacityKg:nutrition.capacityKg)*1e12));
 const aggregate=drink?BigInt(byId(c.solventProvisioning.individuals,id).totalWaterCapacityNg-balance(s,id).totalNg):null;
 const reasons=[];
 if(source<need)reasons.push('source-shortage');
 if(cap-held<need)reasons.push('compartment-capacity');
 if(aggregate!==null&&aggregate<need)reasons.push('aggregate-capacity');
 return {sourceNg:String(source),doseNg:String(need),reasons};
}
function verifyAction(before,after,q,r,k){
 const id=q.agentId,o=owners(id),b=before.consumption,body=byId(b.bodies,id),nutrition=byId(b.nutrition.individuals,id),drink=k==='drink';
 const source=q.sourceOwnerId,destination=drink?o.body:o.food,material=drink?'water':'sucrose';
 assert.ok(drink?b.sourceOwners.includes(source):b.nutrition.sources.some(x=>x.sourceOwnerId===source));
 assert.equal(q.expectedInventoryRevision,before.inventory.revision);assert.equal(q.sequence,(drink?body.lastSequence:nutrition.lastFeedingSequence)+1);
 const dose=massNg({massKg:q.massKg});assert.equal(dose%Q,0n);assert.deepEqual(actionConstraints(before,q,k).reasons,[]);
 assert.equal(transfer(before,after,source,destination,selections(before.inventory,source,dose/Q,Infinity,material),r,material),dose);
 const need=drink?'thirst':'hunger',relief=Math.min(1,q.massKg*(drink?body.config.thirstReliefPerKg:nutrition.hungerReliefPerKg));
 const physiology={...body.physiology,[need]:Math.max(0,body.physiology[need]-relief)};
 assert.equal(r.mappedRelief,relief);assert.deepEqual(r.physiology,physiology);if(!drink)assert.equal(r.metabolicEnergyCreditedJ,0);
 const expected={...b,inventoryRevision:after.inventory.revision,bodies:replace(b.bodies,id,{...body,physiology,...(drink?{lastSequence:q.sequence}:{})}),
  nutrition:{...b.nutrition,individuals:drink?b.nutrition.individuals:replace(b.nutrition.individuals,id,{...nutrition,lastFeedingSequence:q.sequence})}};
 assert.deepEqual(after.consumption,expected);
}
function verifyTime(before,after,id,duration,activity,cfg){
 assert.deepEqual(after.inventory,before.inventory);
 const b=before.consumption,body=byId(b.bodies,id),a=body.physiology,h=duration/3600;
 // Integrate threshold exceedance over an independently partitioned linear/clamped path.
 const clamp=x=>Math.min(1,Math.max(0,x));const fatigue=activity.status==='succeeded'&&activity.kind==='rest'?-cfg.restRecoveryPerHour:
  cfg.awakeFatiguePerHour+(activity.status==='succeeded'&&activity.kind==='exertion'?cfg.exertionFatiguePerHour*activity.intensity:0);
 const delta={hunger:h*cfg.hungerPerHour,thirst:h*cfg.thirstPerHour,fatigue:h*fatigue},p={...a};let damage=0;
 for(const k of ['hunger','thirst','fatigue']){
  const d=delta[k],start=a[k],threshold=cfg[k].threshold;
  p[k]=clamp(start+d);const points=[0,1,...(d===0?[]:[(0-start)/d,(1-start)/d,(threshold-start)/d].filter(x=>x>0&&x<1))].sort((x,y)=>x-y);
  const excess=t=>Math.max(0,clamp(start+d*t)-threshold);let area=0;
  for(let i=1;i<points.length;i++)area+=(points[i]-points[i-1])*(excess(points[i])+excess(points[i-1]))/2;
  damage+=h*cfg[k].damagePerHour*area;
 }
 p.condition=clamp(a.condition-damage);
 const actual=byId(after.consumption.bodies,id).physiology;
 for(const k of ['hunger','thirst','fatigue','condition'])close(p[k],actual[k]);
 assert.deepEqual(after.consumption,{...b,bodies:replace(b.bodies,id,{...body,physiology:actual})});
}
export function auditWorldSolvent(w,ticks,{failure=null,protectAfterFirst=false}={}){
 assert.ok(w.digestiveSolvent&&w.physicalInventory&&w.consumption&&w.waterTurnover&&w.enhancedTick.phase==='ready');
 const inv=w.physicalInventory,c=w.consumption,initial=capture(inv,c),txs=[],calls=[],events=[],maintenance=[],retired=new Set(),historical=new Set(),ids=w.agents.map(a=>a.id).sort((a,b)=>a-b);
 const initialTotals=totals(initial.inventory),initialEnergy=waterEnergy(initial.inventory),policy=w.digestiveSolvent;
 const methods=['drink','feed','advanceWaterTurnover','provisionDigestiveSolvent','advanceIndividual'];
 const original=Object.fromEntries(methods.map(k=>[k,c[k]])),tx=inv.transact,append=w.history.append,run=WasteMaintenance.prototype.run;
 let active=null,failedTx=0,combineAttempts=0,attemptedFailure=false,maxWaterErrorJ=0,expectedError=null,unexpectedObserverError=null;
 const actionOutcomes={},opportunities={water:0,food:0,both:0},agentActions=new Map(ids.map(id=>[id,{drink:0,feed:0,provision:0}]));
 const faultEvidence=[];const guard=fn=>function(...args){try{return fn.apply(this,args);}catch(e){if(isAssertion(e))unexpectedObserverError??=e;throw e;}};
 const read=()=>capture(inv,c,[...retired],initial.ownerViews.map(x=>x.ownerId));
 // During an inventory commit the authority's cursor/physiology has not
 // yet advanced. Inspect the raw inventory here; paired snapshots at calls.
 inv.transact=guard(function(rev,ops){
  const before=inv.snapshot();assert.equal(rev,before.revision);
  const combine=ops.some(o=>o.kind==='combine');
  if(combine){assert.equal(w.enhancedTick.phase,'maintenance');combineAttempts++;}
  if(w.enhancedTick.phase==='action')assert.ok(w.agents.every(a=>a.observation?.tick===w.tick&&a.decision));
  const fault=(failure==='maintenance'&&combine&&combineAttempts===2)||(failure==='later-transaction'&&active?.kind==='provisionDigestiveSolvent'&&active.id===ids[1]);
  let r;try{
   // Real staged rejection after legitimate operations: append a transfer
   // of a nonexistent ID, not an observer-only thrown exception.
   if(fault){attemptedFailure=true;r=tx.call(this,rev,[...ops,{kind:'transfer',sampleId:Number.MAX_SAFE_INTEGER,fromOwnerId:'absent',toOwnerId:'absent2'}]);}
   else r=tx.call(this,rev,ops);
  }catch(e){
   if(!fault){unexpectedObserverError??=e;throw e;}
   assert.ok(e instanceof RangeError&&!isAssertion(e),'expected actual inventory RangeError');assert.equal(e.message,'Unknown or retired sample ID: '+Number.MAX_SAFE_INTEGER);
   assert.deepEqual(inv.snapshot(),before);for(const s of before.samples)assert.equal(inv.get(s.sampleId),s);
   expectedError=e;faultEvidence.push({kind:failure,name:e.name,message:e.message,revision:before.revision,cursor:before.nextSampleId,stagedOperations:ops.length});
   failedTx++;txs.push({rev,ops:clone(ops),failed:true});throw e;
  }
  assert.ok(!fault,'fault unexpectedly committed');
  const after=inv.snapshot(),v=reconcileTransaction(before,after,ops,r);verifyMass(before,after);
  for(const id of v.created)assert.ok(!retired.has(id));for(const id of v.retired){retired.add(id);assert.equal(inv.get(id),undefined);}
  txs.push({rev,ops:clone(ops),receipt:r,...(r.heat.length?{heatOutputs:after.samples.filter(s=>r.heat.some(h=>h.a===s.sampleId||h.b===s.sampleId))}:{})});return r;
 });
 for(const k of methods)c[k]=guard(function(...args){
  const q=args[0],id=k==='advanceIndividual'?q:q.agentId,phase=k==='advanceIndividual'?'biology':k==='advanceWaterTurnover'?'turnover':k==='provisionDigestiveSolvent'?'provisioning':'action';
  assert.equal(w.enhancedTick.phase,phase);assert.equal(w.enhancedTick.agentId,id);assert.equal(active,null);
  assert.ok(w.agents.every(a=>a.observation?.tick===w.tick&&a.decision));
  const before=read(),agent=w.agents.find(a=>a.id===id),energy=agent.energy;
  if(k==='advanceWaterTurnover'){
   const a=balance(before.inventory,id),body=byId(before.consumption.bodies,id),food=byId(before.consumption.nutrition.individuals,id),reg=byId(before.consumption.solventProvisioning.individuals,id);
   const waterKnown=agent.observation.waterSources.some(x=>x.availableKg>=w.drinking.doseKg),foodKnown=agent.observation.foodSources.some(x=>x.availableKg>=w.feeding.doseKg);
   const water=waterKnown&&Math.min(body.config.capacityKg-a.bodyNg/1e12,(reg.totalWaterCapacityNg-a.totalNg)/1e12)>=w.drinking.doseKg;
   const canFood=foodKnown&&food.capacityKg-Number(sum(before.inventory,owners(id).food))/1e12>=w.feeding.doseKg;
   opportunities.water+=Number(water);opportunities.food+=Number(canFood);opportunities.both+=Number(water&&canFood);
  }
  const ms=w.waterTurnover.tickDurationMs;
  if(k==='advanceWaterTurnover'||k==='provisionDigestiveSolvent'){assert.equal(q.startMs,(w.tick-1)*ms);assert.equal(q.endMs,w.tick*ms);}
  if(k==='provisionDigestiveSolvent'){
   assert.throws(()=>executeAgentAction(w,agent,{kind:'idle'}),/protected World stage/);
   const b=balance(before.inventory,id),body=byId(before.consumption.bodies,id),reg=byId(before.consumption.solventProvisioning.individuals,id);
   assert.equal(individualDrinking(w,agent).freeCapacityKg,Math.min(body.config.capacityKg-b.bodyNg/1e12,Math.floor((reg.totalWaterCapacityNg-b.totalNg)/Number(Q))/1024));
   assert.deepEqual(q,expectedProvision(before,policy,id,q.startMs,q.endMs).request);
  }
  if(k==='advanceIndividual'){assert.equal(args[1],w.tickDurationSeconds);assert.equal(byId(before.consumption.solventProvisioning.individuals,id).throughMs,w.tick*ms);}
  active={kind:k,id};let r,error;
  try{
   if(failure==='stale'&&k==='provisionDigestiveSolvent'&&id===ids[0]){attemptedFailure=true;r=original[k].call(c,{...q,expectedInventoryRevision:q.expectedInventoryRevision+1});}
   else r=original[k].apply(c,args);
  }catch(e){error=e;}finally{active=null;}
  const after=read();let evidence=null;
  if(error){
   assert.deepEqual(after,before);assert.equal(agent.energy,energy);
   if(isAssertion(error))throw error;
   if(failure==='stale'&&k==='provisionDigestiveSolvent'&&id===ids[0]){
    assert.ok(error instanceof RangeError);assert.equal(error.message,'Stale inventory revision');expectedError=error;
    faultEvidence.push({kind:failure,name:error.name,message:error.message,revision:before.inventory.revision,cursor:before.inventory.nextSampleId});
   }else if(failure==='later-transaction'&&k==='provisionDigestiveSolvent'&&id===ids[1])assert.equal(error,expectedError);
   else if(k==='drink'||k==='feed'){
    assert.ok(error instanceof RangeError);evidence=actionConstraints(before,q,k);assert.ok(evidence.reasons.length,'unexplained consumption rejection: '+error.message);
    const allowed={'source-shortage':k==='drink'?'Insufficient liquid water':'Insufficient food material','compartment-capacity':k==='drink'?'Insufficient body reservoir capacity':'Insufficient digestive reservoir capacity','aggregate-capacity':'Insufficient total retained water capacity'};
    assert.ok(evidence.reasons.some(x=>allowed[x]===error.message),'unexpected consumption rejection: '+error.message);
   }else{unexpectedObserverError??=error;throw error;}
  }
  else if(k==='provisionDigestiveSolvent'){evidence=verifyProvision(before,after,q,r,policy);assert.equal(agent.energy,energy);}
  else if(k==='advanceWaterTurnover')evidence=verifyTurnover(before,after,q,r);
  else if(k==='advanceIndividual')verifyTime(before,after,id,args[1],args[2],args[3]);
  else verifyAction(before,after,q,r,k);
  if(r?.movements)for(const m of r.movements)historical.add(m.transferredSampleId);
  if(!error&&(k==='drink'||k==='feed'))agentActions.get(id)[k]++;
  if(!error&&k==='provisionDigestiveSolvent'&&r.massNg>0)agentActions.get(id).provision++;
  calls.push({tick:w.tick,id,kind:k,failed:!!error,message:error?.message??null,receipt:r??null,evidence,revisionBefore:before.inventory.revision,revisionAfter:after.inventory.revision});
  if(error)throw error;return r;
 });
 w.history.append=guard(function(e){
  if(e.kind==='biology.solvent_provisioned'){
   const a=w.agents.find(a=>a.id===e.actorId),r=a.latestSolventProvisioning;
   assert.ok(r&&r.massNg>0);const last=calls.at(-1);assert.equal(last.kind,'provisionDigestiveSolvent');assert.equal(last.receipt,r);
   for(const k of ['version','status','agentId','startMs','endMs','sourceOwnerId','destinationOwnerId','materialId','phase','massNg','massKg','inventoryRevision','after','movements'])assert.deepEqual(e.details[k],r[k]);
   assert.equal(e.details.inventoryRevisionBefore,last.revisionBefore);
   if(failure==='event'){attemptedFailure=true;expectedError=Error('QA event publication fault');faultEvidence.push({kind:failure,name:expectedError.name,message:expectedError.message,revision:inv.revision,cursor:inv.nextSampleId});throw expectedError;}
  }
  const result=append.call(this,e);assert.equal(result.tick,e.tick);assert.equal(result.kind,e.kind);assert.deepEqual(result.details,e.details);
  assert.equal(w.history.query().at(-1),result);events.push(clone(result));return result;
 });
 WasteMaintenance.prototype.run=guard(function(q){
  assert.equal(w.enhancedTick.phase,'maintenance');assert.equal(w.enhancedTick.completedTick,w.tick);
  assert.ok(w.agents.every(a=>a.lastOutcome?.tick===w.tick&&!a.adaptiveState?.pending&&!a.recoveryState?.pending&&c.getSolventProvisioning(a.id).throughMs===w.tick*w.waterTurnover.tickDurationMs));
  const b=read(),before={...b,cursor:w.wasteMaintenanceState.cursor};
  assert.deepEqual(q.protectedSampleIds,w.wasteMaintenanceState.protectedSampleIds);
  assert.deepEqual(q.eligibleOwners,eligibleFromSnapshot(b.inventory,b.consumption.waterTurnover.wasteOwners,q.protectedSampleIds,w.wasteMaintenance.minFragmentsPerOwner));
  const r=run.call(this,q),a=read(),after={...a,cursor:w.wasteMaintenanceState.cursor};
  if(unexpectedObserverError)throw unexpectedObserverError;
  if(r.status==='failed'||r.status==='partial-failure'){assert.equal(failure,'maintenance');assert.ok(expectedError instanceof RangeError);assert.equal(faultEvidence.length,1);}
  const v=verifyMaintenanceBoundary(before,after,q,r);
  const nonWaste=s=>s.samples.filter(x=>!x.ownerId.startsWith('waste-water:'));
  assert.deepEqual(nonWaste(a.inventory),nonWaste(b.inventory));
  for(const id of q.protectedSampleIds)assert.deepEqual(inv.get(id),b.inventory.samples.find(s=>s.sampleId===id));
  verifyMass(b.inventory,a.inventory);maintenance.push({tick:w.tick,status:r.status,combinations:r.combinations,revisionDelta:v.revisionDelta,retired:r.retiredIds,created:r.createdIds,protected:q.protectedSampleIds});return r;
 });
 let thrown=null;const completed=[];
 try{
  for(let i=0;i<ticks;i++){
   const before=calls.length;
   try{stepWorld(w);}catch(e){thrown=e;break;}
   assert.equal(w.enhancedTick.phase,'ready');
   const trace=calls.slice(before).filter(x=>['advanceWaterTurnover','provisionDigestiveSolvent','advanceIndividual'].includes(x.kind)).map(x=>[x.id,x.kind]);
   assert.deepEqual(trace,ids.flatMap(id=>['advanceWaterTurnover','provisionDigestiveSolvent','advanceIndividual'].map(k=>[id,k])));
   for(const a of w.agents){const k=a.lastOutcome.kind;actionOutcomes[k]=(actionOutcomes[k]??0)+1;assert.equal(a.lastOutcome.solventProvisioning,a.latestSolventProvisioning);assert.equal(a.latestSolventProvisioning.endMs,w.tick*w.waterTurnover.tickDurationMs);}
   const s=read();assert.deepEqual(totals(s.inventory),initialTotals);maxWaterErrorJ=Math.max(maxWaterErrorJ,Math.abs(waterEnergy(s.inventory)-initialEnergy));close(waterEnergy(s.inventory),initialEnergy);
   completed.push(w.tick);
   if(protectAfterFirst&&i===0){const x=s.inventory.samples.find(x=>x.ownerId==='waste-water:'+ids[0]);assert.ok(x);protectAfterFirst(w,[x.sampleId]);}
  }
 }finally{
  for(const k of methods)delete c[k];delete inv.transact;delete w.history.append;WasteMaintenance.prototype.run=run;
 }
 if(unexpectedObserverError)throw unexpectedObserverError;
 if(isAssertion(thrown))throw thrown;
 if(failure){assert.ok(attemptedFailure);assert.ok(thrown);assert.equal(faultEvidence.length,1);
  if(failure==='maintenance'){assert.equal(thrown.message,'Waste maintenance failed: partial-failure');assert.equal(maintenance.at(-1).status,'partial-failure');}
  else assert.equal(thrown,expectedError,'terminal exception must be exact intended injected fault');
  assert.equal(w.enhancedTick.phase,'failed');const b=snapshot(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,w.agents[0],{kind:'idle'}));assert.equal(snapshot(w),b);}
 else assert.ifError(thrown);
 const final=read();assert.deepEqual(totals(final.inventory),initialTotals);verifyMass(initial.inventory,final.inventory);
 const provisionEvents=events.filter(e=>e.kind==='biology.solvent_provisioned'),positives=calls.filter(x=>x.kind==='provisionDigestiveSolvent'&&!x.failed&&x.receipt.massNg>0);
 assert.equal(provisionEvents.length,positives.length-(failure==='event'?1:0));
 for(const [i,e] of provisionEvents.entries()){assert.equal(e.actorId,positives[i].id);assert.equal(e.details.inventoryRevision,positives[i].receipt.inventoryRevision);}
 assert.deepEqual(w.history.query().filter(e=>events.some(x=>x.eventId===e.eventId)),events.slice(-w.history.capacity));
 const replay=replayJournal(initial.inventory,clone(txs));assert.deepEqual(replay,final.inventory);
 const partitions={};for(const x of final.inventory.samples.filter(x=>x.materialId==='water')){const role=x.ownerId.split(':')[0];partitions[role]=(partitions[role]??0n)+massNg(x);}
 const p=calls.filter(x=>x.kind==='provisionDigestiveSolvent'&&!x.failed),successful=k=>calls.filter(x=>x.kind===k&&!x.failed);
 return {initial,final,txs,calls,events,maintenance,report:{ticks:w.tick,completedTick:w.enhancedTick.completedTick,completedObserved:completed.length,
  failure:w.enhancedTick.failure??null,error:thrown?.message??null,faultEvidence,transactions:txs.length,failedTx,revision:final.inventory.revision,cursor:final.inventory.nextSampleId,
  totalNg:initialTotals,waterPartitionNg:Object.fromEntries(Object.entries(partitions).map(([k,v])=>[k,String(v)])),maxWaterErrorJ,
  finalWaterErrorJ:waterEnergy(final.inventory)-initialEnergy,provisionCalls:p.length,positive:p.filter(x=>x.receipt.massNg>0).length,
  provisionedNg:String(p.reduce((n,x)=>n+BigInt(x.receipt.massNg),0n)),carryIntervals:p.filter(x=>x.evidence.carryNumerator>0).length,
  drinkSuccess:successful('drink').length,feedSuccess:successful('feed').length,drinkRejected:calls.filter(x=>x.kind==='drink'&&x.failed).length,
  feedRejected:calls.filter(x=>x.kind==='feed'&&x.failed).length,turnoverLimited:successful('advanceWaterTurnover').filter(x=>x.evidence.limited).length,
  historicalRetired:[...historical].filter(id=>retired.has(id)).length,maintenance,events:events.length,
  actionOutcomes,observedCapacityOpportunitiesAfterAction:opportunities,drinkers:[...agentActions.values()].filter(x=>x.drink>0).length,feeders:[...agentActions.values()].filter(x=>x.feed>0).length,
  provisioningIndividuals:[...agentActions.values()].filter(x=>x.provision>0).length,combinedIndividuals:[...agentActions.values()].filter(x=>x.drink>0&&x.feed>0&&x.provision>0).length,
  rejectedConsumption:calls.filter(x=>x.failed&&['drink','feed'].includes(x.kind)).map(x=>({tick:x.tick,id:x.id,kind:x.kind,error:x.message,...x.evidence})),
  exactResidualNg:Object.fromEntries(Object.keys(initialTotals).map(k=>[k,String(BigInt(totals(final.inventory)[k])-BigInt(initialTotals[k]))]))}};
}
