// Isolated sequential diagnostic framing. Not a production archive format.
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {createHash} from 'node:crypto';
const MAX=4*1024*1024;
const scopes=['actual-pure-solvent-qa-v1','prospective-composite-v1'];
const streams=['transactions','calls','events','maintenance','proposal-deltas'];
const sha=x=>createHash('sha256').update(x).digest('hex');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const fingerprint=x=>sha(JSON.stringify(canonical(x)));
function config(scope,stream){
 assert.ok(scopes.includes(scope)&&streams.includes(stream));
 assert.equal(scope==='prospective-composite-v1',stream==='proposal-deltas');
 return fingerprint({version:1,scope,stream});
}
function writeAll(fd,b){let i=0;while(i<b.length){const n=fs.writeSync(fd,b,i,b.length-i);assert.ok(n>0);i+=n;}}
function readAll(fd,b){let i=0;while(i<b.length){const n=fs.readSync(fd,b,i,b.length-i,null);assert.ok(n>0,'incomplete frame');i+=n;}}
export function writeFrames(path,scope,stream,records){
 let root=config(scope,stream),count=0,peakFrameBytes=0;
 const fd=fs.openSync(path,'wx');
 try{for(const record of records){
  const payload=Buffer.from(JSON.stringify(record));assert.deepEqual(JSON.parse(payload),record,'lossy record');assert.ok(payload.length>0&&payload.length<=MAX);
  const h=Buffer.alloc(4);h.writeUInt32BE(payload.length);writeAll(fd,h);writeAll(fd,payload);
  root=sha(root+':'+sha(payload));count++;peakFrameBytes=Math.max(peakFrameBytes,payload.length);
 }}finally{fs.closeSync(fd);}
 return {version:1,scope,stream,count,root,peakFrameBytes,bytes:fs.statSync(path).size};
}
// Terminal root is checked on iterator exhaustion. Never publish partial
// decoded state; callers must exhaust verification and detached replay.
export function* readFrames(path,trusted){
 assert.equal(trusted.version,1);assert.ok(Number.isSafeInteger(trusted.count)&&trusted.count>=0);
 let root=config(trusted.scope,trusted.stream),total=0;
 const fd=fs.openSync(path,'r');
 try{
  for(let i=0;i<trusted.count;i++){
   const h=Buffer.alloc(4);readAll(fd,h);const n=h.readUInt32BE();assert.ok(n>0&&n<=MAX,'frame limit');
   const payload=Buffer.alloc(n);readAll(fd,payload);root=sha(root+':'+sha(payload));total+=4+n;yield JSON.parse(payload);
  }
  assert.equal(fs.readSync(fd,Buffer.alloc(1),0,1,null),0,'trailing frame');
  assert.equal(total,trusted.bytes);assert.equal(root,trusted.root,'terminal integrity');
 }finally{fs.closeSync(fd);}
}
// This delta is strictly hypothetical, even if endpoint revisions advance.
// Retain exact touched before and after holdings, not duplicate component IDs.
export function proposalDelta(p){
 assert.equal(p.executable,false);assert.equal(p.committedRevision,null);
 const before=new Map(p.before.samples.map(x=>[x.sampleId,x])),after=new Map(p.after.samples.map(x=>[x.sampleId,x]));
 const ids=[...new Set([...before.keys(),...after.keys()])].sort((a,b)=>a-b).filter(id=>fingerprint(before.get(id)??null)!==fingerprint(after.get(id)??null));
 return {version:1,kind:'prospective-delta',executable:false,committedRevision:null,lifecycleId:p.before.lifecycleId,
  beforeRevision:p.before.revision,afterRevision:p.after.revision,beforeCursor:p.before.nextSampleId,afterCursor:p.after.nextSampleId,
  beforeHash:fingerprint(p.before),afterHash:fingerprint(p.after),createdIds:[...p.createdIds],retiredIds:[...p.retiredIds],heat:p.heat,
  changes:ids.map(id=>({id,before:before.get(id)??null,after:after.get(id)??null}))};
}
function components(s){
 let water=0n,sucrose=0n;
 for(const h of s.samples){
  if(h.kind==='prospective-digestive-binary-holding'){water+=BigInt(h.solventWaterNg);sucrose+=BigInt(h.dissolvedSucroseNg);}
  else {assert.equal(h.kind,undefined);const n=Math.round(h.massKg*1e12);assert.ok(Number.isSafeInteger(n)&&n>0&&n/1e12===h.massKg);
   if(h.materialId==='water')water+=BigInt(n);else {assert.equal(h.materialId,'sucrose');sucrose+=BigInt(n);}}
 }return {water,sucrose};
}
export function replayProposalDelta(s,d){
 assert.equal(s.kind,'prospective-digestive-inventory-scope');assert.equal(d.version,1);assert.equal(d.kind,'prospective-delta');
 assert.equal(d.executable,false);assert.equal(d.committedRevision,null);assert.equal(d.lifecycleId,s.lifecycleId);
 assert.equal(d.beforeHash,fingerprint(s));assert.equal(d.beforeRevision,s.revision);assert.equal(d.beforeCursor,s.nextSampleId);
 assert.equal(d.afterRevision,s.revision+1);assert.equal(d.afterCursor,s.nextSampleId+1);
 const map=new Map(s.samples.map(x=>[x.sampleId,x])),created=[],retired=[];let last=0;
 for(const c of d.changes){
  assert.ok(Number.isSafeInteger(c.id)&&c.id>last);last=c.id;assert.deepEqual(map.get(c.id)??null,c.before);
  if(!c.before){assert.equal(c.id,s.nextSampleId);created.push(c.id);}
  if(!c.after){assert.ok(c.before);retired.push(c.id);map.delete(c.id);}
  else{assert.equal(c.after.sampleId,c.id);map.set(c.id,c.after);}
 }
 assert.deepEqual(created,d.createdIds);assert.deepEqual(retired,[...d.retiredIds].sort((a,b)=>a-b));
 const next={...s,revision:d.afterRevision,nextSampleId:d.afterCursor,samples:[...map.values()].sort((a,b)=>a.sampleId-b.sampleId)};
 assert.deepEqual(components(s),components(next));assert.equal(fingerprint(next),d.afterHash);
 const product=map.get(created[0]);assert.equal(product.kind,'prospective-digestive-binary-holding');
 const l=product.lineage;assert.equal(l.formedAtRevision,next.revision);assert.ok(retired.includes(l.solventId));assert.ok(!map.has(l.solventId));
 const oldHeat=s.samples.find(x=>x.sampleId===l.heatId),newHeat=map.get(l.heatId);
 assert.deepEqual({...newHeat,temperatureC:oldHeat.temperatureC},oldHeat);
 const lost=oldHeat.massKg*4182*(oldHeat.temperatureC-newHeat.temperatureC);
 assert.ok(lost>0&&Math.abs(lost-d.heat.prospectiveLossJ)<1e-8&&Math.abs(lost-d.heat.requiredJ)<1e-8);
 return next;
}
