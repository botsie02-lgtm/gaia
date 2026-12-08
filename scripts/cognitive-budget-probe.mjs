// Synthetic diagnostic only. Not ICCC policy, predictor, or World integration.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
const LIMIT=32768, T=32, E=64;
const hash=s=>createHash('sha256').update(s).digest('hex');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const encode=s=>JSON.stringify(canonical(s));
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const key=t=>t.key;
const topic=(k,tick)=>({key:k,firstTick:tick,lastEvidenceTick:tick,retryAt:tick,status:0,attempts:0,successes:0,consecutiveNoGain:0,outcomeCounts:[0,0,0,0],olderLoss:Array(8).fill(0),recentLoss:Array(8).fill(0),sampleCount:0,lastResolvedSignature:0,evidenceRefs:[]});
export function initial(ownerId){return {version:1,configVersion:1,worldScope:'synthetic-budget-v1',ownerId,lastObservedTick:0,lastResolvedTick:0,nextInvestigationSequence:1,topics:[],novelty:Array(64).fill(0),active:null,pending:null,rollingActionBudget:{epoch:0,attempts:0,probeAttempts:0},recentEvidence:[],metrics:{evictions:0,deferred:0,resolved:0}};}
const stamp=(s,tick,k)=>({ownerId:s.ownerId,logicalTick:tick,kind:0,semanticTarget:k,signature:(tick+k)%65536,actionSequenceOrObservationIndex:0,origin:0,evidenceValue:k%4,supersedesRefOrNull:null});
const inc=n=>Math.min(n+1,65535);
export function admit(s,k,tick){let t=s.topics.find(x=>key(x)===k);if(t)return t;
 if(s.topics.length===T){const eligible=s.topics.filter(x=>x.key!==s.active?.topicKey&&x.key!==s.pending?.topicKey);
  eligible.sort((a,b)=>Number(b.status===1&&b.retryAt<=tick)-Number(a.status===1&&a.retryAt<=tick)||a.lastEvidenceTick-b.lastEvidenceTick||a.key-b.key);
  if(!eligible.length){s.metrics.deferred=inc(s.metrics.deferred);return null;}
  s.topics.splice(s.topics.indexOf(eligible[0]),1);s.metrics.evictions=inc(s.metrics.evictions);}
 t=topic(k,tick);s.topics.push(t);s.topics.sort((a,b)=>a.key-b.key);return t;}
export function advance(s,tick,stress){assert.equal(tick,s.lastObservedTick+1);s.lastObservedTick=tick;
 const epoch=Math.floor(tick/16);if(s.rollingActionBudget.epoch!==epoch)s.rollingActionBudget={epoch,attempts:0,probeAttempts:0};
 if(s.pending){assert.equal(s.pending.expectedObservationTick,tick);assert.equal(s.pending.ownerId,s.ownerId);assert.equal(s.active.sequence,s.pending.investigationSequence);s.lastResolvedTick=tick;s.metrics.resolved=inc(s.metrics.resolved);s.pending=null;s.active=null;}
 const k=(tick+s.ownerId)%(stress?96:8),e=stamp(s,tick,k),t=admit(s,k,tick);
 s.recentEvidence.push(e);if(s.recentEvidence.length>E)s.recentEvidence.shift();s.novelty[k%64]=inc(s.novelty[k%64]);
 if(t){t.lastEvidenceTick=tick;t.attempts=inc(t.attempts);t.sampleCount=inc(t.sampleCount);t.outcomeCounts[k%4]=inc(t.outcomeCounts[k%4]);t.olderLoss.shift();t.olderLoss.push(t.recentLoss.shift());t.recentLoss.push((tick*17)%1025);t.evidenceRefs=[...t.evidenceRefs.slice(-1),tick];t.status=tick%3===0?1:0;t.retryAt=tick;}
 if(t&&tick%16===0){const sequence=s.nextInvestigationSequence++;s.active={ownerId:s.ownerId,sequence,topicKey:k,originEvidence:e,createdTick:tick,expiryTick:tick+32,attemptsLeft:3,localTarget:k,predicate:0,status:0};s.pending={ownerId:s.ownerId,investigationSequence:sequence,plannedTick:tick,topicKey:k,requestedAction:{kind:0,target:k},predictedDistributionQ:[256,256,256,256],expectedObservationTick:tick+1,committedEndpointOrReceipt:{sequence,tick}};s.rollingActionBudget.attempts++;s.rollingActionBudget.probeAttempts++;}
}
// Restore accepts only this fixture's canonical reachable states: regenerate
// independently from deterministic inputs at benchmark checkpoint, not a
// general ICCC deserializer. Explicit owner/scope/sequence and bytes checks.
export function restore(raw,owner,tick,stress){assert.ok(Buffer.byteLength(raw)<=LIMIT);const s=JSON.parse(raw);assert.equal(s.ownerId,owner);assert.equal(s.worldScope,'synthetic-budget-v1');assert.equal(s.lastObservedTick,tick);assert.ok(int(s.nextInvestigationSequence,1));assert.ok(s.topics.length<=T&&s.recentEvidence.length<=E&&s.novelty.length===64);assert.equal(encode(s),raw);
 const expected=initial(owner);for(let i=1;i<=tick;i++)advance(expected,i,stress);assert.equal(encode(expected),raw,'fixture replay mismatch');return s;}
const pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
export function benchmark(population,stress){const states=Array.from({length:population},(_,i)=>initial(i+1));let previous=0;const out=[];
 for(const horizon of [200,600,1000]){const wall=performance.now(),cpu=process.cpuUsage(),heapStart=process.memoryUsage().heapUsed;let heapPeak=heapStart,rssPeak=process.memoryUsage().rss;const tickTimes=[];
  for(let tick=previous+1;tick<=horizon;tick++){const start=performance.now();for(const s of states)advance(s,tick,stress);tickTimes.push(performance.now()-start);if(tick%10===0){const m=process.memoryUsage();heapPeak=Math.max(heapPeak,m.heapUsed);rssPeak=Math.max(rssPeak,m.rss);}}
  const runMs=performance.now()-wall,usage=process.cpuUsage(cpu),enc=performance.now(),raw=states.map(encode),encodeMs=performance.now()-enc,sizes=raw.map(x=>Buffer.byteLength(x));assert.ok(Math.max(...sizes)<=LIMIT);
  const rt=performance.now(),restored=raw.map((x,i)=>restore(x,i+1,horizon,stress)),restoreMs=performance.now()-rt;
  // Verify exact short continuation without modifying the measured trajectory.
  for(let i=0;i<states.length;i++){const a=structuredClone(states[i]),b=restored[i];for(let t=horizon+1;t<=horizon+8;t++){advance(a,t,stress);advance(b,t,stress);}assert.equal(encode(a),encode(b));}
  const row={population,stress,horizon,intervalTicks:horizon-previous,ownerBytesP50:pct(sizes,.5),ownerBytesP95:pct(sizes,.95),ownerBytesMax:Math.max(...sizes),totalOwnerBytes:sizes.reduce((a,b)=>a+b,0),runMs,cpuMs:(usage.user+usage.system)/1000,tickMsP95:pct(tickTimes,.95),tickMsMax:Math.max(...tickTimes),heapStart,heapPeak,rssPeak,encodeMs,fixtureReplayRestoreMs:restoreMs,evictions:states.reduce((n,s)=>n+s.metrics.evictions,0),digest:hash('['+raw.join(',')+']')};out.push(row);console.log('GAIA_ICCC_SYNTHETIC_BUDGET '+JSON.stringify(row));previous=horizon;}
 return out;}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const n=Number(process.argv[2]);assert.ok([14,100,1000].includes(n));benchmark(n,process.argv[3]==='stress');}
