import test from 'node:test';
import assert from 'node:assert/strict';
import {setWorldWasteMaintenanceProtections} from '../.sim-test/world-waste-maintenance.js';
import {base,mixed,make,eager,conservative} from '../scripts/benchmark-integrated-maintenance.mjs';
import {buildStream,openStream,decodeChunk,digest} from '../scripts/physical-history-chunks.mjs';
import {captureEvidence,buildEvidence,openEvidence,restoreCheckpoint,verifyReferences} from '../scripts/physical-history-evidence.mjs';
import {benchmarkEventArchives,benchmarkEvidence,captureWithMidpoint,budgets} from '../scripts/benchmark-physical-history.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));

test('chunk rejection: missing, reordered, duplicated, corrupted, incompatible and cross-stream evidence',()=>{
 const w=make(base,eager),captured=captureEvidence(w,6,'rejections');
 const {archive,root}=buildStream('rejections','events',captured.records.events,{chunkSize:4,hotCount:4});
 assert.ok(archive.chunks.length>3);
 assert.deepEqual(openStream(clone(archive),root).rows,captured.records.events);
 const reject=mutate=>{const a=clone(archive);mutate(a);assert.throws(()=>openStream(a,root));};
 reject(a=>a.chunks.splice(1,1));reject(a=>a.chunks.pop());reject(a=>a.chunks.shift());
 reject(a=>[a.chunks[0],a.chunks[1]]=[a.chunks[1],a.chunks[0]]);
 reject(a=>a.chunks[1]=a.chunks[0]);reject(a=>a.chunks.push(a.chunks[0]));
 reject(a=>a.chunks[0].payload='AAAA');reject(a=>a.chunks[0].header.rawBytes++);
 reject(a=>a.manifest.version=2);reject(a=>a.chunks[0].header.version=2);
 reject(a=>a.chunks[0].header.streamId='different-world');
 reject(a=>a.chunks[0].header.codec='future-codec');
 reject(a=>a.chunks[0].header.first++);
 reject(a=>a.chunks[1].header.previous=null);
 reject(a=>a.manifest.count--);
 // Structural rejection even with a recalculated untrusted root.
 const a=clone(archive);a.manifest.version=2;assert.throws(()=>openStream(a,digest(a.manifest)),/|incompatible/);
 const bad=clone(archive.chunks[0]);bad.header.rawBytes=9*1024*1024;bad.hash=digest(bad.header);assert.throws(()=>decodeChunk(bad));
 const invalid=clone(captured.records.events);invalid[1].eventId=invalid[0].eventId;assert.throws(()=>buildStream('rejections','events',invalid));
 const reversed=clone(captured.records.events);reversed.reverse();assert.throws(()=>buildStream('rejections','events',reversed));
 const empty=buildStream('empty','events',[]);assert.deepEqual(openStream(empty.archive,empty.root).rows,[]);
});

test('actual thermal and mixed checkpoints restore exactly; independently reconstruct full and midpoint journal',()=>{
 for(const [id,options,ticks,mid,policy] of [['thermal-evidence',base,24,12,eager],['mixed-evidence',mixed,36,16,conservative]]){
  const captured=captureWithMidpoint({...options,eventCapacity:16},ticks,mid,policy,id);
  assert.ok(captured.records.events.length>16);
  assert.ok(captured.records.transactions.some(t=>t.heatOutputs?.length===2));
  assert.ok(captured.historicalRetired.length>0);
  for(const settings of [budgets[0],budgets[1],budgets[3]]){
   const r=benchmarkEvidence(captured,settings);
   assert.equal(r.failures,0);assert.ok(r.historicalRetired>0);assert.equal(r.midpoint.tick,mid);
  }
  const p=buildEvidence(captured,budgets[1]),v=openEvidence(clone(p.archive),p.root);
  assert.deepEqual(v.reference.historicalRetired.sort((a,b)=>a-b),[...captured.historicalRetired].sort((a,b)=>a-b));
  const restored=restoreCheckpoint(p.archive.end,v.records.events);
  assert.equal(restored.restartableWorld,false);assert.equal(restored.ledger.size,16);
  for(const id of v.reference.historicalRetired)assert.equal(restored.inventory.get(id),undefined);
  const bad=clone(p.archive);bad.midpoint.state.positions.transactions--;assert.throws(()=>openEvidence(bad,p.root));
  const incomplete=clone(p.archive);incomplete.streams.transactions.chunks.pop();assert.throws(()=>openEvidence(incomplete,p.root));
  const swapped=clone(p.archive);swapped.streams.transactions=swapped.streams.calls;assert.throws(()=>openEvidence(swapped,p.root));
  const corrupt=clone(v.records);const heat=corrupt.transactions.find(t=>t.heatOutputs);heat.heatOutputs[0].massKg+=1;
  const badJournal=buildEvidence({...captured,records:corrupt},budgets[1]);assert.throws(()=>openEvidence(badJournal.archive,badJournal.root));
  const refs=clone(v.records);refs.calls[0].txEnd=refs.transactions.length+1;assert.throws(()=>verifyReferences(refs));
 }
});

test('protected historical identity and actual second-batch failure survive archive and forensic checkpoint',()=>{
 const protectedWorld=make(base,conservative);
 const protectedCapture=captureEvidence(protectedWorld,16,'protected',{protectAtTick2:setWorldWasteMaintenanceProtections});
 const p=buildEvidence(protectedCapture,budgets[1]),v=openEvidence(p.archive,p.root);
 for(const id of protectedCapture.end.state.maintenance.protectedSampleIds){assert.ok(v.reconstructed.samples.some(s=>s.sampleId===id));assert.ok(!v.reference.retired.includes(id));}
 assert.ok(protectedCapture.end.state.maintenance.protectedSampleIds.length>0);
 const w=make(base,{...conservative,minFragmentsPerOwner:2});
 for(const a of w.agents)Object.assign(a,{x:27,y:16,energy:100,resting:false});
 const failure=captureEvidence(w,4,'partial-failure',{failSecondBatch:true});
 const row=benchmarkEvidence(failure,budgets[1]);assert.equal(row.failures,1);
 const b=buildEvidence(failure,budgets[1]),r=openEvidence(b.archive,b.root);
 assert.equal(failure.end.state.phase,'failed');assert.equal(r.records.phases.at(-1).receipt.status,'partial-failure');
 assert.equal(r.records.phases.at(-1).receipt.combinations,2);
 assert.equal(restoreCheckpoint(b.archive.end,r.records.events).scheduler,null);
 assert.equal(r.reconstructed.revision,71);
 const absent=clone(r.records);absent.transactions.pop();assert.throws(()=>verifyReferences(absent));
});

test('reproduce twelve actual merged World fixtures and compare four retention budgets on long workloads',()=>{
 const rows=benchmarkEventArchives();assert.equal(rows.length,30);
 for(const r of rows)assert.ok(r.archiveBytes>0&&r.chunks>0);
});
