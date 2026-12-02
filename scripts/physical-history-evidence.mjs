// Checkpoint / evidence storage experiment. Reuses the merged independent
// audit, not a replacement production authority or World restore API.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption} from '../.sim-test/biology/consumption/index.js';
import {WasteMaintenance} from '../.sim-test/inventory/maintenance/index.js';
import {EventLedger} from '../.sim-test/history/events.js';
import {captureNutrition} from '../.sim-test/diagnostics/nutrition-audit.js';
import {auditCompletedWorld,registry,replayJournal,totals} from './integrated-maintenance-audit.mjs';
import {buildStream,openStream,digest,bytes} from './physical-history-chunks.mjs';
const names=['events','transactions','calls','phases'];
const copy=x=>JSON.parse(JSON.stringify(x));
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const equal=(a,b)=>assert.deepEqual(a,b);
const time=fn=>{const t=performance.now(),value=fn();return {value,ms:performance.now()-t};};

// Reject incompatible authority modes before any observer, tick or restore.
export function assertHistoryScope(inventory,consumption){
 const i=inventory.snapshot(),c=consumption.snapshot();
 totals(i);
 assert.equal(c.version,1,'unsupported consumption version');
 assert.equal(c.solventProvisioning,undefined,'unsupported digestive solvent provisioning/scheduling history');
 assert.equal(c.inventoryRevision,i.revision,'unpaired authorities');
 return {inventory:i,consumption:c};
}
export function checkpoint(w,streamId,positions){
 const pair=assertHistoryScope(w.physicalInventory,w.consumption);
 assert.ok(w.enhancedTick.phase==='ready'||w.enhancedTick.phase==='failed');
 assert.equal(w.enhancedTick.completedTick,w.tick);
 const history=w.history.snapshot();
 assert.equal(history.nextEventId-1,positions.events);
 const c={version:1,streamId,tick:w.tick,phase:w.enhancedTick.phase,positions:copy(positions),
  ...pair,registry:registry(w),
  maintenance:copy(w.wasteMaintenanceState),maintenanceConfig:copy(w.wasteMaintenance),
  history:{capacity:history.capacity,nextEventId:history.nextEventId,retainedHash:digest(history.events)},
  ...(w.enhancedTick.failure?{failure:copy(w.enhancedTick.failure)}:{})};
 return {state:copy(c),hash:digest(c)};
}
export function captureEvidence(w,ticks,streamId,options={}){
 assertHistoryScope(w.physicalInventory,w.consumption);
 const zero={events:w.history.snapshot().nextEventId-1,transactions:0,calls:0,phases:0};
 const start=checkpoint(w,streamId,zero);
 const r=auditCompletedWorld(w,ticks,options);
 const records={events:r.archive,transactions:r.transactions,calls:r.calls,phases:r.phases};
 const positions=Object.fromEntries(names.map(k=>[k,records[k].length]));
 return {start,end:checkpoint(w,streamId,positions),records,historicalRetired:r.historicalRetired,maxErrorJ:r.maxErrorJ};
}
export function restoreCheckpoint(cp,events){
 assert.equal(cp.hash,digest(cp.state),'checkpoint integrity');
 const s=cp.state;assert.equal(s.version,1);assert.ok(typeof s.streamId==='string'&&s.streamId.length);
 assert.ok(safe(s.tick)&&['ready','failed'].includes(s.phase));
 for(const k of names)assert.ok(safe(s.positions[k]));
 assert.equal(s.history.nextEventId,s.positions.events+1);
 assert.ok(events.length>=s.positions.events,'missing history prefix');
 const retained=events.slice(Math.max(0,s.positions.events-s.history.capacity),s.positions.events);
 assert.ok(retained.every(e=>e.tick<=s.tick));
 assert.equal(digest(retained),s.history.retainedHash,'checkpoint history evidence');
 const ledger=EventLedger.fromSnapshot({version:1,capacity:s.history.capacity,nextEventId:s.history.nextEventId,events:retained});
 equal(ledger.query(),retained);
 totals(s.inventory);assert.equal(s.consumption.version,1);
 assert.equal(s.consumption.solventProvisioning,undefined,'unsupported digestive solvent provisioning/scheduling history');
 assert.equal(s.consumption.inventoryRevision,s.inventory.revision);
 // Legacy inventory + consumption restore is authoritative and detached.
 const inventory=PhysicalInventory.restore(s.inventory),consumption=PhysicalConsumption.restore(inventory,s.consumption);
 equal(inventory.snapshot(),s.inventory);equal(consumption.snapshot(),s.consumption);
 captureNutrition(inventory,consumption,s.registry);
 const cursor=s.maintenance.cursor;
 assert.ok(cursor.lastTick===null||cursor.lastTick<=s.tick);
 // Never offer continuation of failed World; only restore standalone pair
 // for forensic inspection. A ready cursor can be restored independently.
 const scheduler=s.phase==='ready'?WasteMaintenance.restore({inventory,consumption,trustedPairedAuthority:true},cursor):null;
 if(scheduler)equal(scheduler.snapshot(),cursor);
 return {inventory,consumption,ledger,scheduler,restartableWorld:false};
}
// Validate journal cross references against actual transaction order,
// consumption receipts and published maintenance evidence. The prior
// adjacent observer verifies all physical/physiology boundaries at capture.
export function verifyReferences(records,initialRevision=records.transactions[0]?.rev??0){
 const {events,transactions,calls,phases}=records;
 let rev=initialRevision,failures=0;
 const revisions=[rev],retired=new Set(),created=new Set();
 for(const t of transactions){
  assert.equal(t.rev,rev);
  if(t.failed){failures++;assert.equal(t.phase,'maintenance');}
  else {rev++;for(const id of t.receipt.createdIds){assert.ok(!created.has(id)&&!retired.has(id));created.add(id);}
   for(const id of t.receipt.retiredIds){assert.ok(!retired.has(id));retired.add(id);}}
  revisions.push(rev);
 }
 let last=0;const linked=new Set(),usedEvents=new Set();
 for(let i=0;i<calls.length;i++){
  const c=calls[i];assert.ok(c.txStart>=last&&c.txEnd<=transactions.length);last=c.txEnd;
  assert.equal(c.revisionBefore,revisions[c.txStart]);assert.equal(c.revisionAfter,revisions[c.txEnd]);
  for(let j=c.txStart;j<c.txEnd;j++){const t=transactions[j];assert.equal(t.call,i);assert.equal(t.tick,c.tick);linked.add(j);}
  const kind={drink:'biology.drunk',feed:'biology.fed',advanceWaterTurnover:'biology.water_lost'}[c.kind];
  if(kind&&c.receipt?.massKg>0){
   const found=events.filter(e=>e.tick===c.tick&&e.actorId===c.id&&e.kind===kind&&e.details.inventoryRevision===c.receipt.inventoryRevision);
   assert.equal(found.length,1);equal(found[0].details.movements,c.receipt.movements);
   assert.ok(!usedEvents.has(found[0].eventId));usedEvents.add(found[0].eventId);
  }
 }
 for(let j=0;j<transactions.length;j++)if(transactions[j].call!==null)assert.ok(linked.has(j),'orphan call transaction');
 let previousPhaseEnd=0,phaseFailures=0;
 const phaseTransactions=new Set();
 for(const p of phases){
  const r=p.receipt;assert.ok(p.txStart>=previousPhaseEnd&&p.txEnd<=transactions.length);
  previousPhaseEnd=p.txEnd;
  assert.equal(r.revisionBefore,revisions[p.txStart]);assert.equal(r.revisionAfter,revisions[p.txEnd]);
  const ts=transactions.slice(p.txStart,p.txEnd);
  assert.ok(ts.every(t=>t.tick===p.tick&&t.phase==='maintenance'&&t.call===null&&t.ops.every(o=>o.kind==='combine')));
  for(let j=p.txStart;j<p.txEnd;j++)phaseTransactions.add(j);
  equal(ts.filter(t=>!t.failed).flatMap(t=>t.receipt.createdIds),r.createdIds);
  equal(ts.filter(t=>!t.failed).flatMap(t=>t.receipt.retiredIds),r.retiredIds);
  const bad=ts.filter(t=>t.failed).length;phaseFailures+=bad;
  assert.equal(bad,Number(['failed','partial-failure'].includes(r.status)));
  if(bad)assert.ok(ts.at(-1).failed&&p.txEnd===transactions.length);
  const pub=events.filter(e=>e.tick===p.tick&&e.kind==='inventory.waste_maintenance');
  assert.equal(pub.length,Number(r.combinations>0||bad>0));
  if(pub.length){for(const k of ['status','revisionBefore','revisionAfter','combinations','retiredIds','createdIds','cursorBefore','cursorAfter','attempts'])equal(pub[0].details[k],r[k]);
   assert.ok(!usedEvents.has(pub[0].eventId));usedEvents.add(pub[0].eventId);}
 }
 assert.equal(phaseFailures,failures);
 for(let j=0;j<transactions.length;j++)if(transactions[j].phase==='maintenance')assert.ok(phaseTransactions.has(j));
 for(const e of events)if(['biology.drunk','biology.fed','biology.water_lost','inventory.waste_maintenance'].includes(e.kind))
  assert.ok(usedEvents.has(e.eventId),'unlinked physical publication');
 const historical=events.filter(e=>e.kind==='biology.water_lost'||e.kind==='biology.drunk'||e.kind==='biology.fed')
  .flatMap(e=>e.details.movements.map(m=>m.transferredSampleId)).filter(id=>retired.has(id));
 return {failures,retired:[...retired],historicalRetired:[...new Set(historical)],revision:rev};
}
export function buildEvidence(captured,settings){
 const {start,end,records,midpoint=null}=captured,id=start.state.streamId;
 const streams={},roots={};let encodeMs=0,compressionMs=0;
 for(const k of names){const r=buildStream(id,k,records[k],settings);streams[k]=r.archive;roots[k]=r.root;encodeMs+=r.encodeMs;compressionMs+=r.compressionMs;}
 const manifest={version:1,streamId:id,start:start.hash,end:end.hash,midpoint:midpoint?.hash??null,roots};
 const archive={manifest,start,end,midpoint,streams};
 return {archive,root:digest(manifest),encodeMs,compressionMs,bytes:bytes(archive)};
}
export function openEvidence(archive,root){
 const {midpoint}=archive;
 const m=archive.manifest;assert.equal(digest(m),root,'evidence manifest integrity');
 assert.equal(m.version,1);equal(Object.keys(m.roots).sort(),[...names].sort());
 assert.equal(archive.start.hash,m.start);assert.equal(archive.end.hash,m.end);assert.equal(midpoint?.hash??null,m.midpoint);
 const records={};let decompressionMs=0,decodeMs=0;
 for(const k of names){
  const stream=archive.streams[k];assert.equal(stream.manifest.streamId,m.streamId);assert.equal(stream.manifest.stream,k);
  const r=openStream(stream,m.roots[k]);records[k]=r.rows;decompressionMs+=r.decompressionMs;decodeMs+=r.decodeMs;
 }
 const a=archive.start.state,b=archive.end.state;assert.equal(a.streamId,m.streamId);assert.equal(b.streamId,m.streamId);
 assert.ok(a.phase==='ready'&&a.tick===0&&b.tick>=a.tick);
 for(const k of names){assert.equal(b.positions[k],records[k].length);if(k!=='events')assert.equal(a.positions[k],0);}
 const restored=time(()=>[restoreCheckpoint(archive.start,records.events),restoreCheckpoint(archive.end,records.events)]);
 const ref=time(()=>verifyReferences(records,a.inventory.revision));assert.equal(ref.value.revision,b.inventory.revision);
 assert.equal(b.phase==='failed',ref.value.failures>0);
 const reconstruction=time(()=>replayJournal(restored.value[0].inventory.snapshot(),records.transactions));
 equal(reconstruction.value,b.inventory);
 for(const id of ref.value.retired)assert.equal(restored.value[1].inventory.get(id),undefined);
 const initial=totals(a.inventory),final=totals(reconstruction.value);equal(initial.mass,final.mass);
 const energyErrorJ=Math.abs(final.energy-initial.energy);assert.ok(energyErrorJ<=1e-12*initial.energy);
 let midpointResult=null;
 if(midpoint){
  const p=midpoint.state;assert.equal(p.streamId,m.streamId);assert.ok(p.tick>=a.tick&&p.tick<=b.tick&&p.phase==='ready');
  for(const k of names)assert.ok(p.positions[k]>=a.positions[k]&&p.positions[k]<=b.positions[k]&&
   records[k].slice(0,p.positions[k]).every(r=>r.tick<=p.tick)&&records[k].slice(p.positions[k]).every(r=>r.tick>p.tick),'checkpoint splits completed tick');
  const prefix=replayJournal(a.inventory,records.transactions.slice(0,p.positions.transactions));equal(prefix,p.inventory);
  const paired=restoreCheckpoint(midpoint,records.events);
  const suffix=time(()=>replayJournal(paired.inventory.snapshot(),records.transactions.slice(p.positions.transactions)));
  equal(suffix.value,b.inventory);midpointResult={tick:p.tick,revision:p.inventory.revision,suffixMs:suffix.ms,digest:digest(suffix.value)};
 }
 return {records,reconstructed:reconstruction.value,reference:ref.value,energyErrorJ,restoreMs:restored.ms,
  referenceMs:ref.ms,reconstructionMs:reconstruction.ms,decompressionMs,decodeMs,midpoint:midpointResult};
}
