import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {createStreamingWriter,openStreamingReader,publishStreamingBundle,readStreamingBundle} from '../scripts/bounded-streaming-physical-history.mjs';
import {captureEvidence,restoreCheckpoint,verifyReferences,assertHistoryScope} from '../scripts/physical-history-evidence.mjs';
import {captureWithMidpoint,positiveThermalWorld} from '../scripts/benchmark-physical-history.mjs';
import {base,mixed,make,eager,conservative} from '../scripts/benchmark-integrated-maintenance.mjs';
import {replayJournal} from '../scripts/integrated-maintenance-audit.mjs';
import {buildStream,openStream,digest,bytes} from '../scripts/physical-history-chunks.mjs';
import {stepWorld,snapshot} from '../.sim-test/world.js';
const config=(streamId,stream='events',codec='gzip-v1')=>({scope:'legacy-six-material-v1',streamId,stream,codec,maxRecords:16,maxBytes:1024*1024});
function temporary(fn){
 const dir=fs.mkdtempSync(join(tmpdir(),'gaia-stream-test-'));
 try{return fn(dir);}finally{fs.rmSync(dir,{recursive:true,force:true});}
}
function withReader(dir,root,c,fn){
 const r=openStreamingReader(dir,root,c);
 try{return fn(r);}finally{r.close();}
}
const diskBytes=dir=>fs.readdirSync(dir,{withFileTypes:true}).reduce((n,e)=>n+(e.isFile()?fs.statSync(join(dir,e.name)).size:diskBytes(join(dir,e.name))),0);
test('published prefix survives interrupted manifest publication; incomplete and corrupted objects fail closed',()=>temporary(dir=>{
 const capture=captureEvidence(make(base,eager),6,'stream-interrupt');
 const rows=capture.records.events,c=config('stream-interrupt');let interrupt=false;
 const w=createStreamingWriter(dir,c,{beforeManifest(){if(interrupt)throw Error('injected publication interruption');}});
 assert.deepEqual(withReader(dir,w.root,c,r=>[...r.query()]),[]);
 for(const e of rows.slice(0,16))w.append(e);
 const prefix=w.flush();interrupt=true;w.append(rows[16]);
 assert.throws(()=>w.flush(),/interruption/);assert.equal(w.root,prefix);
 assert.throws(()=>w.append(rows[17]),/failed/);
 assert.deepEqual(withReader(dir,prefix,c,r=>[...r.query()]),rows.slice(0,16));
 assert.throws(()=>openStreamingReader(dir,prefix,{...c,scope:'composite-v3'}));
 assert.throws(()=>openStreamingReader(dir,prefix,{...c,streamId:'wrong'}));
 const manifest=join(dir,'manifest-'+prefix+'.json'),m=JSON.parse(fs.readFileSync(manifest));
 const chunk=join(dir,'chunk-'+m.chunkHash+'.json'),saved=fs.readFileSync(chunk);
 fs.unlinkSync(chunk);assert.throws(()=>openStreamingReader(dir,prefix,c));
 fs.writeFileSync(chunk,saved.subarray(0,20));assert.throws(()=>openStreamingReader(dir,prefix,c));
 const bad=JSON.parse(saved);bad.payload='AAAA';fs.writeFileSync(chunk,JSON.stringify(bad));assert.throws(()=>openStreamingReader(dir,prefix,c));
 fs.writeFileSync(chunk,saved);
 withReader(dir,prefix,c,r=>{
  fs.writeFileSync(chunk,'{}');assert.throws(()=>[...r.query()]);
  fs.writeFileSync(chunk,saved);
 });
 fs.writeFileSync(manifest,'{');assert.throws(()=>openStreamingReader(dir,prefix,c));
 fs.writeFileSync(manifest,JSON.stringify(m));
 assert.deepEqual(withReader(dir,prefix,c,r=>[...r.query()]),rows.slice(0,16));
}));
function roundTrip(dir,captured){
 const readers={},roots={},configs={},stats={};
 try{
  for(const [k,rows] of Object.entries(captured.records)){
   const c=config(captured.start.state.streamId,k,'tuple-gzip-v1'),w=createStreamingWriter(dir,c);
   for(const row of rows)w.append(row);
   roots[k]=w.flush();configs[k]=c;stats[k]=w.stats;
   assert.ok(w.stats.peakRecords<=c.maxRecords&&w.stats.peakBytes<=c.maxBytes);
   readers[k]=openStreamingReader(dir,roots[k],c);
   assert.deepEqual([...readers[k].query()],rows);
  }
  // Bounded replay retains current physical state, not the transaction list.
  function replay(start,from,to){
   let state=start;
   for(const t of readers.transactions.query({fromPosition:from,toPosition:to}))state=replayJournal(state,[t]);
   return state;
  }
  const bundleRoot=publishStreamingBundle(dir,{streamId:captured.start.state.streamId,roots,start:captured.start,midpoint:captured.midpoint,end:captured.end});
  const {start,end,midpoint}=readStreamingBundle(dir,bundleRoot);
  assert.deepEqual(start,captured.start);assert.deepEqual(end,captured.end);assert.deepEqual(midpoint,captured.midpoint??null);
  const result=replay(start.state.inventory,1,end.state.positions.transactions);
  assert.deepEqual(result,end.state.inventory);
  // Existing paired restore only consumes length and the retained event suffix.
  // This adapter does not pretend to be a general array.
  const events={length:readers.events.count,slice:(a,b)=>[...readers.events.query({fromPosition:a+1,toPosition:b})]};
  for(const cp of [start,midpoint,end].filter(Boolean)){
   const pair=restoreCheckpoint(cp,events);
   assert.deepEqual(pair.inventory.snapshot(),cp.state.inventory);
   assert.deepEqual(pair.consumption.snapshot(),cp.state.consumption);
   assert.equal(pair.restartableWorld,false);
  }
  if(midpoint){
   const p=midpoint.state.positions.transactions;
   assert.deepEqual(replay(start.state.inventory,1,p),midpoint.state.inventory);
   assert.deepEqual(replay(midpoint.state.inventory,p+1,end.state.positions.transactions),result);
  }
  // Full cross-stream audit remains intentionally materialized in this test.
  const ref=verifyReferences(Object.fromEntries(Object.entries(readers).map(([k,r])=>[k,[...r.query()]])),start.state.inventory.revision);
  assert.equal(ref.revision,end.state.inventory.revision);
  console.log('GAIA_STREAM_EVIDENCE '+JSON.stringify({id:start.state.streamId,bundleRoot,roots,stats,diskBytes:diskBytes(dir),revision:result.revision,digest:digest(result),failures:ref.failures,heat:captured.records.transactions.filter(t=>t.heatOutputs?.length===2).length}));
  return ref;
 }finally{for(const r of Object.values(readers))r.close();}
}
test('four actual physical streams preserve positive heat, identities and paired midpoint replay',()=>temporary(dir=>{
 const c=captureWithMidpoint({...base,eventCapacity:16},6,3,eager,'stream-heat',positiveThermalWorld);
 assert.ok(c.records.transactions.some(t=>t.heatOutputs?.length===2));
 const ref=roundTrip(dir,c);assert.equal(ref.failures,0);
 assert.ok(ref.retired.length>0);
}));
test('actual partial maintenance failure remains a forensic committed prefix',()=>temporary(dir=>{
 const w=make(base,{...conservative,minFragmentsPerOwner:2});
 for(const a of w.agents)Object.assign(a,{x:27,y:16,energy:100,resting:false});
 const c=captureEvidence(w,4,'stream-failure',{failSecondBatch:true});
 assert.equal(c.end.state.phase,'failed');assert.equal(c.end.state.inventory.revision,71);
 assert.equal(c.records.phases.at(-1).receipt.status,'partial-failure');
 assert.equal(roundTrip(dir,c).failures,1);
}));
test('actual long mixed event capture streams without an external full event array',()=>temporary(dir=>{
 const ticks=600,c={...config('stream-mixed-600','events','tuple-gzip-v1'),maxRecords:128};
 const w=make({...mixed,eventCapacity:16},eager),writer=createStreamingWriter(dir,c);
 assertHistoryScope(w.physicalInventory,w.consumption);
 const hash=createHash('sha256');let originalBytes=2,count=0,encodePublishMs=0,peakSampledHeap=0;
 const sample=()=>{peakSampledHeap=Math.max(peakSampledHeap,process.memoryUsage().heapUsed);};
 function add(e){const t=performance.now();writer.append(e);encodePublishMs+=performance.now()-t;
  const s=JSON.stringify(e);originalBytes+=Buffer.byteLength(s)+Number(count>0);count++;hash.update(digest(e));}
 for(const e of w.history.query())add(e);
 const old=w.history.append;w.history.append=function(q){const e=old.call(this,q);add(e);return e;};
 const t=performance.now();try{for(let i=0;i<ticks;i++){stepWorld(w);sample();}}finally{delete w.history.append;}
 const beforeFlush=performance.now();const root=writer.flush();encodePublishMs+=performance.now()-beforeFlush;
 const captureMs=performance.now()-t,expectedHash=hash.digest('hex'),startOpen=performance.now();
 const reader=openStreamingReader(dir,root,c),openMs=performance.now()-startOpen;
 let decodeScanMs,query20Ms;
 try{
  const h=createHash('sha256');let n=0;const start=performance.now();
  for(const e of reader.query()){h.update(digest(e));n++;sample();}
  decodeScanMs=performance.now()-start;assert.equal(n,count);assert.equal(h.digest('hex'),expectedHash);
  assert.deepEqual([...reader.query({fromPosition:count-w.history.size+1})],w.history.query());
  const q=performance.now();let last;
  for(let i=0;i<20;i++)last=[...reader.query({fromTick:590,toTick:600})];
  query20Ms=performance.now()-q;
  // Independent same-configuration capture for monolithic comparison only.
  const other=make({...mixed,eventCapacity:16},eager),events=[...other.history.query()],append=other.history.append;
  other.history.append=function(q){const e=append.call(this,q);events.push(e);return e;};
  try{for(let i=0;i<ticks;i++)stepWorld(other);}finally{delete other.history.append;}
  assert.equal(snapshot(other),snapshot(w));
  assert.deepEqual(last,events.filter(e=>e.tick>=590&&e.tick<=600));
  const b=performance.now(),packed=buildStream(c.streamId,'events',events,{chunkSize:128,hotCount:128,codec:c.codec}),buildMs=performance.now()-b;
  const d=performance.now(),opened=openStream(packed.archive,packed.root),monolithicOpenMs=performance.now()-d;
  assert.deepEqual(opened.rows,events);assert.equal(bytes(events),originalBytes);
  console.log('GAIA_STREAM_MEASUREMENT '+JSON.stringify({ticks,count,root,originalBytes,diskBytes:diskBytes(dir),indexBytes:reader.indexBytes,stats:writer.stats,captureMs,encodePublishMs,openMs,decodeScanMs,query20Ms,peakSampledHeap,monolithicArchiveBytes:bytes(packed.archive),monolithicBuildMs:buildMs,monolithicOpenMs,worldDigest:digest(snapshot(w))}));
 }finally{reader.close();}
}));
