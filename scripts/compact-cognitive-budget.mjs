// Diagnostic tuple wire format for the existing synthetic fixture only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {initial,advance,encode,restore} from './cognitive-budget-probe.mjs';
const TAG='gaia-synthetic-tuple', VERSION=1, CAP=32768;
const num=(min=0,max=Number.MAX_SAFE_INTEGER)=>({min,max});
const n=num(), positive=num(1), u16=num(0,65535), loss=num(0,1024);
const lit=value=>({literal:value});
const arr=(item,min,max=min)=>({item,min,max});
const opt=item=>({nullable:item});
const obj=fields=>({fields:Object.entries(fields)});
const evidence=obj({ownerId:positive,logicalTick:n,kind:lit(0),semanticTarget:n,signature:u16,actionSequenceOrObservationIndex:n,origin:lit(0),evidenceValue:num(0,3),supersedesRefOrNull:lit(null)});
const topic=obj({key:n,firstTick:n,lastEvidenceTick:n,retryAt:n,status:num(0,1),attempts:u16,successes:u16,consecutiveNoGain:u16,outcomeCounts:arr(u16,4),olderLoss:arr(loss,8),recentLoss:arr(loss,8),sampleCount:u16,lastResolvedSignature:u16,evidenceRefs:arr(n,0,2)});
const active=obj({ownerId:positive,sequence:positive,topicKey:n,originEvidence:evidence,createdTick:n,expiryTick:n,attemptsLeft:num(0,4),localTarget:n,predicate:lit(0),status:lit(0)});
const pending=obj({ownerId:positive,investigationSequence:positive,plannedTick:n,topicKey:n,requestedAction:obj({kind:lit(0),target:n}),predictedDistributionQ:arr(loss,4),expectedObservationTick:n,committedEndpointOrReceipt:obj({sequence:positive,tick:n})});
const schema=obj({version:lit(1),configVersion:lit(1),worldScope:lit('synthetic-budget-v1'),ownerId:positive,lastObservedTick:n,lastResolvedTick:n,nextInvestigationSequence:positive,topics:arr(topic,0,32),novelty:arr(u16,64),active:opt(active),pending:opt(pending),rollingActionBudget:obj({epoch:n,attempts:num(0,2),probeAttempts:num(0,1)}),recentEvidence:arr(evidence,0,64),metrics:obj({evictions:u16,deferred:u16,resolved:u16})});
function convert(s,v,decode){
 if(Object.hasOwn(s,'literal')){assert.equal(v,s.literal);return v;}
 if(s.nullable)return v===null?null:convert(s.nullable,v,decode);
 if(s.fields){if(decode){assert.ok(Array.isArray(v)&&v.length===s.fields.length,'tuple arity');return Object.fromEntries(s.fields.map(([k,f],i)=>[k,convert(f,v[i],true)]));}
  assert.ok(v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype,'record shape');
  assert.equal(Object.keys(v).length,s.fields.length,'record arity');return s.fields.map(([k,f])=>{assert.ok(Object.hasOwn(v,k),'missing field');return convert(f,v[k],false);});}
 if(s.item){assert.ok(Array.isArray(v)&&v.length>=s.min&&v.length<=s.max,'array length');return Array.from(v,x=>convert(s.item,x,decode));}
 assert.ok(Number.isSafeInteger(v)&&!Object.is(v,-0)&&v>=s.min&&v<=s.max,'integer domain');return v;
}
export function pack(state){const raw=JSON.stringify([TAG,VERSION,convert(schema,state,false)]);assert.ok(Buffer.byteLength(raw)<=CAP,'byte cap');return raw;}
// Shape validation is not semantic validation. Use restoreTuple for a trusted fixture checkpoint.
export function unpack(raw){assert.ok(typeof raw==='string'&&Buffer.byteLength(raw)<=CAP);const t=JSON.parse(raw);assert.ok(Array.isArray(t)&&t.length===3);assert.equal(t[0],TAG);assert.equal(t[1],VERSION);const state=convert(schema,t[2],true);assert.equal(JSON.stringify(t),raw,'noncanonical tuple');return state;}
export function restoreTuple(raw,owner,tick,stress){return restore(encode(unpack(raw)),owner,tick,stress);}
const pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
const sha=x=>createHash('sha256').update(x).digest('hex');
const measure=fn=>{const c=process.cpuUsage(),t=performance.now(),value=fn(),wallMs=performance.now()-t,u=process.cpuUsage(c);return {value,wallMs,cpuMs:(u.user+u.system)/1000};};
const stats=a=>{const b=a.map(s=>Buffer.byteLength(s));return {p50:pct(b,.5),p95:pct(b,.95),max:Math.max(...b),total:b.reduce((x,y)=>x+y,0)};};
const memory=()=>{const {heapUsed,rss}=process.memoryUsage();return {heapUsed,rss};};
// One fresh process per population/mode, same live object representation in both arms.
export function compare(population,stress){
 assert.ok([14,100,1000].includes(population));const states=Array.from({length:population},(_,i)=>initial(i+1));let previous=0;const rows=[];
 for(const horizon of [200,600,1000]){
  global.gc?.();let peak=memory();const ticks=[];
  const update=measure(()=>{for(let tick=previous+1;tick<=horizon;tick++){const t=performance.now();for(const s of states)advance(s,tick,stress);ticks.push(performance.now()-t);if(tick%10===0){const m=memory();peak={heapUsed:Math.max(peak.heapUsed,m.heapUsed),rss:Math.max(peak.rss,m.rss)};}}});
  global.gc?.();const live=memory();const codecs=[['object',encode,JSON.parse],['tuple',pack,unpack]];const result={};let digest;
  // Alternate measurement order to reduce systematic warm-cache bias.
  if(horizon===600)codecs.reverse();
  for(const [name,enc,dec] of codecs){global.gc?.();const before=memory();const e=measure(()=>states.map(s=>enc(s)));const afterEncode=memory();const d=measure(()=>e.value.map(x=>dec(x)));const afterDecode=memory();
   const canonical=d.value.map(encode);const h=sha('['+canonical.join(',')+']');if(digest===undefined)digest=h;else assert.equal(h,digest);
   for(let i=0;i<states.length;i++)assert.deepEqual(d.value[i],states[i]);
   const r=measure(()=>e.value.map((x,i)=>name==='tuple'?restoreTuple(x,i+1,horizon,stress):restore(x,i+1,horizon,stress)));const afterRestore=memory();
   const continuation=measure(()=>{for(let i=0;i<states.length;i++){const a=structuredClone(states[i]),b=r.value[i];for(let t=horizon+1;t<=horizon+8;t++){advance(a,t,stress);advance(b,t,stress);}assert.equal(encode(a),encode(b));}});
   result[name]={bytes:stats(e.value),encodeMs:e.wallMs,encodeCpuMs:e.cpuMs,decodeMs:d.wallMs,decodeCpuMs:d.cpuMs,replayRestoreMs:r.wallMs,replayRestoreCpuMs:r.cpuMs,continuationMs:continuation.wallMs,before,afterEncode,afterDecode,afterRestore};
  }
  assert.ok(result.tuple.bytes.max<=CAP);if(!stress)assert.ok(result.tuple.bytes.p50<=8192);
  const row={population,stress,horizon,intervalTicks:horizon-previous,digest,evictions:states.reduce((x,s)=>x+s.metrics.evictions,0),updateMs:update.wallMs,updateCpuMs:update.cpuMs,tickP95Ms:pct(ticks,.95),tickMaxMs:Math.max(...ticks),sampledUpdatePeak:peak,liveAfterGc:live,gcExposed:typeof global.gc==='function',...result};rows.push(row);console.log('GAIA_ICCC_COMPACT_BUDGET '+JSON.stringify(row));previous=horizon;
 }return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)compare(Number(process.argv[2]),process.argv[3]==='stress');
