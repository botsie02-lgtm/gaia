import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WasteMaintenance } from '../.sim-test/inventory/maintenance/index.js';
import { verifyMaintenanceBoundary } from '../.sim-test/inventory/maintenance/verify.js';
import { createWorld,stepWorld,snapshot } from '../.sim-test/world.js';
import { fractional,conserve,paired } from './benchmark-water-turnover-performance.mjs';
import { clonePair,partition,semanticConsumption,orderedNonWaste } from './waste-consolidation-experiment.mjs';
import { setup,water,body,reg,Q } from './benchmark-turnover.mjs';
import { worldFixtures,rate } from './profile-water-turnover.mjs';
const med=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const timer=fn=>{const t=performance.now();const value=fn();return {ms:performance.now()-t,value};};
const capture=(s,m)=>({...paired(s),cursor:m.snapshot()});
const make=s=>WasteMaintenance.initialize({...s,trustedPairedAuthority:true});
const eligible=s=>s.consumption.snapshot().waterTurnover.wasteOwners;
const counts=inv=>({samples:inv.samples.length,waste:inv.samples.filter(s=>s.ownerId.startsWith('waste-water:')).length,
 body:inv.samples.filter(s=>s.ownerId.startsWith('body-water:')).length,revision:inv.revision,cursor:inv.nextSampleId});
function maintenance(s,m,boundary,owners,protect,budget,audit){
 const request={boundary:{...boundary,expectedInventoryRevision:s.inventory.revision},eligibleOwners:owners,
  protectedSampleIds:protect,...budget};
 const before=audit?capture(s,m):null,t=timer(()=>m.run(request)),receipt=t.value;
 assert.ok(receipt.status==='committed'||receipt.status==='noop');
 const verification=audit?timer(()=>verifyMaintenanceBoundary(before,capture(s,m),request,receipt)):null;
 return {receipt,ms:t.ms,auditMs:verification?.ms??0,energyErrorJ:verification?.value.energyErrorJ??0};
}
const budget={maxOwners:4,maxPairs:32,maxPairsPerOwner:8};
function serialize(s,m){
 const fixed={...paired(s),...(m?{maintenance:m.snapshot()}:{})};
 const t=timer(()=>{for(let i=0;i<200;i++)JSON.stringify({...paired(s),...(m?{maintenance:m.snapshot()}:{})});});
 return {serializeMs:t.ms,bytes:Buffer.byteLength(JSON.stringify(fixed))};
}
const fixedOwners=['waste-water:10','waste-water:11','waste-water:12','waste-water:13'];
function skewed(){
 const samples=fixedOwners.flatMap((o,i)=>Array.from({length:[256,64,32,8][i]},(_,j)=>water(Q,o,j%2?12:42)));
 return setup(samples,[body()],[reg(2,123457,fixedOwners[0])],fixedOwners);
}
function fragmentRun(original,phases,protect,audit=false){
 const s=clonePair(original),m=make(s),owners=eligible(s),initial=paired(s);
 let ms=0,auditMs=0,combinations=0,batches=0,visits=0,noops=0,maxError=0;
 const visitCounts=Object.fromEntries(owners.map(o=>[o,0]));
 const initialHeap=process.memoryUsage().heapUsed;
 for(let i=1;i<=phases;i++){
  // Explicit synthetic completed boundary labels; no biological time advances
  // during this detached maintenance-only experiment.
  const r=maintenance(s,m,{phase:'ready',tick:i,completedTick:i},owners,protect,budget,audit);
  ms+=r.ms;auditMs+=r.auditMs;maxError=Math.max(maxError,Math.abs(r.energyErrorJ));
  combinations+=r.receipt.combinations;visits+=r.receipt.attempts.length;
  for(const a of r.receipt.attempts){visitCounts[a.ownerId]++;if(a.status==='committed')batches++;else noops++;}
 }
 const finalHeap=process.memoryUsage().heapUsed,final=paired(s);
 const error=conserve(initial.inventory,final.inventory);
 assert.deepEqual(partition(initial.inventory),partition(final.inventory));
 assert.deepEqual(final.consumption,{...initial.consumption,inventoryRevision:final.inventory.revision});
 assert.equal(final.inventory.samples.length,initial.inventory.samples.length-combinations);
 assert.equal(final.inventory.revision,initial.inventory.revision+batches);
 for(const id of protect)assert.deepEqual(s.inventory.get(id),original.inventory.get(id));
 return {ms,auditMs,initial:counts(initial.inventory),final:counts(final.inventory),combinations,batches,visits,noops,visitCounts,
  energyErrorJ:error,maxBoundaryErrorJ:maxError,initialHeap,finalHeap,afterSerialization:serialize(s,m),
  digest:sha(capture(s,m))};
}
export function standalone(){
 const fixtures=[['fractional',fractional().s,20,[]],['skewed-mixed',skewed(),40,[1]]];
 const rows=[];
 for(const [label,s,phases,protect] of fixtures){
  const before=Array.from({length:3},()=>serialize(s,null));serialize(s,null);
  const warm=fragmentRun(s,phases,protect),runs=Array.from({length:3},()=>fragmentRun(s,phases,protect));
  const audited=fragmentRun(s,phases,protect,true);
  for(const r of [...runs,audited])assert.equal(r.digest,warm.digest);
  const row={label,phases,...runs[0],ms:med(runs.map(r=>r.ms)),initialHeap:med(runs.map(r=>r.initialHeap)),finalHeap:med(runs.map(r=>r.finalHeap)),
   auditedMaintenanceMs:audited.ms,auditMs:audited.auditMs,maxBoundaryErrorJ:audited.maxBoundaryErrorJ,
   beforeSerialization:{bytes:before[0].bytes,serializeMs:med(before.map(r=>r.serializeMs))},
   afterSerialization:{bytes:runs[0].afterSerialization.bytes,serializeMs:med(runs.map(r=>r.afterSerialization.serializeMs))}};
  rows.push(row);console.log('GAIA_WASTE_MAINTENANCE_STANDALONE '+JSON.stringify(row));
 }
 return rows;
}
function runWorld(f,enabled,audit=false){
 const w=createWorld(42,{...f.options,waterTurnover:rate}),s={inventory:w.physicalInventory,consumption:w.consumption};
 const m=enabled?make(s):null,owners=eligible(s),initial=paired(s),initialHeap=process.memoryUsage().heapUsed;
 let stepMs=0,maintenanceMs=0,auditMs=0,combinations=0,batches=0,visits=0,noops=0,maxError=0;
 const visitsByOwner=Object.fromEntries(owners.map(o=>[o,0]));
 for(let i=1;i<=f.ticks;i++){
  stepMs+=timer(()=>stepWorld(w)).ms;
  if(m){
   const boundary={phase:w.enhancedTick.phase,tick:w.tick,completedTick:w.enhancedTick.completedTick};
   const result=maintenance(s,m,boundary,owners,[],budget,audit);
   maintenanceMs+=result.ms;auditMs+=result.auditMs;maxError=Math.max(maxError,Math.abs(result.energyErrorJ));
   combinations+=result.receipt.combinations;
   for(const a of result.receipt.attempts){visits++;visitsByOwner[a.ownerId]++;if(a.status==='committed')batches++;else noops++;}
  }
 }
 const finalHeap=process.memoryUsage().heapUsed,final=paired(s),error=conserve(initial.inventory,final.inventory);
 const serialize=()=>JSON.stringify({world:JSON.parse(snapshot(w)),...(m?{maintenance:m.snapshot()}:{})});
 const text=serialize(),serializationMs=timer(()=>{for(let i=0;i<20;i++)serialize();}).ms;
 const drinks=w.history.query({kind:'biology.drunk'}),losses=w.history.query({kind:'biology.water_lost'});
 const semantic=sha({consumption:semanticConsumption(s.consumption),ordered:orderedNonWaste(final.inventory),partition:partition(final.inventory),
  agents:w.agents.map(a=>[a.id,a.x,a.y,a.biology,a.energy,a.resting,a.adaptiveState,a.lastOutcome.kind]),
  drinks:drinks.map(e=>[e.tick,e.actorId,e.details.sequence,e.details.massKg]),losses:losses.map(e=>[e.tick,e.actorId,e.details.massKg])});
 return {label:f.label,enabled,audit,ticks:f.ticks,stepMs,maintenanceMs,auditMs,totalMs:stepMs+maintenanceMs,
  initial:counts(initial.inventory),final:counts(final.inventory),combinations,batches,visits,noops,visitsByOwner,
  drinks:drinks.length,losses:losses.length,energyErrorJ:error,maxBoundaryErrorJ:maxError,
  initialHeap,finalHeap,serializationMs,bytes:Buffer.byteLength(text),semantic,digest:sha(text)};
}
export function worlds(){
 const rows=[];
 for(const f of worldFixtures){
  const warm=[runWorld(f,false),runWorld(f,true)],groups=[[],[]];
  for(let i=0;i<3;i++)for(const j of i%2?[1,0]:[0,1]){
   const r=runWorld(f,!!j);assert.equal(r.digest,warm[j].digest);groups[j].push(r);
  }
  assert.equal(warm[0].semantic,warm[1].semantic);
  assert.equal(warm[1].final.samples,warm[0].final.samples-warm[1].combinations);
  assert.equal(warm[1].final.revision,warm[0].final.revision+warm[1].batches);
  const audited=runWorld(f,true,true);assert.equal(audited.digest,warm[1].digest);
  for(const g of groups){
   const row={...g[0]};
   for(const key of ['stepMs','maintenanceMs','totalMs','initialHeap','finalHeap','serializationMs'])row[key]=med(g.map(x=>x[key]));
   if(row.enabled){row.auditedMaintenanceMs=audited.maintenanceMs;row.independentAuditMs=audited.auditMs;row.maxBoundaryErrorJ=audited.maxBoundaryErrorJ;}
   rows.push(row);console.log('GAIA_WASTE_MAINTENANCE_WORLD '+JSON.stringify(row));
  }
 }
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){standalone();worlds();}
