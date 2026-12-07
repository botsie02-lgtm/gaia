// Node-only isolated storage experiment. No production World integration.
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {encodeChunk,decodeChunk,digest} from './physical-history-chunks.mjs';
const streams=['events','transactions','calls','phases'];
const codecs=['json-v1','gzip-v1','tuple-gzip-v1'];
const safe=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const MAX_ENVELOPE=20*1024*1024, MAX_NODE=16384;
const scope='legacy-six-material-v1';
const exact=(x,keys)=>assert.deepEqual(Object.keys(x).sort(),keys.sort());
function readBounded(path,max){
 const fd=fs.openSync(path,'r');
 try{
  const s=fs.fstatSync(fd);assert.ok(s.isFile()&&s.size>0&&s.size<=max,'file budget');
  const buf=Buffer.alloc(s.size);let n=0;
  while(n<buf.length){const k=fs.readSync(fd,buf,n,buf.length-n,n);assert.ok(k,'incomplete file');n+=k;}
  assert.equal(fs.readSync(fd,Buffer.alloc(1),0,1,n),0,'file grew');
  return JSON.parse(buf.toString('utf8'));
 }finally{fs.closeSync(fd);}
}
const pathFor=(dir,kind,id)=>{assert.ok(hash(id));return join(dir,kind+'-'+id+'.json');};
// Hard-link publication never overwrites a published object. Temporary files
// and orphan chunks are not reachable from the last externally trusted root.
function publish(dir,kind,id,value,limit){
 const data=Buffer.from(JSON.stringify(value));assert.ok(data.length<=limit);
 const tmp=fs.mkdtempSync(join(dir,'.pending-')),p=join(tmp,'object');
 try{
  const fd=fs.openSync(p,'wx');
  try{fs.writeFileSync(fd,data);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  const dest=pathFor(dir,kind,id);
  try{fs.linkSync(p,dest);}catch(e){
   if(e.code!=='EEXIST')throw e;
   assert.deepEqual(readBounded(dest,limit),value,'existing object differs');
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
function checkConfig(c){
 exact(c,['scope','streamId','stream','codec','maxRecords','maxBytes']);
 assert.equal(c.scope,scope,'unsupported authority scope');
 assert.ok(typeof c.streamId==='string'&&c.streamId.length>0&&c.streamId.length<=128);
 assert.ok(streams.includes(c.stream)&&codecs.includes(c.codec));
 assert.ok(safe(c.maxRecords,1)&&c.maxRecords<=1024&&safe(c.maxBytes,2)&&c.maxBytes<=4*1024*1024);
}
function nodeAt(dir,root){
 const n=readBounded(pathFor(dir,'manifest',root),MAX_NODE);
 assert.equal(digest(n),root,'manifest root mismatch');
 exact(n,['version','config','index','count','lastTick','previousRoot','chunkHash']);
 assert.equal(n.version,1);checkConfig(n.config);
 assert.ok(safe(n.index)&&safe(n.count)&&safe(n.lastTick));
 if(n.index===0)assert.deepEqual([n.count,n.lastTick,n.previousRoot,n.chunkHash],[0,0,null,null]);
 else assert.ok(n.count>=n.index&&hash(n.previousRoot)&&hash(n.chunkHash));
 return n;
}
function chunkAt(dir,n){
 const c=readBounded(pathFor(dir,'chunk',n.chunkHash),MAX_ENVELOPE);
 assert.equal(c.hash,n.chunkHash,'chunk address mismatch');
 const {header:h}=c;
 assert.equal(h.index,n.index-1);assert.equal(h.last,n.count);
 assert.equal(h.toTick,n.lastTick);assert.equal(h.stream,n.config.stream);
 assert.equal(h.streamId,n.config.streamId);assert.equal(h.codec,n.config.codec);
 assert.ok(h.count<=n.config.maxRecords);
 const {rows}=decodeChunk(c);
 assert.ok(Buffer.byteLength(JSON.stringify(rows))<=n.config.maxBytes,'decoded budget');
 return {h,rows};
}
// Only accepts already observed JSON evidence. Authority verification is the
// responsibility of the caller (assertHistoryScope + independent audit).
// No automatic resume, concurrent writers or mutable latest-root pointer.
export function createStreamingWriter(dir,config,{beforeManifest=()=>{}}={}){
 checkConfig(config);config=structuredClone(config);
 fs.mkdirSync(dir,{recursive:true});
 let node={version:1,config,index:0,count:0,lastTick:0,previousRoot:null,chunkHash:null};
 let root=digest(node),rows=[],size=2,failed=false,peakRecords=0,peakBytes=0;
 publish(dir,'manifest',root,node,MAX_NODE);
 function flush(){
  assert.ok(!failed,'writer failed');if(!rows.length)return root;
  try{
   const {chunk}=encodeChunk(config.streamId,config.stream,node.index,node.count+1,rows,node.chunkHash,config.codec);
   publish(dir,'chunk',chunk.hash,chunk,MAX_ENVELOPE);
   const next={version:1,config,index:node.index+1,count:node.count+rows.length,lastTick:rows.at(-1).tick,previousRoot:root,chunkHash:chunk.hash};
   beforeManifest();
   const nextRoot=digest(next);publish(dir,'manifest',nextRoot,next,MAX_NODE);
   node=next;root=nextRoot;rows=[];size=2;return root;
  }catch(e){failed=true;throw e;}
 }
 return {
  append(row){
   assert.ok(!failed,'writer failed');
   const encoded=JSON.stringify(row);const detached=JSON.parse(encoded);
   assert.deepEqual(detached,row,'non-lossless JSON record');
   const length=Buffer.byteLength(encoded);
   assert.ok(length+2<=config.maxBytes,'record exceeds byte budget');
   assert.ok(safe(row.tick)&&row.tick>=(rows.at(-1)?.tick??node.lastTick),'nonchronological tick');
   if(config.stream==='events')assert.equal(row.eventId,node.count+rows.length+1);
   if(rows.length===config.maxRecords||size+length+1>config.maxBytes)flush();
   size+=length+Number(rows.length>0);rows.push(detached);
   peakRecords=Math.max(peakRecords,rows.length);peakBytes=Math.max(peakBytes,size);
  },
  flush,
  get root(){return root;},
  get stats(){return {published:node.count,chunks:node.index,pending:rows.length,peakRecords,peakBytes,failed};}
 };
}
// Validate from the caller's trusted terminal root backwards. Store just
// fixed-width root addresses in a private scratch index on disk; never hold
// the complete index or history in RAM. The scratch directory is trusted
// local diagnostic storage, not an adversarial-filesystem security boundary.
export function openStreamingReader(dir,root,expectedConfig){
 assert.ok(hash(root),'trusted root required');checkConfig(expectedConfig);expectedConfig=structuredClone(expectedConfig);
 const terminal=nodeAt(dir,root);assert.deepEqual(terminal.config,expectedConfig);
 assert.ok(safe(terminal.index*64),'index too large');
 const scratch=fs.mkdtempSync(join(tmpdir(),'gaia-history-index-'));
 let fd;
 try{
  fd=fs.openSync(join(scratch,'index'),'wx+');
  let n=terminal,id=root,verified=0;
  while(n.index>0){
   const {h}=chunkAt(dir,n);
   const p=nodeAt(dir,n.previousRoot);
   assert.deepEqual(p.config,expectedConfig);
   assert.equal(p.index,n.index-1);assert.equal(p.count+1,h.first);
   assert.equal(p.chunkHash,h.previous);assert.ok(p.lastTick<=h.fromTick);
   assert.equal(fs.writeSync(fd,Buffer.from(id),0,64,(n.index-1)*64),64);
   verified+=h.count;id=n.previousRoot;n=p;
  }
  assert.equal(verified,terminal.count);
 }catch(e){if(fd!==undefined)fs.closeSync(fd);fs.rmSync(scratch,{recursive:true,force:true});throw e;}
 let closed=false;
 function* query({fromTick=0,toTick=Number.MAX_SAFE_INTEGER,fromPosition=1,toPosition=terminal.count}={}){
  assert.ok(!closed&&safe(fromTick)&&safe(toTick)&&fromTick<=toTick&&safe(fromPosition,1)&&safe(toPosition));
  if(toPosition<fromPosition)return;
  for(let i=0;i<terminal.index;i++){
   assert.ok(!closed);
   const buf=Buffer.alloc(64);assert.equal(fs.readSync(fd,buf,0,64,i*64),64);
   const n=nodeAt(dir,buf.toString('ascii'));
   assert.equal(n.index,i+1);assert.deepEqual(n.config,expectedConfig);
   if(n.lastTick<fromTick||n.count<fromPosition)continue;
   const {h,rows}=chunkAt(dir,n);
   if(h.fromTick>toTick||h.first>toPosition)break;
   for(let j=0;j<rows.length;j++){
    const r=rows[j],position=h.first+j;
    if(position>=fromPosition&&position<=toPosition&&r.tick>=fromTick&&r.tick<=toTick)yield r;
   }
  }
 }
 return {count:terminal.count,chunks:terminal.index,indexBytes:terminal.index*64,query,
  close(){if(!closed){closed=true;fs.closeSync(fd);fs.rmSync(scratch,{recursive:true,force:true});}}};
}

// A caller-pinned bundle root binds all four published prefixes to actual
// paired checkpoint hashes. The bundle is not a transactional World commit.
export function publishStreamingBundle(dir,{streamId,roots,start,midpoint=null,end}){
 exact(roots,[...streams]);
 for(const k of streams){const n=nodeAt(dir,roots[k]);assert.equal(n.config.streamId,streamId);assert.equal(n.config.stream,k);assert.equal(n.count,end.state.positions[k]);}
 for(const cp of [start,midpoint,end].filter(Boolean)){
  assert.equal(cp.hash,digest(cp.state));assert.equal(cp.state.streamId,streamId);
  assert.equal(cp.state.inventory.version,1);assert.equal(cp.state.consumption.version,1);
  assert.equal(cp.state.consumption.solventProvisioning,undefined);
  assert.equal(cp.state.inventory.revision,cp.state.consumption.inventoryRevision);
  publish(dir,'checkpoint',cp.hash,cp,MAX_ENVELOPE);
 }
 const m={version:1,scope,streamId,roots,start:start.hash,midpoint:midpoint?.hash??null,end:end.hash};
 const root=digest(m);publish(dir,'bundle',root,m,MAX_NODE);return root;
}
export function readStreamingBundle(dir,root){
 const m=readBounded(pathFor(dir,'bundle',root),MAX_NODE);assert.equal(digest(m),root);
 exact(m,['version','scope','streamId','roots','start','midpoint','end']);
 assert.equal(m.version,1);assert.equal(m.scope,scope);exact(m.roots,[...streams]);
 const cp=id=>{
  const c=readBounded(pathFor(dir,'checkpoint',id),MAX_ENVELOPE);
  assert.equal(c.hash,id);assert.equal(digest(c.state),id);assert.equal(c.state.streamId,m.streamId);
  assert.equal(c.state.inventory.version,1);assert.equal(c.state.consumption.version,1);
  assert.equal(c.state.consumption.solventProvisioning,undefined);
  assert.equal(c.state.inventory.revision,c.state.consumption.inventoryRevision);return c;
 };
 const start=cp(m.start),end=cp(m.end),midpoint=m.midpoint===null?null:cp(m.midpoint);
 assert.equal(start.state.phase,'ready');assert.equal(start.state.tick,0);
 assert.ok(['ready','failed'].includes(end.state.phase)&&end.state.tick>=start.state.tick);
 if(midpoint)assert.ok(midpoint.state.phase==='ready'&&midpoint.state.tick>=start.state.tick&&midpoint.state.tick<=end.state.tick);
 for(const k of streams){
  const n=nodeAt(dir,m.roots[k]);assert.equal(n.config.stream,k);assert.equal(n.config.streamId,m.streamId);
  assert.equal(n.count,end.state.positions[k]);assert.ok(start.state.positions[k]<=n.count);
  if(midpoint)assert.ok(midpoint.state.positions[k]>=start.state.positions[k]&&midpoint.state.positions[k]<=n.count);
 }
 // Full chunk validation is still mandatory via openStreamingReader.
 return {manifest:m,start,midpoint,end};
}
