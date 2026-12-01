import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createWorld, stepWorld, snapshot } from '../.sim-test/world.js';
import { captureTurnover, auditTurnoverBoundary } from '../.sim-test/diagnostics/turnover-audit.js';
import { fractional, fixture, paired, request, conserve, WASTE, BODY } from './benchmark-water-turnover-performance.mjs';
import { clonePair, compactWaste, partition, semanticConsumption, orderedNonWaste } from './waste-consolidation-experiment.mjs';
const timer=fn=>{const t=performance.now();const value=fn();return {ms:performance.now()-t,value};};
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const sha=x=>createHash('sha256').update(x).digest('hex');
const heap=()=>process.memoryUsage().heapUsed;
const repeat=(fn,key)=>{const warm=fn(),rows=[fn(),fn(),fn()];if(key)for(const r of rows)assert.equal(r[key],warm[key]);return rows;};
const med=(rows,key)=>median(rows.map(r=>r[key]));
function rawHour(s=fixture()){
 const initial=paired(s),origin=s.consumption.getWaterTurnover(2).throughMs;
 const beforeHeap=heap(),t=timer(()=>{
  for(let i=0;i<3600;i++)s.consumption.advanceWaterTurnover(request(s,origin+i*1000,origin+(i+1)*1000));
 });
 const afterHeap=heap(),end=paired(s);conserve(initial.inventory,end.inventory);
 return {ms:t.ms,beforeHeap,afterHeap,samples:end.inventory.samples.length,revision:end.inventory.revision,
  digest:sha(JSON.stringify(end)),end};
}
function summarizeProfile(rows){
 const out={elapsedMs:med(rows,'elapsedMs'),heapBefore:med(rows,'heapBefore'),heapAfter:med(rows,'heapAfter'),
  initialSamples:rows[0].initialSamples,samples:rows[0].samples,initialRevision:rows[0].initialRevision,revision:rows[0].revision,
  bodySamples:rows[0].bodySamples,wasteSamples:rows[0].wasteSamples,lossKg:rows[0].lossKg,carry:rows[0].carry,stats:{}};
 for(const k of ['positive','zero']){
  const buckets=rows.map(r=>r.stats[k]),n=buckets[0].count;
  out.stats[k]={count:n,operations:buckets[0].operations,bodyOwnerCalls:buckets[0].bodyOwnerCalls,wasteOwnerCalls:buckets[0].wasteOwnerCalls,
   totalMs:med(buckets,'ms'),commitMs:med(buckets,'commitMs'),ownerMs:med(buckets,'ownerMs'),
   bodyOwnerMs:med(buckets,'bodyOwnerMs'),wasteOwnerMs:med(buckets,'wasteOwnerMs'),
   outsideCommitMs:median(buckets.map(b=>b.ms-b.commitMs)),
   residualMs:median(buckets.map(b=>b.ms-b.commitMs-b.ownerMs)),
   meanIntervalUs:median(buckets.map(b=>1000*b.ms/n))};
 }
 return out;
}
function queryCosts(s){
 const inv=s.inventory,c=s.consumption,fixed=paired(s);let sink=0;
 const bodyMs=timer(()=>{for(let i=0;i<2000;i++)sink+=inv.forOwner(BODY).length;}).ms;
 const wasteMs=timer(()=>{for(let i=0;i<2000;i++)sink+=inv.forOwner(WASTE).length;}).ms;
 const wasteMassMs=timer(()=>{for(let i=0;i<2000;i++)sink+=c.wasteMassKg(WASTE);}).ms;
 const inventorySnapshotMs=timer(()=>{for(let i=0;i<200;i++)sink+=inv.snapshot().samples.length;}).ms;
 const consumptionSnapshotMs=timer(()=>{for(let i=0;i<200;i++)sink+=c.snapshot().bodies.length;}).ms;
 const serializationMs=timer(()=>{for(let i=0;i<200;i++)sink+=JSON.stringify(fixed).length;}).ms;
 assert.ok(sink>0);
 return {bodyMs,wasteMs,wasteMassMs,inventorySnapshotMs,consumptionSnapshotMs,serializationMs,
  serializedBytes:Buffer.byteLength(JSON.stringify(fixed))};
}
export function standaloneProfile(){
 const raw=repeat(()=>rawHour(),'digest');
 const prof=repeat(()=>fractional({profile:true}).row,'digest');
 assert.equal(raw[0].digest,prof[0].digest);
 // One expensive independent audited pass, kept separate from production/profile timing.
 const audited=fractional({audited:true}).row;assert.equal(audited.digest,raw[0].digest);
 const original=fractional().s;
 const heapBeforeCompaction=heap(),compact=clonePair(original),t=timer(()=>compactWaste(compact,WASTE)),heapAfterCompaction=heap();
 assert.deepEqual(t.value,{pairs:125,batches:7});
 assert.equal(compact.inventory.snapshot().samples.length,2);
 assert.equal(compact.inventory.revision,133);
 assert.deepEqual(semanticConsumption(compact.consumption),semanticConsumption(original.consumption));
 assert.deepEqual(orderedNonWaste(compact.inventory.snapshot()),orderedNonWaste(original.inventory.snapshot()));
 assert.deepEqual(partition(compact.inventory.snapshot()),partition(original.inventory.snapshot()));
 const before=repeat(()=>queryCosts(original)),after=repeat(()=>queryCosts(compact));
 const summarize=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,med(rows,k)]));
 const nextBefore=repeat(()=>rawHour(clonePair(original)),'digest'),nextAfter=repeat(()=>rawHour(clonePair(compact)),'digest');
 assert.deepEqual(partition(nextBefore[0].end.inventory),partition(nextAfter[0].end.inventory));
 assert.deepEqual(orderedNonWaste(nextBefore[0].end.inventory),orderedNonWaste(nextAfter[0].end.inventory));
 const {inventoryRevision:rb,...cb}=nextBefore[0].end.consumption,{inventoryRevision:ra,...ca}=nextAfter[0].end.consumption;
 assert.deepEqual(cb,ca);assert.equal(ra-rb,7);
 const contBefore=repeat(()=>fractional({profile:true,state:clonePair(original)}).row,'digest');
 const contAfter=repeat(()=>fractional({profile:true,state:clonePair(compact)}).row,'digest');
 assert.equal(contBefore[0].digest,nextBefore[0].digest);assert.equal(contAfter[0].digest,nextAfter[0].digest);
 const row={node:process.version,rawMs:med(raw,'ms'),auditedMs:audited.elapsedMs,profile:summarizeProfile(prof),
  compaction:{...t.value,ms:t.ms,heapBefore:heapBeforeCompaction,heapAfter:heapAfterCompaction,
   beforeSamples:127,afterSamples:2,beforeRevision:126,afterRevision:133},
  costsBefore:summarize(before),costsAfter:summarize(after),
  continuation:{rawBeforeMs:med(nextBefore,'ms'),rawAfterMs:med(nextAfter,'ms'),
   heapBeforeUncompacted:med(nextBefore,'beforeHeap'),heapAfterUncompacted:med(nextBefore,'afterHeap'),
   heapBeforeCompacted:med(nextAfter,'beforeHeap'),heapAfterCompacted:med(nextAfter,'afterHeap'),
   before:summarizeProfile(contBefore),after:summarizeProfile(contAfter)}};
 console.log('GAIA_TURNOVER_PERF_STANDALONE '+JSON.stringify(row));return row;
}
export const worldOptions={agentMode:'motivated',resourceMode:'physical',
 biology:{initial:{hunger:0,thirst:.95,fatigue:0,condition:1}},
 perceptionRange:2,memoryCapacity:512,tickDurationSeconds:60,thermal:true,eventCapacity:4096,
 drinking:{sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6}};
export const rate={lossMilligramsPerHour:500000};
export const worldFixtures=[
 {label:'demo',ticks:40,options:worldOptions},
 {label:'repeated',ticks:60,options:{...worldOptions,thermal:false,adaptive:true,perceptionRange:0,tickDurationSeconds:3600,
  drinking:{...worldOptions.drinking,sources:[{x:24,y:16,massKg:2,temperatureC:20}],bodyCapacityKg:.5}}}
];
export function worldRegistry(w){
 return {owners:[
  {ownerId:'hub:'+w.hub.id,role:'other'},
  ...w.deposits.map(d=>({ownerId:'deposit:'+d.id,role:'other'})),
  ...w.structures.map(s=>({ownerId:'structure:'+s.id,role:'other'})),
  ...w.agents.map(a=>({ownerId:'agent:'+a.id,role:'other'})),
  ...w.waterSources.map(s=>({ownerId:'deposit:'+s.id,role:'potable-source'})),
  ...w.agents.map(a=>({ownerId:'body-water:'+a.id,role:'body-water'})),
  ...w.agents.map(a=>({ownerId:'waste-water:'+a.id,role:'waste-water'})),
 ]};
}
export function worldRun(f,enabled,mode='raw'){
 const w=createWorld(42,{...f.options,waterTurnover:enabled?rate:false}),inv=w.physicalInventory,c=w.consumption;
 const initial=inv.snapshot(),heapBefore=heap(),original=c.advanceWaterTurnover;
 let observerMs=0,authorityMs=0,positive=0,zero=0,positiveMs=0,zeroMs=0;
 if(enabled&&mode!=='raw')c.advanceWaterTurnover=function(req){
  let before,reg;
  if(mode==='audit'){const t=performance.now();reg=worldRegistry(w);before=captureTurnover(inv,c,reg);observerMs+=performance.now()-t;}
  const t=performance.now(),r=original.call(this,req),ms=performance.now()-t;
  authorityMs+=ms;if(r.massKg>0){positive++;positiveMs+=ms;}else{zero++;zeroMs+=ms;}
  if(mode==='audit'){const start=performance.now();auditTurnoverBoundary(before,captureTurnover(inv,c,reg),reg,req,r);observerMs+=performance.now()-start;}
  return r;
 };
 const elapsed=timer(()=>{for(let i=0;i<f.ticks;i++)stepWorld(w);});
 if(mode!=='raw')delete c.advanceWaterTurnover;
 const heapAfter=heap(),final=inv.snapshot(),error=conserve(initial,final);
 const count=role=>final.samples.filter(s=>s.ownerId.startsWith(role+':')).length;
 const waterKg=role=>final.samples.filter(s=>s.ownerId.startsWith(role+':')&&s.materialId==='water').reduce((n,s)=>n+s.massKg,0);
 const events=w.history.query({kind:'biology.water_lost'}),drinks=w.history.query({kind:'biology.drunk'});
 if(enabled&&mode!=='raw'){assert.equal(positive,events.length);assert.equal(positive+zero,w.agents.length*f.ticks);}
 const text=snapshot(w);
 const snapshotMs=timer(()=>{for(let i=0;i<20;i++)snapshot(w);}).ms;
 return {label:f.label,enabled,mode,ticks:f.ticks,agents:w.agents.length,ms:elapsed.ms,observerMs,authorityMs,positiveMs,zeroMs,
  positive:events.length,zero:enabled?w.agents.length*f.ticks-events.length:0,drinks:drinks.length,
  initialSamples:initial.samples.length,samples:final.samples.length,bodySamples:count('body-water'),wasteSamples:count('waste-water'),
  bodyKg:waterKg('body-water'),wasteKg:waterKg('waste-water'),sourceKg:w.waterSources.reduce((n,s)=>n+s.availableKg,0),
  revisions:inv.revision,cursor:inv.nextSampleId,heapBefore,heapAfter,snapshotMs,serializedBytes:Buffer.byteLength(text),energyErrorJ:error,digest:sha(text)};
}
export function worldProfile(){
 const rows=[];
 for(const f of worldFixtures){
  // Warm both modes, alternate order in the three measured repeats.
  const warm=[worldRun(f,false),worldRun(f,true)],groups=[[],[]];
  for(let i=0;i<3;i++)for(const j of i%2?[1,0]:[0,1]){
   const row=worldRun(f,!!j);assert.equal(row.digest,warm[j].digest);groups[j].push(row);
  }
  for(const group of groups){
   const row={...group[0],ms:med(group,'ms'),snapshotMs:med(group,'snapshotMs'),heapBefore:med(group,'heapBefore'),heapAfter:med(group,'heapAfter')};
   rows.push(row);console.log('GAIA_TURNOVER_PERF_WORLD '+JSON.stringify(row));
  }
  const instrumented=worldRun(f,true,'profile');assert.equal(instrumented.digest,warm[1].digest);
  console.log('GAIA_TURNOVER_PERF_WORLD_PROFILE '+JSON.stringify(instrumented));
  if(f.label==='demo'){
   const audited=worldRun(f,true,'audit');assert.equal(audited.digest,warm[1].digest);
   console.log('GAIA_TURNOVER_PERF_WORLD_AUDIT '+JSON.stringify(audited));
  }
 }
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){standaloneProfile();worldProfile();}
