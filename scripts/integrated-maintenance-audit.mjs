// Test-only synchronous observer. No production hooks, no planner calls.
import assert from 'node:assert/strict';
import {WasteMaintenance} from '../.sim-test/inventory/maintenance/index.js';
import {verifyMaintenanceBoundary} from '../.sim-test/inventory/maintenance/verify.js';
import {captureNutrition,auditFeedingBoundary,auditNutritionDrink,auditNutritionTurnover,auditNutritionTime} from '../.sim-test/diagnostics/nutrition-audit.js';
import {stepWorld} from '../.sim-test/world.js';
import {thermalContacts} from '../.sim-test/environment/index.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';

export function registry(w){
 const c=w.consumption.snapshot(),owners=new Map();
 const put=(id,role)=>{const roles=owners.get(id)??[];if(role!=='other'&&roles.includes('other'))roles.splice(roles.indexOf('other'),1);
  if(!roles.includes(role)&&(role!=='other'||!roles.length))roles.push(role);owners.set(id,roles);};
 put('hub:'+w.hub.id,'other');
 for(const d of w.deposits)put('deposit:'+d.id,'other');
 for(const s of w.structures)put('structure:'+s.id,'other');
 for(const a of w.agents)put('agent:'+a.id,'other');
 for(const id of c.sourceOwners)put(id,'potable-source');
 for(const f of c.nutrition?.sources??[])put(f.sourceOwnerId,'food-source');
 for(const b of c.bodies)put(b.reservoirOwnerId,'body-water');
 for(const b of c.nutrition?.individuals??[])put(b.digestiveOwnerId,'digestive-food');
 for(const id of c.waterTurnover.wasteOwners)put(id,'waste-water');
 return {owners:[...owners].map(([ownerId,roles])=>({ownerId,roles}))};
}
export const eligibleFromSnapshot=(inv,registered,protectedIds,threshold)=>{
 const excluded=new Set(protectedIds);
 return [...registered].sort().filter(owner=>{
  const rows=inv.samples.filter(s=>s.ownerId===owner&&!excluded.has(s.sampleId));
  assert.ok(rows.every(s=>s.materialId==='water'&&s.phase==='liquid'));
  return rows.length>=threshold&&rows.some((s,i)=>rows.slice(0,i).some(t=>s.temperatureC===t.temperatureC));
 });
};
const sorted=rows=>[...rows].sort((a,b)=>a.sampleId-b.sampleId);
const clone=x=>JSON.parse(JSON.stringify(x));
const close=(x,y)=>assert.ok(Math.abs(x-y)<=Math.max(8*Number.MIN_VALUE,16*Number.EPSILON*Math.max(Math.abs(x),Math.abs(y))));
function requireLegacySnapshot(inv){
 assert.ok(inv&&inv.version===1&&Array.isArray(inv.samples)&&inv.referenceChemistry===undefined,
  'Integrated maintenance audit requires legacy version-1 six-material inventory');
 const materials=new Set(['wood','stone','water','charcoal','ash','sucrose']);
 for(const s of inv.samples)assert.ok(materials.has(s.materialId)&&s.kind===undefined,'Unsupported material/solution in integrated maintenance scope');
}
export function totals(inv){
 requireLegacySnapshot(inv);
 const mass={};let energy=0,correction=0;
 for(const s of inv.samples){mass[s.materialId]=(mass[s.materialId]??0)+s.massKg;
  const y=sensibleEnergyJ(s)-correction,t=energy+y;correction=(t-energy)-y;energy=t;}
 return {mass,energy};
}
const nonthermal=({temperatureC,...x})=>x;
// Reconstruct exact split/transfer/combine transitions from actual operation order.
// Heat transactions currently contain one contact; verify independent energy and
// all immutable fields, use observed temperatures, not a duplicate heat solver.
export function reconcileTransaction(before,after,ops,r){
 requireLegacySnapshot(before);requireLegacySnapshot(after);
 assert.equal(after.revision,before.revision+1);assert.equal(r.revision,after.revision);
 const map=new Map(before.samples.map(s=>[s.sampleId,s])),created=[],retired=[];
 const live=id=>{const s=map.get(id);assert.ok(s,'nonlive source '+id);return s;};
 let cursor=before.nextSampleId;
 const alloc=s=>{const id=cursor++;assert.ok(!map.has(id));map.set(id,{...s,sampleId:id});created.push(id);};
 if(ops.some(o=>o.kind==='heat')){
  // Production thermal scheduler submits a single contact per transaction.
  assert.equal(ops.length,1);const {a,b}=ops[0],x=live(a),y=live(b);
  const u=after.samples.find(s=>s.sampleId===a),v=after.samples.find(s=>s.sampleId===b);
  assert.deepEqual(nonthermal(u),nonthermal(x));assert.deepEqual(nonthermal(v),nonthermal(y));
  assert.ok(!x.ownerId.startsWith('waste-water:')&&!y.ownerId.startsWith('waste-water:'));
  close(sensibleEnergyJ(x)+sensibleEnergyJ(y),sensibleEnergyJ(u)+sensibleEnergyJ(v));
  map.set(a,u);map.set(b,v);assert.equal(r.heat.length,1);
  assert.deepEqual([r.heat[0].a,r.heat[0].b],[a,b]);
 }else{
  assert.deepEqual(r.heat,[]);
  for(const o of ops){
   if(o.kind==='split'){
    const s=live(o.sampleId);assert.ok(o.massKg>0&&o.massKg<s.massKg);
    map.set(s.sampleId,{...s,massKg:s.massKg-o.massKg});alloc({...s,massKg:o.massKg});
   }else if(o.kind==='transfer'){
    const s=live(o.sampleId);assert.equal(s.ownerId,o.fromOwnerId);assert.notEqual(o.fromOwnerId,o.toOwnerId);
    map.set(s.sampleId,{...s,ownerId:o.toOwnerId});
   }else if(o.kind==='combine'){
    const a=live(o.a),b=live(o.b);assert.notEqual(o.a,o.b);
    assert.ok(a.ownerId.startsWith('waste-water:'));assert.equal(a.ownerId,b.ownerId);
    for(const k of ['materialId','phase','temperatureC'])assert.equal(a[k],b[k]);
    map.delete(o.a);map.delete(o.b);retired.push(o.a,o.b);alloc({...a,massKg:a.massKg+b.massKg});
   }else throw Error('Unsupported operation in integrated maintenance scope');
  }
 }
 assert.deepEqual(r.createdIds,created);assert.deepEqual(r.retiredIds,retired);
 assert.equal(after.nextSampleId,cursor);assert.deepEqual(after.samples,sorted(map.values()));
 return {created,retired};
}
// Replay the finite captured transaction journal without invoking the inventory
// authority. Heat outputs were observed at commit, not inferred from history.
export function replayJournal(initial,transactions){
 requireLegacySnapshot(initial);
 let current=initial;
 for(const t of transactions){
  assert.equal(t.rev,current.revision);if(t.failed)continue;
  const map=new Map(current.samples.map(s=>[s.sampleId,s]));let cursor=current.nextSampleId;
  const get=id=>{const s=map.get(id);assert.ok(s);return s;};
  const allocate=s=>{map.set(cursor,{...s,sampleId:cursor});cursor++;};
  for(const o of t.ops){
   if(o.kind==='split'){const s=get(o.sampleId);map.set(s.sampleId,{...s,massKg:s.massKg-o.massKg});allocate({...s,massKg:o.massKg});}
   else if(o.kind==='transfer'){const s=get(o.sampleId);assert.equal(s.ownerId,o.fromOwnerId);map.set(s.sampleId,{...s,ownerId:o.toOwnerId});}
   else if(o.kind==='combine'){const a=get(o.a),b=get(o.b);map.delete(o.a);map.delete(o.b);allocate({...a,massKg:a.massKg+b.massKg});}
   else if(o.kind==='heat'){for(const id of [o.a,o.b]){const s=t.heatOutputs.find(v=>v.sampleId===id);assert.ok(s);map.set(id,s);}}
   else throw Error('Unsupported journal operation');
  }
  const next={...current,revision:current.revision+1,nextSampleId:cursor,samples:sorted(map.values())};
  reconcileTransaction(current,next,t.ops,t.receipt);current=next;
 }
 return current;
}
export function auditCompletedWorld(w,ticks,{failSecondBatch=false,protectAtTick2=false}={}){
 assert.ok(!w.digestiveSolvent,'Legacy maintenance audit excludes digestive solvent provisioning');
 assert.equal(w.tick,0);assert.ok(w.wasteMaintenance&&w.waterTurnover&&w.physicalInventory&&w.consumption);
 const inv=w.physicalInventory,c=w.consumption,cfg=w.wasteMaintenance;
 const initial=inv.snapshot(),start=totals(initial),archive=[],transactions=[],calls=[],phases=[];
 const retired=new Set(),historical=new Set();
 const originalTx=inv.transact,originalRun=WasteMaintenance.prototype.run,originalAppend=w.history.append;
 let active=null,attempts=0,maxErrorJ=0,checks=0,skipped=0,expectedFailure=false;
 const current=()=>({inventory:inv.snapshot(),consumption:c.snapshot(),cursor:w.wasteMaintenanceState.cursor});
 const auditors={drink:auditNutritionDrink,feed:auditFeedingBoundary,advanceWaterTurnover:auditNutritionTurnover};
 const methods=[...Object.keys(auditors),'advanceIndividual'];
 const originals=Object.fromEntries(methods.map(k=>[k,c[k]]));
 const restore=()=>{for(const k of methods)delete c[k];delete inv.transact;delete w.history.append;WasteMaintenance.prototype.run=originalRun;};
 // Each actual transaction is linked to its enclosing actual authority call
 // and the previous revision. Observer retains a finite-run journal, not
 // production history. No call to a production planner.
 inv.transact=function(rev,ops){
  const before=inv.snapshot();assert.equal(rev,before.revision);
  const combine=ops.some(o=>o.kind==='combine');
  if(combine){assert.equal(w.enhancedTick.phase,'maintenance');attempts++;}
  let r;
  try{if(combine&&failSecondBatch&&attempts===2)throw new RangeError('audit injected second combine rejection');
   r=originalTx.call(this,rev,ops);
  }catch(e){assert.deepEqual(inv.snapshot(),before);
   transactions.push({tick:w.tick,phase:w.enhancedTick.phase,call:active,rev,ops:clone(ops),failed:true});throw e;}
  const after=inv.snapshot(),result=reconcileTransaction(before,after,ops,r);
  for(const id of result.created)assert.ok(!retired.has(id),'retired ID reused');
  for(const id of result.retired)retired.add(id);
  transactions.push({tick:w.tick,phase:w.enhancedTick.phase,call:active,rev,ops:clone(ops),receipt:r,
   // Actual heat outputs are necessary for replay without re-solving physics.
   ...(r.heat.length?{heatOutputs:after.samples.filter(s=>r.heat.some(h=>h.a===s.sampleId||h.b===s.sampleId))}:{})});
  return r;
 };
 for(const k of methods)c[k]=function(...args){
  const id=k==='advanceIndividual'?args[0]:args[0].agentId;
  const phase=k==='advanceIndividual'?'biology':k==='advanceWaterTurnover'?'turnover':'action';
  assert.equal(w.enhancedTick.phase,phase);assert.equal(w.enhancedTick.agentId,id);
  assert.equal(active,null);const reg=registry(w),before=captureNutrition(inv,c,reg);
  const index=calls.length,txStart=transactions.length;active=index;
  let r=null,error;
  try{r=originals[k].apply(c,args);}catch(e){error=e;}finally{active=null;}
  const after=captureNutrition(inv,c,reg);
  if(k==='advanceIndividual'){assert.ifError(error);auditNutritionTime(before,after,reg,...args);}
  else {
   const v=auditors[k](before,after,reg,args[0],r);
   maxErrorJ=Math.max(maxErrorJ,Math.abs(v.energyErrorJ??0));
   if(r)for(const m of r.movements)historical.add(m.transferredSampleId);
  }
  calls.push({tick:w.tick,id,kind:k,request:clone(args),receipt:r,failed:!!error,txStart,txEnd:transactions.length,
   revisionBefore:before.inventory.revision,revisionAfter:after.inventory.revision});
  if(error)throw error;return r;
 };
 WasteMaintenance.prototype.run=function(q){
  assert.equal(w.enhancedTick.phase,'maintenance');assert.equal(w.enhancedTick.completedTick,w.tick);
  assert.equal(w.tick%cfg.cadenceTicks,0);assert.equal(w.enhancedTick.agentId,null);
  const before=current(),ids=before.consumption.waterTurnover.wasteOwners;
  assert.deepEqual(ids,[...w.agents.map(a=>'waste-water:'+a.id)].sort());
  assert.ok(before.consumption.waterTurnover.individuals.every(x=>x.throughMs===w.tick*w.waterTurnover.tickDurationMs));
  assert.ok(w.agents.every(a=>a.lastOutcome?.tick===w.tick&&!a.adaptiveState?.pending&&!a.recoveryState?.pending));
  assert.deepEqual(q.protectedSampleIds,w.wasteMaintenanceState.protectedSampleIds);
  assert.deepEqual(q.eligibleOwners,eligibleFromSnapshot(before.inventory,ids,q.protectedSampleIds,cfg.minFragmentsPerOwner));
  assert.ok(q.eligibleOwners.length>0);for(const k of ['maxOwners','maxPairs','maxPairsPerOwner'])assert.equal(q[k],cfg[k]);
  assert.deepEqual(q.boundary,{phase:'ready',tick:w.tick,completedTick:w.tick,expectedInventoryRevision:inv.revision});
  if(w.thermal)for(const edge of thermalContacts(w))assert.ok(!ids.includes(edge.ownerId)&&!ids.includes(inv.get(edge.a)?.ownerId)&&!ids.includes(inv.get(edge.b)?.ownerId));
  const txStart=transactions.length,r=originalRun.call(this,q),after=current();
  const v=verifyMaintenanceBoundary(before,after,q,r);
  maxErrorJ=Math.max(maxErrorJ,Math.abs(v.energyErrorJ));
  const actual=transactions.slice(txStart);
  assert.deepEqual(actual.filter(t=>!t.failed).flatMap(t=>t.receipt.retiredIds),r.retiredIds);
  assert.deepEqual(actual.filter(t=>!t.failed).flatMap(t=>t.receipt.createdIds),r.createdIds);
  assert.equal(actual.filter(t=>t.failed).length,Number(r.status==='failed'||r.status==='partial-failure'));
  phases.push({tick:w.tick,request:clone(q),receipt:r,txStart,txEnd:transactions.length});
  return r;
 };
 w.history.append=function(input){
  const r=originalAppend.call(this,input);assert.equal(r.eventId,(archive.at(-1)?.eventId??0)+1);
  archive.push(r);return r;
 };
 try{
  // Fresh worlds may publish bootstrap events.
  archive.push(...w.history.query());
  for(let i=1;i<=ticks;i++){
   const phaseStart=phases.length,callStart=calls.length,eventStart=archive.length;
   const protectedBefore=w.wasteMaintenanceState.protectedSampleIds.map(id=>inv.get(id));
   try{stepWorld(w);}catch(e){if(!failSecondBatch||!/Waste maintenance failed: partial-failure/.test(String(e)))throw e;expectedFailure=true;}
   assert.equal(w.tick,i);assert.equal(w.enhancedTick.completedTick,i);
   const tickCalls=calls.slice(callStart);
   for(const a of w.agents){
    const rows=tickCalls.filter(x=>x.id===a.id),ks=rows.map(x=>x.kind);
    assert.deepEqual(ks.slice(-2),['advanceWaterTurnover','advanceIndividual']);
    assert.ok(ks.length<=3);if(ks.length===3)assert.ok(['feed','drink'].includes(ks[0]));
    assert.equal(c.getWaterTurnover(a.id).throughMs,i*w.waterTurnover.tickDurationMs);
   }
   const phase=phases.slice(phaseStart),events=archive.slice(eventStart),maintenance=events.filter(e=>e.kind==='inventory.waste_maintenance');
   for(const x of tickCalls.filter(x=>x.receipt&&x.kind!=='advanceIndividual')){
    const kind={drink:'biology.drunk',feed:'biology.fed',advanceWaterTurnover:'biology.water_lost'}[x.kind];
    const matching=events.filter(e=>e.kind===kind&&e.actorId===x.id);
    if(x.receipt.massKg>0){assert.equal(matching.length,1);assert.deepEqual(matching[0].details.movements,x.receipt.movements);
     assert.equal(matching[0].details.inventoryRevision,x.receipt.inventoryRevision);}
    else assert.equal(matching.length,0);
   }
   if(i%cfg.cadenceTicks===0){
    checks++;assert.equal(w.wasteMaintenanceState.lastCheckedTick,i);
    if(!phase.length){skipped++;assert.deepEqual(eligibleFromSnapshot(inv.snapshot(),c.snapshot().waterTurnover.wasteOwners,
     w.wasteMaintenanceState.protectedSampleIds,cfg.minFragmentsPerOwner),[]);}
   }else assert.equal(phase.length,0);
   assert.ok(phase.length<=1);
   if(phase.length){
    const r=phase[0].receipt;assert.equal(w.wasteMaintenanceState.lastReceipt,r);
    assert.equal(maintenance.length,1);const d=maintenance[0].details;
    for(const k of ['status','revisionBefore','revisionAfter','combinations','retiredIds','createdIds','cursorBefore','cursorAfter','attempts'])
     assert.deepEqual(d[k],r[k]);
    assert.ok(events.filter(e=>e.kind.startsWith('biology.')).every(e=>e.eventId<maintenance[0].eventId));
   }else assert.equal(maintenance.length,0);
   for(const s of protectedBefore)assert.deepEqual(inv.get(s.sampleId),s);
   const end=totals(inv.snapshot());assert.deepEqual(end.mass,start.mass);
   const err=Math.abs(end.energy-start.energy);assert.ok(err<=1e-12*start.energy);maxErrorJ=Math.max(maxErrorJ,err);
   assert.deepEqual(w.history.query(),archive.slice(-w.history.capacity));
   if(expectedFailure){assert.equal(w.enhancedTick.phase,'failed');assert.equal(w.enhancedTick.failure.phase,'maintenance');break;}
   assert.equal(w.enhancedTick.phase,'ready');
   if(protectAtTick2&&i===2){const sample=inv.snapshot().samples.find(s=>s.ownerId.startsWith('waste-water:'));assert.ok(sample);protectAtTick2(w,[sample.sampleId]);}
  }
 }finally{restore();}
 assert.equal(expectedFailure,failSecondBatch);
 const end=inv.snapshot(),reconstructed=replayJournal(initial,transactions);
 assert.deepEqual(reconstructed,end);
 assert.equal(end.revision,initial.revision+transactions.filter(t=>!t.failed).length);
 const created=transactions.filter(t=>!t.failed).flatMap(t=>t.receipt.createdIds),dead=transactions.filter(t=>!t.failed).flatMap(t=>t.receipt.retiredIds);
 assert.equal(end.nextSampleId,initial.nextSampleId+created.length);
 assert.equal(end.samples.length,initial.samples.length+created.length-dead.length);
 // Retained historical records describe real past transfers, not live handles.
 const historicalRetired=[...historical].filter(id=>retired.has(id));
 for(const id of historicalRetired)assert.equal(inv.get(id),undefined);
 return {checks,skipped,phases,transactions,calls,archive,historicalRetired,maxErrorJ,expectedFailure,initial,final:end,reconstructed};
}
