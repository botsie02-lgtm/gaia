// Isolated Node storage experiment: no World ledger or authority changes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {EventLedger} from '../.sim-test/history/events.js';
import {packMaintenanceEvent,unpackMaintenanceEvent} from './maintenance-history-encoding.mjs';

export const json=x=>JSON.stringify(x);
export const bytes=x=>Buffer.byteLength(json(x));
// Canonical JSON object key ordering for structural fingerprints. Payload
// byte hashes still cover exact stored raw/encoded bytes.
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?
 Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const digest=x=>createHash('sha256').update(json(canonical(x))).digest('hex');
const sha=b=>createHash('sha256').update(b).digest('hex');
const copy=x=>JSON.parse(json(x));
const safe=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const streams=['events','transactions','calls','phases'];
const MAX_RECORDS=1024,MAX_RAW=8*1024*1024,MAX_COMPRESSED=MAX_RAW+65536;
const exact=(o,keys)=>assert.deepEqual(Object.keys(o).sort(),[...keys].sort(),'incompatible schema fields');
function header(streamId,stream,index,first,rows,previous,codec){
 return {version:1,streamId,stream,index,first,last:first+rows.length-1,count:rows.length,
  fromTick:rows[0].tick,toTick:rows.at(-1).tick,previous,codec};
}
function validateRows(stream,rows,first,previousTick){
 assert.ok(rows.length>0&&rows.length<=MAX_RECORDS);
 let tick=previousTick;
 for(let i=0;i<rows.length;i++){
  const r=rows[i];assert.ok(r&&safe(r.tick)&&r.tick>=tick,'nonchronological record');tick=r.tick;
  if(stream==='events')assert.equal(r.eventId,first+i,'event ID continuity');
  else if(stream==='transactions'){
   assert.ok(safe(r.rev)&&Array.isArray(r.ops)&&r.ops.length>0);
   if(r.failed===true){assert.ok(!Object.hasOwn(r,'receipt')&&!Object.hasOwn(r,'heatOutputs'));}
   else {assert.ok(r.receipt&&r.receipt.revision===r.rev+1);assert.ok(Array.isArray(r.receipt.createdIds)&&Array.isArray(r.receipt.retiredIds)&&Array.isArray(r.receipt.heat));}
  }else if(stream==='calls'||stream==='phases'){
   assert.ok(safe(r.txStart)&&safe(r.txEnd)&&r.txStart<=r.txEnd,'invalid journal reference');
  }else assert.fail('unknown stream');
 }
 // Actual EventLedger schema validation; compare exact original content to
 // avoid accepting extra fields that its restore API might ignore.
 if(stream==='events'){
  const ledger=EventLedger.fromSnapshot({version:1,capacity:rows.length,nextEventId:first+rows.length,events:rows});
  assert.deepEqual(ledger.query(),rows);
 }
 return tick;
}
function encodeRows(stream,rows,codec){
 if(codec==='tuple-gzip-v1'&&stream==='events')return rows.map(e=>e.kind==='inventory.waste_maintenance'?packMaintenanceEvent(e):e);
 return rows;
}
function decodeRows(stream,rows,codec){
 if(codec==='tuple-gzip-v1'&&stream==='events')return rows.map(e=>Array.isArray(e)?unpackMaintenanceEvent(e):e);
 return rows;
}
const codecs=['json-v1','gzip-v1','tuple-gzip-v1'];
// Each chunk is a standalone JSON envelope, payload base64 for compressed
// codecs, exact byte counts and hashes over encoded bytes and raw payload.
export function encodeChunk(streamId,stream,index,first,rows,previous,codec){
 assert.ok(codecs.includes(codec)&&streams.includes(stream)&&safe(index)&&safe(first,1));
 validateRows(stream,rows,first,0);
 const t0=performance.now(),encoded=encodeRows(stream,rows,codec),raw=Buffer.from(json(encoded));
 const encodeMs=performance.now()-t0;
 assert.ok(raw.length<=MAX_RAW,'raw chunk budget exceeded');
 const t1=performance.now(),payload=codec==='json-v1'?raw:gzipSync(raw),compressionMs=performance.now()-t1;
 assert.ok(payload.length<=MAX_COMPRESSED);
 const h={...header(streamId,stream,index,first,rows,previous,codec),rawBytes:raw.length,payloadBytes:payload.length,
  rawHash:sha(raw),payloadHash:sha(payload)};
 const chunk={header:h,payload:codec==='json-v1'?raw.toString('utf8'):payload.toString('base64'),hash:digest(h)};
 return {chunk,encodeMs,compressionMs};
}
export function decodeChunk(chunk){
 exact(chunk,['header','payload','hash']);const h=chunk.header;
 exact(h,['version','streamId','stream','index','first','last','count','fromTick','toTick','previous','codec','rawBytes','payloadBytes','rawHash','payloadHash']);
 assert.ok(h.version===1&&codecs.includes(h.codec)&&streams.includes(h.stream)&&typeof h.streamId==='string'&&h.streamId.length>0,'incompatible chunk');
 assert.ok(safe(h.index)&&safe(h.first,1)&&safe(h.count,1)&&h.count<=MAX_RECORDS&&safe(h.last,1)&&h.last===h.first+h.count-1);
 assert.ok(safe(h.fromTick)&&safe(h.toTick)&&h.fromTick<=h.toTick);
 assert.ok(safe(h.rawBytes,1)&&h.rawBytes<=MAX_RAW&&safe(h.payloadBytes,1)&&h.payloadBytes<=MAX_COMPRESSED);
 assert.equal(chunk.hash,digest(h),'header integrity');
 assert.equal(typeof chunk.payload,'string');
 assert.ok(chunk.payload.length<=Math.max(MAX_RAW,Math.ceil(MAX_COMPRESSED/3)*4),'payload budget exceeded');
 const payload=Buffer.from(chunk.payload,h.codec==='json-v1'?'utf8':'base64');
 if(h.codec!=='json-v1')assert.equal(payload.toString('base64'),chunk.payload,'noncanonical base64');
 assert.equal(payload.length,h.payloadBytes);assert.equal(sha(payload),h.payloadHash,'payload integrity');
 const t=performance.now(),raw=h.codec==='json-v1'?payload:gunzipSync(payload,{maxOutputLength:MAX_RAW});
 const decompressionMs=performance.now()-t;
 assert.equal(raw.length,h.rawBytes);assert.equal(sha(raw),h.rawHash,'raw integrity');
 const t1=performance.now(),encoded=JSON.parse(raw.toString('utf8'));
 assert.ok(Array.isArray(encoded));const rows=decodeRows(h.stream,encoded,h.codec);
 assert.equal(rows.length,h.count);validateRows(h.stream,rows,h.first,0);
 assert.equal(rows[0].tick,h.fromTick);assert.equal(rows.at(-1).tick,h.toTick);
 // Reject lossy or incompatible tuples, including trailing unknown fields.
 assert.deepEqual(encodeRows(h.stream,rows,h.codec),encoded);
 return {rows,decompressionMs,decodeMs:performance.now()-t1};
}
// Stream range starts at 1 for events and at one-based position for journal
// streams. All captured records are retained. Chunk and hot-tail capacities
// are count budgets, with hard per-chunk encoded/raw limits, not heap claims.
export function buildStream(streamId,stream,records,{chunkSize=128,hotCount=128,codec='tuple-gzip-v1'}={}){
 assert.ok(typeof streamId==='string'&&streamId.length&&streams.includes(stream)&&codecs.includes(codec));
 assert.ok(safe(chunkSize,1)&&chunkSize<=MAX_RECORDS&&safe(hotCount)&&hotCount<=MAX_RECORDS);
 assert.deepEqual(copy(records),records,'records must be lossless JSON data');
 const cold=Math.max(0,records.length-hotCount),chunks=[];
 let previous=null,encodeMs=0,compressionMs=0;
 for(let i=0;i<records.length;){
  const hot=i>=cold,end=Math.min(hot?records.length:cold,i+chunkSize);
  const r=encodeChunk(streamId,stream,chunks.length,i+1,records.slice(i,end),previous,hot?'json-v1':codec);
  chunks.push(r.chunk);previous=r.chunk.hash;encodeMs+=r.encodeMs;compressionMs+=r.compressionMs;i=end;
 }
 const manifest={version:1,streamId,stream,count:records.length,chunkSize,hotCount,codec,coldCount:cold,
  chunks:chunks.map(c=>({...c.header,hash:c.hash})),terminal:previous};
 const archive={manifest,chunks};
 return {archive,root:digest(manifest),encodeMs,compressionMs};
}
// A trusted root is mandatory. An attacker who can replace both archive and
// trusted root is outside this checksum contract. Not a signature or MAC.
export function openStream(archive,root){
 exact(archive,['manifest','chunks']);const m=archive.manifest;
 assert.equal(digest(m),root,'manifest integrity');
 exact(m,['version','streamId','stream','count','chunkSize','hotCount','codec','coldCount','chunks','terminal']);
 assert.ok(m.version===1&&streams.includes(m.stream)&&codecs.includes(m.codec)&&safe(m.count)&&safe(m.chunkSize,1)&&m.chunkSize<=MAX_RECORDS&&safe(m.hotCount)&&m.hotCount<=MAX_RECORDS);
 assert.equal(m.coldCount,Math.max(0,m.count-m.hotCount));assert.equal(archive.chunks.length,m.chunks.length,'missing or extra chunk');
 const rows=[];let previous=null,tick=0,decompressionMs=0,decodeMs=0;
 for(let i=0;i<archive.chunks.length;i++){
  const chunk=archive.chunks[i],h=chunk.header;
  assert.deepEqual({...h,hash:chunk.hash},m.chunks[i],'manifest chunk mismatch');
  assert.equal(h.streamId,m.streamId);assert.equal(h.stream,m.stream);assert.equal(h.index,i);
  assert.equal(h.first,rows.length+1,'missing/reordered range');assert.equal(h.previous,previous,'broken chain');
  assert.ok(h.count<=m.chunkSize);
  assert.ok(h.last<=m.coldCount||h.first>m.coldCount,'mixed hot/cold chunk');
  assert.equal(h.codec,h.first>m.coldCount?'json-v1':m.codec);
  const result=decodeChunk(chunk);tick=validateRows(m.stream,result.rows,h.first,tick);
  rows.push(...result.rows);previous=chunk.hash;decompressionMs+=result.decompressionMs;decodeMs+=result.decodeMs;
 }
 assert.equal(rows.length,m.count,'truncated stream');assert.equal(previous,m.terminal);
 // Detached verified archive: caller mutation cannot invalidate subsequent
 // range metadata. No retained decoded cache in the query path.
 const verified=copy(archive);
 return {rows,decompressionMs,decodeMs,query(filter={}){
  const from=filter.fromTick??0,to=filter.toTick??Number.MAX_SAFE_INTEGER;
  assert.ok(safe(from)&&safe(to)&&from<=to);assert.equal(m.stream,'events');
  const matches=[];let visited=0;
  for(const c of verified.chunks){
   if(c.header.toTick<from||c.header.fromTick>to)continue;
   visited++;for(const e of decodeChunk(c).rows)if(e.tick>=from&&e.tick<=to&&
    (filter.kind===undefined||e.kind===filter.kind)&&
    (filter.entityId===undefined||e.actorId===filter.entityId||e.targetId===filter.entityId))matches.push(e);
  }
  return {matches,visited};
 }};
}
