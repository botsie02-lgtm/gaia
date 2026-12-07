/** Nutrition-enabled, split-only World observer. No policy inputs or mutations
 * except temporary instance-local wrappers, always detached in finally.
 * Ordinary/discovery/adaptive/combined policies only; recovery is a distinct controller. */
import {createWorld,stepWorld,snapshot,AGENT_COUNT} from '../world.js';
import type {WorldOptions} from '../world.js';
import type {World,Agent,Position} from '../model.js';
import type {PersistentSample} from '../inventory/index.js';
import type {FeedingReceipt,DrinkingReceipt,WaterTurnoverReceipt} from '../biology/consumption/index.js';
import type {ConsumptionBoundary} from './consumption-audit.js';
import {captureNutrition,inspectNutritionBoundary,auditFeedingBoundary,auditNutritionDrink,auditNutritionTurnover,auditNutritionTime} from './nutrition-audit.js';
import type {NutritionOwnerRegistry,NutritionOwnerRole} from './nutrition-audit.js';
import {advanceBiology} from '../biology/index.js';
import type {ActivityOutcome} from '../biology/index.js';
import {resolveAdaptiveFeedback,restoreAdaptiveState} from '../agents/motivations/adaptive.js';
import type {AdaptiveState,AdaptiveFeedback} from '../agents/motivations/adaptive.js';
import type {ResolvedAction} from '../world-biology.js';

const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function check(ok:unknown,m:string):asserts ok{if(!ok)throw Error('Integrated feeding audit: '+m);}
const recoveryScope='excludes search-recovery arbitration; use a dedicated recovery-enabled feeding audit';
function requireLegacyArbitration(w:World):void {
 check(!w.digestiveSolvent,'excludes digestive solvent provisioning');
 check(w.wasteMaintenance===undefined,'excludes waste maintenance');
 check(w.searchRecovery===undefined,recoveryScope);
}
const sum=<T>(a:readonly T[],f:(v:T)=>number)=>a.reduce((n,v)=>n+f(v),0);
const key=(p:Position)=>p.x+':'+p.y;
const adjacent=(p:Position,q:Position)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y)===1;
const kg=(s:readonly PersistentSample[],owner:string,material:string)=>sum(s.filter(x=>x.ownerId===owner&&x.materialId===material),x=>x.massKg);
const add=(r:Record<string,number>,k:string)=>{r[k]=(r[k]??0)+1;};
export function feedingRegistry(w:World):NutritionOwnerRegistry{
 const owners:{ownerId:string;roles: NutritionOwnerRole[]}[]=[];
 const register=(ownerId:string,role:NutritionOwnerRole)=>owners.push({ownerId,roles:[role]});
 register('hub:'+w.hub.id,'other');
 for(const d of w.deposits)register('deposit:'+d.id,'other');
 for(const s of w.structures)register('structure:'+s.id,'other');
 for(const s of w.foodSources??[])register('deposit:'+s.id,'food-source');
 for(const s of w.waterSources??[])register('deposit:'+s.id,'potable-source');
 for(const a of w.agents){register('agent:'+a.id,'other');register('body-water:'+a.id,'body-water');
  register('digestive-food:'+a.id,'digestive-food');if(w.waterTurnover)register('waste-water:'+a.id,'waste-water');}
 return {owners};
}
export function feedingCapture(w:World):ConsumptionBoundary{
 check(w.consumption&&w.physicalInventory&&w.feeding,'missing nutrition authority');
 return captureNutrition(w.physicalInventory,w.consumption,feedingRegistry(w));
}
function activity(w:World,o:ResolvedAction):ActivityOutcome{
 if(o.kind==='move'||o.kind==='harvest'||o.kind==='deliver')return {kind:'exertion',status:'succeeded',intensity:w.biology!.exertion[o.kind]};
 if(o.kind==='rest')return {kind:'rest',status:'succeeded'};
 return {kind:'idle',status:o.status};
}
type Calls={tick:number;feed?:FeedingReceipt|null;drink?:DrinkingReceipt|null;loss?:WaterTurnoverReceipt|null;biology?:ActivityOutcome;pending?:AdaptiveState};
export function attachFeedingObserver(w:World){
 // Reject unsupported controller and physical scope before installing any wrappers.
 requireLegacyArbitration(w);
 feedingCapture(w);
 const c=w.consumption!;
 const original={feed:c.feed,drink:c.drink,loss:c.advanceWaterTurnover,biology:c.advanceIndividual};
 const current=new Map<number,Calls>();
 const counts={feeds:0,rejectedFeeds:0,drinks:0,rejectedDrinks:0,positiveLoss:0,zeroLoss:0,rejectedLoss:0,biology:0,rejectedBiology:0,maxEnergyErrorJ:0};
 function call(id:number,phase:string){
  check(w.enhancedTick?.phase===phase&&w.enhancedTick.agentId===id,'actual call phase or identity');
  let r=current.get(id);if(!r||r.tick!==w.tick){r={tick:w.tick};current.set(id,r);}
  return r;
 }
 const err=(e:number)=>{counts.maxEnergyErrorJ=Math.max(counts.maxEnergyErrorJ,Math.abs(e));};
 c.feed=function(q){
  const r=call(q.agentId,'action');check(!('feed'in r)&&!('drink'in r)&&!('loss'in r)&&!r.biology,'duplicate action');
  const before=feedingCapture(w);let receipt:FeedingReceipt|null=null,failed=false,error:unknown;
  try{receipt=original.feed.call(c,q);}catch(e){failed=true;error=e;}
  err(auditFeedingBoundary(before,feedingCapture(w),feedingRegistry(w),q,receipt).energyErrorJ);
  r.feed=receipt;counts[failed?'rejectedFeeds':'feeds']++;if(failed)throw error;return receipt!;
 };
 c.drink=function(q){
  const r=call(q.agentId,'action');check(!('feed'in r)&&!('drink'in r)&&!('loss'in r)&&!r.biology,'duplicate action');
  const before=feedingCapture(w);let receipt:DrinkingReceipt|null=null,failed=false,error:unknown;
  try{receipt=original.drink.call(c,q);}catch(e){failed=true;error=e;}
  err(auditNutritionDrink(before,feedingCapture(w),feedingRegistry(w),q,receipt).energyErrorJ);
  r.drink=receipt;counts[failed?'rejectedDrinks':'drinks']++;if(failed)throw error;return receipt!;
 };
 c.advanceWaterTurnover=function(q){
  const r=call(q.agentId,'turnover');check(!('loss'in r)&&!r.biology,'duplicate/out-of-order loss');
  const before=feedingCapture(w);let receipt:WaterTurnoverReceipt|null=null,failed=false,error:unknown;
  try{receipt=original.loss.call(c,q);}catch(e){failed=true;error=e;}
  err(auditNutritionTurnover(before,feedingCapture(w),feedingRegistry(w),q,receipt).energyErrorJ);
  r.loss=receipt;counts[failed?'rejectedLoss':receipt!.massKg?'positiveLoss':'zeroLoss']++;if(failed)throw error;return receipt!;
 };
 c.advanceIndividual=function(id,seconds,act,config){
  const r=call(id,'biology');check(!r.biology&&(!w.waterTurnover||!!r.loss)&&seconds===w.tickDurationSeconds&&eq(config,w.biology!.config),'elapsed call ordering/config');
  const a=w.agents.find(a=>a.id===id)!;if(w.adaptive){check(a.adaptiveState?.pending,'missing pending feedback');r.pending=a.adaptiveState;}
  const before=feedingCapture(w);let result:ReturnType<typeof c.advanceIndividual>|undefined,failed=false,error:unknown;
  try{result=original.biology.call(c,id,seconds,act,config);}catch(e){failed=true;error=e;}
  const after=feedingCapture(w);
  if(failed)check(eq(before,after),'failed biology changed paired state');
  else err(auditNutritionTime(before,after,feedingRegistry(w),id,seconds,act,config).energyErrorJ);
  counts[failed?'rejectedBiology':'biology']++;if(failed)throw error;r.biology=act;return result!;
 };
 return {counts,verify(){
  for(const a of w.agents){
   const r=current.get(a.id),o=a.lastOutcome!;
   check(r&&r.tick===w.tick&&eq(r.biology,activity(w,o)),'missing/wrong actual elapsed call');
   check(eq(r.feed??undefined,o.feeding)&&eq(r.drink??undefined,o.drinking)&&eq(r.loss??undefined,o.waterTurnover),'actual receipt differs from outcome');
   if(w.waterTurnover)check(!!r.loss,'missing actual turnover call');
   if(w.adaptive)check(r.pending&&a.adaptiveFeedback&&eq(a.adaptiveState,resolveAdaptiveFeedback(r.pending,a.adaptiveFeedback)),'feedback transition differs');
  }
 },detach(){delete (c as Partial<typeof c>).feed;delete (c as Partial<typeof c>).drink;delete (c as Partial<typeof c>).advanceWaterTurnover;delete (c as Partial<typeof c>).advanceIndividual;}};
}
const moveClasses=()=>({foodSearch:{moves:0,noNovel:0,revisits:0},foodApproach:{moves:0,noNovel:0,revisits:0},waterSearch:{moves:0,noNovel:0,revisits:0},waterApproach:{moves:0,noNovel:0,revisits:0},explore:{moves:0,noNovel:0,revisits:0},other:{moves:0,noNovel:0,revisits:0}});
function track(a:Agent){
 return {id:a.id,seen:new Set<string>(),visited:new Set([key(a)]),foodEvidence:new Map<number,{tick:number;value:unknown}>(),waterEvidence:new Map<number,{tick:number;value:unknown}>(),
 firstFoodSight:null as number|null,firstFoodAvailable:null as number|null,firstWaterSight:null as number|null,firstWaterAvailable:null as number|null,
 firstFeed:null as number|null,firstDrink:null as number|null,firstPositiveFeed:null as number|null,firstPositiveDrink:null as number|null,
 feeds:0,drinks:0,hungerRelief:0,thirstRelief:0,zeroFeeds:0,zeroDrinks:0,rejectedFeeds:0,rejectedDrinks:0,foodBlocked:0,waterBlocked:0,fullTicks:0,fullRun:0,maxFull:0,
 observedTiles:0,repeatedTiles:0,zeroConditionTicks:0,mandatoryRest:0,voluntaryRest:0,delivered:0,moves:moveClasses()};
}
/** Independently reconstruct shortest route evidence on current local graph.
 * Does not call policy, discovery planner or global pathfinder. */
function routeDistance(start:Position,target:Position,known:Map<string,string>){
 const queue=[{...start,d:0}],visited=new Set([key(start)]);
 for(let i=0;i<queue.length;i++){const p=queue[i]!;if(key(p)===key(target))return p.d;
  for(const q of [{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}]){
   const k=key(q),tile=known.get(k);if(tile&&tile!=='water'&&!visited.has(k)){visited.add(k);queue.push({...q,d:p.d+1});}
  }
 }return Infinity;
}
export interface IntegratedFeedingConfig extends Omit<WorldOptions,'agentMode'|'resourceMode'|'feeding'|'searchRecovery'>{
 readonly seed:number;readonly ticks:number;readonly feeding:Exclude<WorldOptions['feeding'],false|undefined>;readonly adjacent?:boolean;
 readonly searchRecovery?:false;
}
/** Complete ticks: independently reconstruct nutrition/water ledger across
 * interleaved unrelated transactions. Adjacent wrappers optional and costly. */
export function auditFeedingWorld(w:World,ticks:number,adjacentCalls=false){
 requireLegacyArbitration(w);
 check(w.tick===0&&w.agents.length===AGENT_COUNT&&w.feeding&&w.foodSources&&w.biology&&w.physicalInventory&&w.consumption&&w.enhancedTick&&w.resourceMode==='physical'&&w.agentMode==='motivated'&&Number.isSafeInteger(ticks)&&ticks>=0,'expected fresh full nutrition World');
 const c=w.consumption,inv=w.physicalInventory,food=w.foodSources,water=w.waterSources??[],cfg=w.feeding;
 const agents=[...w.agents].sort((a,b)=>a.id-b.id),tracks=new Map(agents.map(a=>[a.id,track(a)]));
 const initialPositions=agents.map(a=>({id:a.id,x:a.x,y:a.y,energy:a.energy,resting:a.resting}));
 let before=feedingCapture(w),initial=inspectNutritionBoundary(before,feedingRegistry(w)),final=initial;
 check(initial.digestiveKg===0&&initial.bodyKg===0&&initial.wasteKg===0,'initial reservoirs not empty');
 const union=new Set<string>(),moves=moveClasses(),desired:Record<string,number>={},selected:Record<string,number>={},actual:Record<string,number>={},requested:Record<string,number>={},rejections:Record<string,number>={};
 let maxEnergyErrorJ=0,maxStepEnergyErrorJ=0,peakSamples=initial.samples,lossKg=0,positiveLoss=0,zeroLoss=0,harvested=0,lastDelivery:number|null=null,blockedSearch=0,surveyFood=0,surveyWater=0,foodExhausted:number|null=null,waterExhausted:number|null=null;
 const observer=adjacentCalls?attachFeedingObserver(w):undefined;
 const trace:unknown[]=[];
 try{for(let tick=1;tick<=ticks;tick++){
  const prior=new Map(agents.map(a=>[a.id,{x:a.x,y:a.y,energy:a.energy,resting:a.resting,cargo:a.cargo.wood+a.cargo.stone,adaptive:a.adaptiveState}]));
  const fs=new Map(food.map(s=>[s.id,s.availableKg])),ws=new Map(water.map(s=>[s.id,s.availableKg]));
  const eventCursor=w.history.snapshot().nextEventId;
  stepWorld(w);observer?.verify();
  check(w.tick===tick&&w.enhancedTick.completedTick===tick&&w.enhancedTick.phase==='ready'&&w.enhancedTick.agentId===null&&agents.length===w.agents.length,'incomplete tick');
  const after=feedingCapture(w),oldReport=final;final=inspectNutritionBoundary(after,feedingRegistry(w));
  check(eq(initial.massByMaterialKg,final.massByMaterialKg)&&initial.totalMassKg===final.totalMassKg,'mass conservation');
  maxEnergyErrorJ=Math.max(maxEnergyErrorJ,Math.abs(final.sensibleEnergyJ-initial.sensibleEnergyJ));maxStepEnergyErrorJ=Math.max(maxStepEnergyErrorJ,Math.abs(final.sensibleEnergyJ-oldReport.sensibleEnergyJ));
  check(maxEnergyErrorJ<=1e-12*Math.max(1,initial.sensibleEnergyJ),'energy conservation');peakSamples=Math.max(peakSamples,final.samples);
  const prev=new Map(before.inventory.samples.map(s=>[s.sampleId,s])),live=new Map(after.inventory.samples.map(s=>[s.sampleId,s]));
  check(after.inventory.nextSampleId-before.inventory.nextSampleId===live.size-prev.size&&after.inventory.nextSampleId>=before.inventory.nextSampleId&&after.inventory.revision>=before.inventory.revision,'allocation/retirement');
  for(const s of prev.values()){const n=live.get(s.sampleId);check(n&&n.materialId===s.materialId&&n.phase===s.phase&&n.massKg<=s.massKg,'identity retired or changed');}
  for(const s of live.values())if(!prev.has(s.sampleId))check(s.sampleId>=before.inventory.nextSampleId,'reused ID');
  const ledger=new Map([...prev].filter(([,s])=>s.materialId==='water'||s.materialId==='sucrose'));
  let lastId=before.inventory.nextSampleId-1,lastRevision=before.inventory.revision;
  function replay(r:FeedingReceipt|DrinkingReceipt|WaterTurnoverReceipt,from:string,to:string,material:'water'|'sucrose'){
   check(r.materialId===material&&r.phase===(material==='water'?'liquid':'solid')&&Number.isSafeInteger(r.massKg*1024)&&r.massKg>=0&&r.inventoryRevision>=lastRevision+Number(r.massKg>0)&&r.inventoryRevision<=after.inventory.revision,'receipt revision/material');
   lastRevision=r.inventoryRevision;let remain=r.massKg,i=0;
   for(const s of [...ledger.values()].filter(s=>s.ownerId===from&&s.materialId===material).sort((a,b)=>a.sampleId-b.sampleId)){
    if(!remain)break;const take=Math.min(remain,s.massKg),m=r.movements[i++];
    check(m&&m.sourceSampleId===s.sampleId&&m.massKg===take,'movement mass/order');
    if(take===s.massKg)check(m.transferredSampleId===s.sampleId,'whole identity');
    else{check(m.transferredSampleId>lastId&&m.transferredSampleId<after.inventory.nextSampleId&&!prev.has(m.transferredSampleId)&&!ledger.has(m.transferredSampleId),'split identity');lastId=m.transferredSampleId;ledger.set(s.sampleId,{...s,massKg:s.massKg-take});}
    ledger.set(m.transferredSampleId,{...s,sampleId:m.transferredSampleId,ownerId:to,massKg:take});remain-=take;
   }check(!remain&&i===r.movements.length,'incomplete movement ledger');
  }
  check(w.history.snapshot().nextEventId-eventCursor<=w.history.capacity,'tick history eviction');
  const events=w.history.query({fromTick:tick,toTick:tick}),fed:number[]=[],drunk:number[]=[],lost:number[]=[];
  for(const a of agents){
   const p=prior.get(a.id)!,t=tracks.get(a.id)!,o=a.lastOutcome!,action=a.decision!.action,sel=a.adaptiveArbitration??a.motivation!,base=a.adaptiveArbitration?.base??a.motivation!,ob=a.observation!,mem=a.memory!.snapshot();
   const b=before.consumption.bodies.find(b=>b.agentId===a.id)!,n=before.consumption.nutrition!.individuals.find(n=>n.agentId===a.id)!,bn=c.getBody(a.id),nn=c.getNutrition(a.id);
   const oldF=kg(before.inventory.samples,n.digestiveOwnerId,'sucrose'),oldW=kg(before.inventory.samples,b.reservoirOwnerId,'water'),f=o.feeding,d=o.drinking,l=o.waterTurnover;
   check(o.agentId===a.id&&o.tick===tick&&o.requested===action.kind&&(o.status==='failed')===(o.kind==='rejected')&&(o.kind===action.kind||o.kind==='rejected'||o.kind==='rest'&&o.reason==='mandatory-rest'),'outcome identity');
   check(a.goalState?.lastTick===tick&&a.goalState.goal===sel.selectedGoal&&(!a.adaptiveArbitration||eq(action,a.adaptiveArbitration.decision.action)),'decision attribution');
   add(desired,sel.desiredGoal);add(selected,sel.selectedGoal??'none');add(actual,o.kind);add(requested,o.requested);if(o.kind==='rejected')add(rejections,o.reason??'unknown');
   check(ob.tick===tick&&ob.observer.id===a.id&&key(ob.observer)===key(p)&&ob.range===w.perceptionRange&&mem.observerId===a.id&&mem.lastObservationTick===tick&&mem.entries.length<=w.memoryCapacity,'observation/memory boundary');
   const tiles=new Set(ob.terrain.map(key));let expectedTiles=0;
   for(let y=Math.max(0,p.y-ob.range);y<=Math.min(w.height-1,p.y+ob.range);y++)for(let x=Math.max(0,p.x-ob.range);x<=Math.min(w.width-1,p.x+ob.range);x++)if(Math.abs(x-p.x)+Math.abs(y-p.y)<=ob.range){expectedTiles++;check(tiles.has(x+':'+y),'missing visible coordinate');}
   check(tiles.size===expectedTiles&&tiles.size===ob.terrain.length&&ob.terrain.every(v=>v.terrain===w.terrain[v.y*w.width+v.x]),'visible terrain mismatch');
   let novel=0;for(const k of tiles){if(!t.seen.has(k))novel++;t.seen.add(k);union.add(k);}t.observedTiles+=tiles.size;t.repeatedTiles+=tiles.size-novel;
   const fSeen=ob.foodSources??[],wSeen=ob.waterSources??[];
   check(eq(fSeen,food.filter(s=>tiles.has(key(s))).map(s=>({...s,availableKg:fs.get(s.id)})))&&eq(wSeen,water.filter(s=>tiles.has(key(s))).map(s=>({...s,availableKg:ws.get(s.id)}))),'source projection not pre-action stock');
   for(const s of fSeen)t.foodEvidence.set(s.id,{tick,value:s});for(const s of wSeen)t.waterEvidence.set(s.id,{tick,value:s});
   if(fSeen.length)t.firstFoodSight??=tick;if(fSeen.some(s=>s.availableKg>=cfg.doseKg))t.firstFoodAvailable??=tick;
   if(wSeen.length)t.firstWaterSight??=tick;if(w.drinking&&wSeen.some(s=>s.availableKg>=w.drinking!.doseKg))t.firstWaterAvailable??=tick;
   for(const e of mem.entries){const v=e.value;
    if(v.kind==='food-source'||v.kind==='water-source'){const h=(v.kind==='food-source'?t.foodEvidence:t.waterEvidence).get(v.id);
     check(h&&h.tick===e.lastObservedTick&&eq(Object.entries(h.value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)),Object.entries(v).sort(([a],[b])=>a.localeCompare(b))),'memory source lacks genuine observation');
     if(tiles.has(key(v)))check(e.status==='current'&&e.lastObservedTick===tick,'visible source stale');
    }
   }
   const known=new Map<string,string>();for(const e of mem.entries)if(e.status!=='absent'&&e.value.kind==='terrain'){check(t.seen.has(key(e.value))&&e.value.terrain===w.terrain[e.value.y*w.width+e.value.x],'invented remembered terrain');known.set(key(e.value),e.value.terrain);}
   for(const v of ob.terrain)known.set(key(v),v.terrain);
   const fe=base.evaluations.find(e=>e.goal==='obtain-food')!,we=base.evaluations.find(e=>e.goal==='obtain-water')!;
   for(const [e,isFood] of [[fe,true],[we,false]] as const){
    if(e.targetId===null)continue;
    const dose=isFood?cfg.doseKg:w.drinking?.doseKg;
    const seen=isFood?fSeen:wSeen,source=seen.find(s=>s.id===e.targetId)??mem.entries.find(m=>m.status!=='absent'&&(m.value.kind==='food-source'||m.value.kind==='water-source')&&(isFood?m.value.kind==='food-source':m.value.kind==='water-source')&&m.value.id===e.targetId&&!tiles.has(key(m.value)))?.value;
    check(dose&&source&&(source.kind==='food-source'||source.kind==='water-source')&&source.availableKg>=dose&&Number.isFinite(routeDistance(p,source,known)),'target lacks reachable local evidence');
    if(source.kind==='food-source')check(source.foodProfileId==='sucrose-crystal-v1'&&source.biologicalProfileId===n.biologicalProfileId,'ineligible target');
    if(sel.selectedGoal===e.goal&&action.kind==='move'&&e.feasibility==='requestable')check(adjacent(p,action.to)&&known.get(key(action.to))!==undefined&&known.get(key(action.to))!=='water'&&routeDistance(action.to,source,known)===routeDistance(p,source,known)-1,'approach not on known shortest route');
   }
   if(n.capacityKg-oldF<cfg.doseKg){t.foodBlocked++;check(action.kind!=='feed'&&fe.feasibility==='blocked','food capacity bypass');}
   if(w.drinking&&b.config.capacityKg-oldW<w.drinking.doseKg){t.waterBlocked++;check(action.kind!=='drink'&&we.feasibility==='blocked','water capacity bypass');}
   if(a.adaptiveArbitration?.evaluations.some(e=>e.blockedUntil!==null&&base.evaluations.find(v=>v.goal===e.goal)?.feasibility==='search-only'))blockedSearch++;
   const cargo=a.cargo.wood+a.cargo.stone;
   if(o.kind==='move'){
    check(adjacent(p,a)&&cargo===p.cargo&&action.kind==='move'&&key(action.to)===key(a),'actual move mismatch');
    const k=sel.selectedGoal==='obtain-food'?(fe.feasibility==='search-only'?'foodSearch':'foodApproach'):sel.selectedGoal==='obtain-water'?(we.feasibility==='search-only'?'waterSearch':'waterApproach'):sel.selectedGoal==='explore'?'explore':'other';
    for(const v of [moves[k],t.moves[k]]){v.moves++;if(!novel)v.noNovel++;if(t.visited.has(key(a)))v.revisits++;}t.visited.add(key(a));
   }else{check(key(p)===key(a),'nonmove changed position');if(o.kind==='harvest'){check(cargo===p.cargo+1,'harvest delta');harvested++;}else if(o.kind==='deliver'){check(p.cargo>0&&cargo===0,'delivery delta');t.delivered+=p.cargo;lastDelivery=tick;}else check(cargo===p.cargo,'nonwork cargo delta');}
   if(a.surveySelection){check(action.kind==='move'&&a.surveySelection.tick===tick&&((a.surveySelection.goal==='obtain-food'&&fe.feasibility==='search-only')||(a.surveySelection.goal==='obtain-water'&&we.feasibility==='search-only')),'invalid survey');if(a.surveySelection.goal==='obtain-food')surveyFood++;else surveyWater++;}
   if(o.kind==='rest'){const mandatory=p.resting||p.energy<=12;check(o.reason===(mandatory?'mandatory-rest':'voluntary-rest')&&a.energy===Math.min(100,p.energy+5),'rest attribution');if(mandatory)t.mandatoryRest++;else t.voluntaryRest++;}
   check((o.kind==='feed')===!!f&&(o.kind==='drink')===!!d&&!(f&&d),'consumption attribution');
   let phys=b.physiology;
   if(action.kind==='feed'){
    check(action.sequence===n.lastFeedingSequence+1&&fe.targetId===action.targetId&&fSeen.some(s=>s.id===action.targetId&&key(s)===key(p)&&s.availableKg>=cfg.doseKg&&s.foodProfileId===action.foodProfileId),'feed request lacks current evidence');
    if(o.kind==='rejected')t.rejectedFeeds++;
   }
   if(action.kind==='drink'){
    check(action.sequence===b.lastSequence+1&&we.targetId===action.targetId&&wSeen.some(s=>s.id===action.targetId&&key(s)===key(p)&&s.availableKg>=w.drinking!.doseKg),'drink request lacks current evidence');
    if(o.kind==='rejected')t.rejectedDrinks++;
   }
   if(f){
    check(action.kind==='feed'&&f.agentId===a.id&&f.sequence===action.sequence&&f.sourceOwnerId==='deposit:'+action.targetId&&f.digestiveOwnerId===n.digestiveOwnerId&&f.massKg===cfg.doseKg&&f.foodProfileId===action.foodProfileId&&f.biologicalProfileId===n.biologicalProfileId&&f.metabolicEnergyCreditedJ===0&&f.carbohydrateKg===f.massKg&&f.referenceFoodEnergyJ===f.massKg*16000000&&f.ingestedGrossCombustionEnergyJ===f.massKg*16490000&&f.digestiveMassKgAfter===oldF+f.massKg&&a.energy===p.energy,'feeding metadata');
    const mapped=Math.min(1,f.massKg*n.hungerReliefPerKg);phys={...phys,hunger:Math.max(0,phys.hunger-mapped)};
    check(f.mappedRelief===mapped&&f.hungerRelief===b.physiology.hunger-phys.hunger&&eq(f.physiology,phys),'hunger relief');
    replay(f,f.sourceOwnerId,f.digestiveOwnerId,'sucrose');t.feeds++;t.hungerRelief+=f.hungerRelief;t.firstFeed??=tick;if(f.hungerRelief)t.firstPositiveFeed??=tick;else t.zeroFeeds++;
    const e=events.filter(e=>e.kind==='biology.fed'&&e.actorId===a.id);check(e.length===1&&e[0]!.targetId===action.targetId&&eq(e[0]!.details,f),'feed event');fed.push(a.id);
   }
   if(d){
    check(action.kind==='drink'&&d.agentId===a.id&&d.sequence===action.sequence&&d.sourceOwnerId==='deposit:'+action.targetId&&d.reservoirOwnerId===b.reservoirOwnerId&&d.massKg===w.drinking!.doseKg&&d.reservoirMassKgAfter===oldW+d.massKg&&a.energy===p.energy,'drinking metadata');
    const mapped=Math.min(1,d.massKg*b.config.thirstReliefPerKg);phys={...phys,thirst:Math.max(0,phys.thirst-mapped)};
    check(d.mappedRelief===mapped&&d.thirstRelief===b.physiology.thirst-phys.thirst&&eq(d.physiology,phys),'thirst relief');
    replay(d,d.sourceOwnerId,d.reservoirOwnerId,'water');t.drinks++;t.thirstRelief+=d.thirstRelief;t.firstDrink??=tick;if(d.thirstRelief)t.firstPositiveDrink??=tick;else t.zeroDrinks++;
    const e=events.filter(e=>e.kind==='biology.drunk'&&e.actorId===a.id);check(e.length===1&&e[0]!.targetId===action.targetId&&e[0]!.details?.sequence===d.sequence&&e[0]!.details?.massKg===d.massKg&&e[0]!.details?.inventoryRevision===d.inventoryRevision&&e[0]!.details?.thirstRelief===d.thirstRelief&&eq(e[0]!.details?.movements,d.movements),'drink event');drunk.push(a.id);
   }
   if(w.waterTurnover){
    const old=before.consumption.waterTurnover!.individuals.find(v=>v.agentId===a.id)!,next=c.getWaterTurnover(a.id),ms=w.waterTurnover.tickDurationMs,available=BigInt((oldW+(d?.massKg??0))*1024),den=3600000000000n;
    const demand=BigInt(old.carryNumerator)+BigInt(old.lossMilligramsPerHour)*BigInt(ms)*1024n,units=demand/den<available?demand/den:available,carry=units===available?0:Number(demand%den);
    check(l&&l.agentId===a.id&&l.bodyOwnerId===b.reservoirOwnerId&&l.wasteOwnerId===old.wasteOwnerId&&old.throughMs===(tick-1)*ms&&l.startMs===old.throughMs&&l.endMs===tick*ms&&l.massKg===Number(units)/1024&&l.carryNumerator===carry&&l.limitedByAvailableWater===(demand>available*den)&&eq(next,{...old,throughMs:tick*ms,carryNumerator:carry}),'turnover demand/cursor');
    replay(l,l.bodyOwnerId,l.wasteOwnerId,'water');check(l.bodyMassKgAfter===Number(available-units)/1024&&l.wasteMassKgAfter===kg([...ledger.values()],l.wasteOwnerId,'water'),'loss balance');
    lossKg+=l.massKg;if(l.massKg){positiveLoss++;lost.push(a.id);const e=events.filter(e=>e.kind==='biology.water_lost'&&e.actorId===a.id);check(e.length===1&&eq(e[0]!.details,l),'loss event');}else zeroLoss++;
   }else check(!l,'unexpected loss');
   check(nn.lastFeedingSequence===n.lastFeedingSequence+Number(!!f)&&eq(nn,{...n,lastFeedingSequence:nn.lastFeedingSequence})&&bn.lastSequence===b.lastSequence+Number(!!d)&&eq(bn.config,b.config)&&bn.reservoirOwnerId===b.reservoirOwnerId,'sequence/config');
   check(c.digestiveMassKg(a.id)===oldF+(f?.massKg??0)&&c.reservoirMassKg(a.id)===oldW+(d?.massKg??0)-(l?.massKg??0),'individual reservoir balance');
   check(a.biology===bn.physiology&&eq(bn.physiology,advanceBiology(phys,w.tickDurationSeconds,activity(w,o),w.biology!.config)),'biological authority/time');
   if(w.adaptive){
    const s=a.adaptiveState!,priorState=p.adaptive!,feedback:AdaptiveFeedback={agentId:a.id,tick,requested:o.requested,actual:o.kind,status:o.status,...(f&&action.kind==='feed'?{feed:{targetId:action.targetId,sequence:f.sequence,relief:f.hungerRelief}}:{}),...(d&&action.kind==='drink'?{drink:{targetId:action.targetId,sequence:d.sequence,relief:d.thirstRelief}}:{})};
    check(eq(a.adaptiveFeedback,feedback)&&s.pending===null&&s.lastTick===tick&&a.goalState===s.commitment&&eq(s,restoreAdaptiveState(s)),'resolved feedback');
    for(const [g,r] of [['obtain-food',f?.hungerRelief],['obtain-water',d?.thirstRelief]] as const){
     const e=s.evidence.find(v=>v.goal===g)!,old=priorState.evidence.find(v=>v.goal===g)!;
     check(e.successes===Math.min(65535,old.successes+Number((r??0)>0))&&e.rejected===Math.min(65535,old.rejected+Number(sel.selectedGoal===g&&o.kind==='rejected')),'feedback counter');
    }
   }
   t.fullRun=cargo===3?t.fullRun+1:0;if(cargo===3)t.fullTicks++;t.maxFull=Math.max(t.maxFull,t.fullRun);
   if(a.biology.condition===0)t.zeroConditionTicks++;
   if(a.id===agents[0]!.id&&(tick<=8||f||d))trace.push({tick,from:[p.x,p.y],to:[a.x,a.y],selected:sel.selectedGoal,outcome:o.kind,visibleFood:fSeen.map(s=>[s.id,s.availableKg]),feed:f?.massKg??0,drink:d?.massKg??0,hungerRelief:f?.hungerRelief??0,thirstRelief:d?.thirstRelief??0,hunger:a.biology.hunger,thirst:a.biology.thirst,feedSequence:nn.lastFeedingSequence,drinkSequence:bn.lastSequence});
  }
  check(eq(events.filter(e=>e.kind==='biology.fed').map(e=>e.actorId),fed)&&eq(events.filter(e=>e.kind==='biology.drunk').map(e=>e.actorId),drunk)&&eq(events.filter(e=>e.kind==='biology.water_lost').map(e=>e.actorId),lost),'missing/extra/misordered consumption events');
  check(eq(after.inventory.samples.filter(s=>s.materialId==='water'||s.materialId==='sucrose'),[...ledger.values()].sort((a,b)=>a.sampleId-b.sampleId)),'food/water lineage mismatch');
  for(const s of food)check(s.availableKg===kg(after.inventory.samples,'deposit:'+s.id,'sucrose'),'food projection');
  for(const s of water)check(s.availableKg===kg(after.inventory.samples,'deposit:'+s.id,'water'),'water projection');
  check(initial.foodSourceKg-final.foodSourceKg===sum([...tracks.values()],t=>t.feeds)*cfg.doseKg&&final.digestiveKg===initial.foodSourceKg-final.foodSourceKg&&initial.potableKg-final.potableKg===sum([...tracks.values()],t=>t.drinks)*(w.drinking?.doseKg??0)&&final.bodyKg+final.wasteKg===initial.potableKg-final.potableKg&&final.wasteKg===lossKg,'cumulative partition');
  if(!final.foodSourceKg)foodExhausted??=tick;if(w.drinking&&!final.potableKg)waterExhausted??=tick;
  before=after;
 }}finally{observer?.detach();}
 const individuals=agents.map(a=>{const {seen,visited,foodEvidence:_f,waterEvidence:_w,...t}=tracks.get(a.id)!;return {...t,uniqueSight:seen.size,uniquePositions:visited.size,finalBiology:a.biology!,finalFoodKg:c.digestiveMassKg(a.id),finalWaterKg:c.reservoirMassKg(a.id)};});
 return {report:{seed:w.seed,ticks,config:{feeding:cfg,drinking:w.drinking??false,waterTurnover:w.waterTurnover??false,adaptive:!!w.adaptive,discovery:!!w.discovery,range:w.perceptionRange,memory:w.memoryCapacity,seconds:w.tickDurationSeconds,biology:w.biology,thermal:!!w.thermal,initialPositions},
 initial,final,maxEnergyErrorJ,maxStepEnergyErrorJ,peakSamples,adjacent:observer?.counts??null,desired,selected,actual,requested,rejections,moves,
 feeders:individuals.filter(t=>t.feeds>0).length,drinkers:individuals.filter(t=>t.drinks>0).length,foodDiscoverers:individuals.filter(t=>t.firstFoodAvailable!==null).length,waterDiscoverers:individuals.filter(t=>t.firstWaterAvailable!==null).length,
 feeds:sum(individuals,t=>t.feeds),drinks:sum(individuals,t=>t.drinks),hungerRelief:sum(individuals,t=>t.hungerRelief),thirstRelief:sum(individuals,t=>t.thirstRelief),zeroFeeds:sum(individuals,t=>t.zeroFeeds),zeroDrinks:sum(individuals,t=>t.zeroDrinks),rejectedFeeds:sum(individuals,t=>t.rejectedFeeds),rejectedDrinks:sum(individuals,t=>t.rejectedDrinks),
 foodBlocked:sum(individuals,t=>t.foodBlocked),waterBlocked:sum(individuals,t=>t.waterBlocked),foodExhausted,waterExhausted,positiveLoss,zeroLoss,lossKg,
 unionSight:union.size,individualSight:sum(individuals,t=>t.uniqueSight),observedTiles:sum(individuals,t=>t.observedTiles),repeatedTiles:sum(individuals,t=>t.repeatedTiles),surveyFood,surveyWater,blockedSearch,
 fullCargoTicks:sum(individuals,t=>t.fullTicks),maxFull:Math.max(...individuals.map(t=>t.maxFull)),harvested,delivered:sum(individuals,t=>t.delivered),lastDelivery,mandatoryRest:sum(individuals,t=>t.mandatoryRest),voluntaryRest:sum(individuals,t=>t.voluntaryRest),
 meanCondition:sum(individuals,t=>t.finalBiology.condition)/agents.length,zeroCondition:individuals.filter(t=>t.finalBiology.condition===0).length,zeroConditionTicks:sum(individuals,t=>t.zeroConditionTicks),individuals,trace},finalSnapshot:snapshot(w)};
}
export function runIntegratedFeeding(input:IntegratedFeedingConfig){
 check(input.wasteMaintenance===undefined||input.wasteMaintenance===false,'excludes waste maintenance');
 // Runtime guard also covers JavaScript callers bypassing the static false-only type.
 check(input.searchRecovery===undefined||input.searchRecovery===false,recoveryScope);
 const {seed,ticks,adjacent=false,...opts}=input;
 return auditFeedingWorld(createWorld(seed,{...opts,agentMode:'motivated',resourceMode:'physical',biology:opts.biology??true,eventCapacity:opts.eventCapacity??256}),ticks,adjacent);
}
