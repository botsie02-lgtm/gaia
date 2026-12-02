import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createWorld,stepWorld,snapshot} from '../.sim-test/world.js';
import {WasteMaintenance} from '../.sim-test/inventory/maintenance/index.js';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {partition,orderedNonWaste,semanticConsumption} from './waste-consolidation-experiment.mjs';
import {totals} from './integrated-maintenance-audit.mjs';
import {historyRepresentations} from './maintenance-history-encoding.mjs';
export const conservative={isolatedWaste:true,cadenceTicks:4,minFragmentsPerOwner:4,maxOwners:4,maxPairs:32,maxPairsPerOwner:8,protectedSampleIds:[]};
export const eager={...conservative,cadenceTicks:1,minFragmentsPerOwner:2};
export const base={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:.95,fatigue:0,condition:1}},
 perceptionRange:2,memoryCapacity:32,tickDurationSeconds:60,eventCapacity:4096,
 drinking:{sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6},
 waterTurnover:{lossMilligramsPerHour:500000},thermal:true};
export const mixed={...base,feeding:{sources:[{x:27,y:16,materialId:F.materialId,foodProfileId:F.id,massKg:8,temperatureC:25}],
 biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:6.4},
 biology:{initial:{hunger:.95,thirst:.95,fatigue:0,condition:1}},adaptive:true,discovery:true,searchRecovery:true};
export const make=(options,policy)=>createWorld(42,{...options,wasteMaintenance:policy});
const hash=x=>createHash('sha256').update(x).digest('hex');
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const time=fn=>{const t=performance.now(),value=fn();return {ms:performance.now()-t,value};};
const norm=r=>{if(!r)return r;const {inventoryRevision,movements,...fields}=r;return {...fields,movements:movements.map(m=>({massKg:m.massKg,whole:m.sourceSampleId===m.transferredSampleId}))};};
export function semantic(w){
 const inv=w.physicalInventory.snapshot();
 return {tick:w.tick,randomState:w.randomState,nextEntityId:w.nextEntityId,stats:w.stats,inventory:w.inventory,
  partition:partition(inv),orderedNonWaste:orderedNonWaste(inv),consumption:semanticConsumption(w.consumption),
  agents:w.agents.map(a=>{const {lastOutcome,...other}=a;return {...other,lastOutcome:lastOutcome?{...lastOutcome,
   ...(lastOutcome.drinking?{drinking:norm(lastOutcome.drinking)}:{}),
   ...(lastOutcome.feeding?{feeding:norm(lastOutcome.feeding)}:{}),
   ...(lastOutcome.waterTurnover?{waterTurnover:norm(lastOutcome.waterTurnover)}:{})}:undefined};}),
  deposits:w.deposits,structures:w.structures};
}
export function profile(options,ticks,policy,profiled=false){
 const w=make(options,policy),inv=w.physicalInventory,initial=totals(inv.snapshot()),archive=[...w.history.query()];
 const originalRun=WasteMaintenance.prototype.run,originalOwner=inv.forOwner,originalAppend=w.history.append,originalSnapshot=w.consumption.snapshot;
 let schedulerMs=0,preSchedulerLookupMs=0,preSchedulerLookups=0,wasteLookupMs=0,wasteLookups=0,
 historyMs=0,allAppendMs=0,combines=0,batches=0,calls=0,visits=0,checks=0,inScheduler=false,seenScheduler=false,
 inConsumptionSnapshot=false,controllerSnapshotMs=0,eligibilityWindowMs=0,eligibilityLookupMs=0,
 eligibilityOwnersScanned=0,eligibilityFragmentsScanned=0,eligibilityStart=null;
 const finishEligibility=()=>{if(eligibilityStart!==null){eligibilityWindowMs+=performance.now()-eligibilityStart;eligibilityStart=null;}};
 if(profiled){
  WasteMaintenance.prototype.run=function(q){
   finishEligibility();inScheduler=true;seenScheduler=true;let r;const t=performance.now();
   try{r=originalRun.call(this,q);}finally{schedulerMs+=performance.now()-t;inScheduler=false;}
   calls++;combines+=r.combinations;visits+=r.attempts.length;batches+=r.attempts.filter(a=>a.status==='committed').length;return r;
  };
  w.consumption.snapshot=function(){
   if(w.enhancedTick.phase!=='maintenance'||inScheduler||seenScheduler)return originalSnapshot.call(this);
   inConsumptionSnapshot=true;const t=performance.now();
   try{return originalSnapshot.call(this);}finally{controllerSnapshotMs+=performance.now()-t;inConsumptionSnapshot=false;}
  };
  inv.forOwner=function(owner){
   if(w.enhancedTick.phase!=='maintenance'||inScheduler||seenScheduler)return originalOwner.call(this,owner);
   const eligibleScan=!inConsumptionSnapshot&&owner.startsWith('waste-water:');
   const t=performance.now();if(eligibleScan&&eligibilityStart===null)eligibilityStart=t;
   const r=originalOwner.call(this,owner),ms=performance.now()-t;
   preSchedulerLookupMs+=ms;preSchedulerLookups++;
   if(owner.startsWith('waste-water:')){wasteLookupMs+=ms;wasteLookups++;}
   if(eligibleScan){eligibilityLookupMs+=ms;eligibilityOwnersScanned++;eligibilityFragmentsScanned+=r.length;}
   return r;
  };
  w.history.append=function(q){
   const t=performance.now(),r=originalAppend.call(this,q),ms=performance.now()-t;
   allAppendMs+=ms;if(q.kind==='inventory.waste_maintenance')historyMs+=ms;
   archive.push(r);return r;
  };
 }
 let totalMs;
 try{totalMs=time(()=>{for(let i=1;i<=ticks;i++){seenScheduler=false;stepWorld(w);if(profiled)finishEligibility();
  if(policy&&i%policy.cadenceTicks===0)checks++;
 }}).ms;}finally{if(profiled){delete inv.forOwner;delete w.history.append;delete w.consumption.snapshot;WasteMaintenance.prototype.run=originalRun;}}
 const final=inv.snapshot(),end=totals(final);assert.deepEqual(end.mass,initial.mass);
 const energyErrorJ=Math.abs(end.energy-initial.energy);assert.ok(energyErrorJ<=1e-12*initial.energy);
 const text=snapshot(w),parsed=JSON.parse(text);
 const serializationMs=time(()=>{for(let i=0;i<20;i++)snapshot(w);}).ms;
 const invSerializationMs=time(()=>{for(let i=0;i<20;i++)JSON.stringify(inv.snapshot());}).ms;
 const historySerializationMs=time(()=>{for(let i=0;i<20;i++)JSON.stringify(w.history.snapshot());}).ms;
 const gz=time(()=>gzipSync(text));assert.equal(gunzipSync(gz.value).toString(),text);
 const events=w.history.query();
 if(profiled)assert.deepEqual(events,archive.slice(-w.history.capacity));
 if(profiled&&policy)assert.equal(eligibilityOwnersScanned,checks*w.agents.length);
 const storage=profiled?historyRepresentations(archive):null;
 const eventSummary=profiled?hash(JSON.stringify(archive.filter(e=>e.kind!=='inventory.waste_maintenance').map(e=>[e.tick,e.kind,e.actorId,e.targetId,e.details?.massKg,e.details?.sequence,e.details?.thirstRelief,e.details?.hungerRelief]))):null;
 return {ticks,profiled,totalMs,schedulerMs,preSchedulerLookupMs,preSchedulerLookups,wasteLookupMs,wasteLookups,historyMs,allAppendMs,
  controllerSnapshotMs,eligibilityWindowMs,eligibilityLookupMs,eligibilityOwnersScanned,eligibilityFragmentsScanned,
  combines,batches,calls,visits,checks,serializationMs,invSerializationMs,historySerializationMs,
  samples:final.samples.length,waste:final.samples.filter(s=>s.ownerId.startsWith('waste-water:')).length,
  revision:final.revision,cursor:final.nextSampleId,bytes:Buffer.byteLength(text),inventoryBytes:bytes(parsed.physicalInventory),
  historyBytes:bytes(parsed.history),maintenanceStateBytes:parsed.wasteMaintenanceState?bytes(parsed.wasteMaintenanceState):0,
  retainedMaintenanceBytes:bytes(events.filter(e=>e.kind==='inventory.waste_maintenance'))-2,
  retainedEvents:events.length,evictedEvents:w.history.snapshot().nextEventId-1-events.length,
  gzipWorldBytes:gz.value.length,gzipWorldMs:gz.ms,energyErrorJ,storage,eventSummary,
  semantic:hash(JSON.stringify(semantic(w))),digest:hash(text)};
}
export function benchmark({long=true,repeats=1}={}){
 const scenarios=[['thermal-demo',base,40],['mixed-recovery',mixed,100],
  ...(long?[['thermal-long',base,400],['mixed-long',mixed,600]]:[])];
 const modes=[['off',false],['eager',eager],['conservative',conservative]],out=[];
 for(const [label,options,ticks] of scenarios){
  const warm=modes.map(([,policy])=>profile(options,ticks,policy)),raw=modes.map(()=>[]);
  for(let i=0;i<repeats;i++)for(const j of i%2?[2,1,0]:[0,1,2]){
   const r=profile(options,ticks,modes[j][1]);assert.equal(r.digest,warm[j].digest);raw[j].push(r);
  }
  const prof=modes.map(([,policy])=>profile(options,ticks,policy,true));
  for(let j=0;j<modes.length;j++){
   const p=prof[j],r=raw[j][0];assert.equal(p.digest,r.digest);
   assert.equal(r.semantic,raw[0][0].semantic);assert.equal(p.eventSummary,prof[0].eventSummary);
   assert.equal(r.samples,raw[0][0].samples-p.combines);
   assert.equal(r.revision,raw[0][0].revision+p.batches);
   assert.equal(r.cursor,raw[0][0].cursor+p.combines);
   const row={label,mode:modes[j][0],repeats,...p,rawMs:median(raw[j].map(x=>x.totalMs)),
    rawSerializationMs:median(raw[j].map(x=>x.serializationMs))};
   out.push(row);console.log('GAIA_INTEGRATED_MAINTENANCE_BENCH '+JSON.stringify(row));
  }
 }
 return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)benchmark({repeats:3});
