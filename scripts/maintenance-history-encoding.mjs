// Versioned lossless experimental archive encoding. No production changes.
import assert from 'node:assert/strict';
import {gzipSync,gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
const json=x=>JSON.stringify(x),bytes=x=>Buffer.byteLength(json(x));
const copy=x=>JSON.parse(json(x));
const measure=fn=>{const t=performance.now(),value=fn();return {value,ms:performance.now()-t};};
// Collapse duplicated IDs/owner/material/phase and encode exact mass and
// temperature in tuples. Reconstruct original event and compare every field;
// fail closed for new/unrecognized schema, never silently drop information.
export function packMaintenanceEvent(e){
 const d=e.details;
 const p=[1,e.eventId,e.tick,d.status,d.revisionBefore,d.revisionAfter,d.cursorBefore,d.cursorAfter,
  d.attempts.map(a=>[a.ownerId,a.pairBudget,a.status,a.revisionBefore,a.revisionAfter,a.failure,
   a.consolidation? a.consolidation.lineage.map(l=>[l.sourceIds[0],l.sourceIds[1],l.sourceMassKg[0],l.sourceMassKg[1],
    l.resultId,l.resultMassKg,l.temperatureC]):null])];
 assert.deepEqual(unpackMaintenanceEvent(p),copy(e),'unsupported maintenance event schema');
 return p;
}
export function unpackMaintenanceEvent(p){
 const [version,eventId,tick,status,revisionBefore,revisionAfter,cursorBefore,cursorAfter,rows]=p;
 assert.equal(version,1);
 const attempts=rows.map(([ownerId,pairBudget,status,revisionBefore,revisionAfter,failure,lines])=>{
  const lineage=lines?.map(([a,b,m1,m2,resultId,resultMassKg,temperatureC])=>({
   sourceIds:[a,b],sourceMassKg:[m1,m2],resultId,ownerId,materialId:'water',phase:'liquid',temperatureC,resultMassKg}));
  const consolidation=lines===null?null:{ownerId,previousRevision:revisionBefore,revision:revisionAfter,
   retiredIds:lineage.flatMap(l=>l.sourceIds),createdIds:lineage.map(l=>l.resultId),lineage};
  return {ownerId,pairBudget,status,revisionBefore,revisionAfter,consolidation,failure};
 });
 const retiredIds=attempts.flatMap(a=>a.consolidation?.retiredIds??[]),createdIds=attempts.flatMap(a=>a.consolidation?.createdIds??[]);
 return {eventId,tick,kind:'inventory.waste_maintenance',details:{status,revisionBefore,revisionAfter,
  combinations:createdIds.length,retiredIds,createdIds,cursorBefore,cursorAfter,attempts}};
}
// Detached storage comparison only. Retain the entire event stream: hot
// ledger tail plus cold prefix, or encode only maintenance events as tuples.
// Neither is a new authoritative ledger or a full physical checkpoint.
export function historyRepresentations(events,hotCapacity=256){
 assert.ok(Number.isSafeInteger(hotCapacity)&&hotCapacity>0);
 const plain=json(events),maintenance=events.filter(e=>e.kind==='inventory.waste_maintenance');
 const packed=measure(()=>({version:1,events:events.map(e=>e.kind==='inventory.waste_maintenance'?packMaintenanceEvent(e):e)}));
 const unpacked=measure(()=>packed.value.events.map(e=>Array.isArray(e)?unpackMaintenanceEvent(e):e));
 assert.deepEqual(unpacked.value,events);
 const zipped=measure(()=>gzipSync(plain)),zipRead=measure(()=>JSON.parse(gunzipSync(zipped.value).toString()));
 assert.deepEqual(zipRead.value,events);
 const cold=events.slice(0,Math.max(0,events.length-hotCapacity)),hot=events.slice(cold.length);
 const coldZip=gzipSync(json(cold));
 assert.deepEqual([...JSON.parse(gunzipSync(coldZip).toString()),...hot],events);
 return {events:events.length,maintenanceEvents:maintenance.length,historyBytes:Buffer.byteLength(plain),
  maintenanceBytes:bytes(maintenance)-2,compactHistoryBytes:bytes(packed.value),
  compactMaintenanceBytes:bytes(maintenance.map(packMaintenanceEvent))-2,
  gzipHistoryBytes:zipped.value.length,hotEvents:hot.length,coldEvents:cold.length,
  hotBytes:bytes(hot),coldGzipBytes:coldZip.length,hotPlusColdBytes:bytes(hot)+coldZip.length,
  packMs:packed.ms,unpackMs:unpacked.ms,gzipMs:zipped.ms,gunzipMs:zipRead.ms};
}
