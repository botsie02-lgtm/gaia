/** QA-only observer; never feeds geographic history or accounting evidence to policy. */
import {createWorld,stepWorld,snapshot,AGENT_COUNT} from '../world.js';
import type {WorldOptions} from '../world.js';
import type {World} from '../model.js';
import type {PersistentSample} from '../inventory/index.js';
import type {DrinkingReceipt,WaterTurnoverReceipt} from '../biology/consumption/index.js';
import {advanceBiology} from '../biology/index.js';
import type {ActivityOutcome} from '../biology/index.js';
import {resolveAdaptiveFeedback,restoreAdaptiveState} from '../agents/motivations/adaptive.js';
import type {AdaptiveState} from '../agents/motivations/adaptive.js';
import {captureConsumption,inspectConsumptionBoundary,auditDrinkingBoundary} from './consumption-audit.js';
import type {ConsumptionBoundary} from './consumption-audit.js';
import {captureTurnover,inspectTurnoverBoundary,auditTurnoverBoundary,auditTurnoverDrink} from './turnover-audit.js';
import type {TurnoverOwnerRegistry} from './turnover-audit.js';
import {drinkingOwnerRegistry} from './drinking-audit.js';

const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function check(ok:unknown,msg:string):asserts ok {if(!ok)throw Error('Survival audit: '+msg);}
const sum=<T>(a:readonly T[],f:(x:T)=>number)=>a.reduce((n,x)=>n+f(x),0);
const kg=(s:readonly PersistentSample[],owner:string)=>sum(s.filter(x=>x.ownerId===owner&&x.materialId==='water'),x=>x.massKg);
const increment=(m:Record<string,number>,key:string)=>{m[key]=(m[key]??0)+1;};
export function survivalRegistry(w:World):TurnoverOwnerRegistry {
 return {owners:[...drinkingOwnerRegistry(w).owners.map(o=>({ownerId:o.ownerId,role:o.role==='source'?'potable-source' as const:o.role})),
  ...(w.waterTurnover?w.agents.map(a=>({ownerId:'waste-water:'+a.id,role:'waste-water' as const})):[])]};
}
export function survivalCapture(w:World):ConsumptionBoundary {
 check(w.consumption&&w.physicalInventory,'missing authorities');
 return w.waterTurnover?captureTurnover(w.physicalInventory,w.consumption,survivalRegistry(w)):captureConsumption(w.physicalInventory,w.consumption);
}
function inspect(w:World,s:ConsumptionBoundary) {
 const reg=survivalRegistry(w);
 if(w.waterTurnover)return inspectTurnoverBoundary(s,reg);
 const r=inspectConsumptionBoundary(s,drinkingOwnerRegistry(w));
 return {...r,potableWaterKg:r.sourceWaterKg,bodyWaterKg:r.retainedWaterKg,wasteWaterKg:0,
  unrelatedWaterKg:r.massByMaterialKg.water-r.sourceWaterKg-r.retainedWaterKg};
}
function activity(kind:string,status:'succeeded'|'failed',w:World):ActivityOutcome {
 return kind==='move'||kind==='harvest'||kind==='deliver'?{kind:'exertion',status:'succeeded',intensity:w.biology!.exertion[kind]}:
 kind==='rest'?{kind:'rest',status:'succeeded'}:{kind:'idle',status};
}
/** Wrap real synchronous calls on this instance only. Caller must detach in finally.
 * Count actual calls, not receipts inferred from a completed tick. */
export function attachSurvivalObserver(w:World) {
 if(w.digestiveSolvent)throw new RangeError('Survival audit excludes digestive solvent provisioning');
 if(w.wasteMaintenance!==undefined)throw new RangeError('Survival audit excludes waste maintenance');
 const c=w.consumption!, inv=w.physicalInventory!;
 check(c&&inv,'missing authority');
 const originals={drink:c.drink,advanceWaterTurnover:c.advanceWaterTurnover,advanceIndividual:c.advanceIndividual};
 const counts={drinks:0,rejectedDrinks:0,positiveLoss:0,zeroLoss:0,rejectedLoss:0,biology:0,rejectedBiology:0,maxEnergyErrorJ:0};
 const planned=new Map<number,AdaptiveState>(), lastBio=new Map<number,number>(),lastLoss=new Map<number,number>(),lastDrink=new Map<number,number>();
 const calls=new Map<number,ActivityOutcome>();
 const error=(v:number)=>{counts.maxEnergyErrorJ=Math.max(counts.maxEnergyErrorJ,Math.abs(v));};
 const phase=(name:string,id:number)=>check(!w.enhancedTick||(w.enhancedTick.phase===name&&w.enhancedTick.agentId===id),'adjacent phase/agent mismatch '+name);
 c.drink=function(q){
  phase('action',q.agentId);check(lastDrink.get(q.agentId)!==w.tick,'duplicate drink call');
  lastDrink.set(q.agentId,w.tick);
  const before=survivalCapture(w),reg=survivalRegistry(w);
  let r:DrinkingReceipt|null=null,failed=false,err:unknown;
  try{r=originals.drink.call(c,q);}catch(e){failed=true;err=e;}
  const after=survivalCapture(w);
  const result=w.waterTurnover?auditTurnoverDrink(before,after,reg,q,r):auditDrinkingBoundary(before,after,drinkingOwnerRegistry(w),q,r);
  error(result.energyErrorJ);counts[failed?'rejectedDrinks':'drinks']++;
  if(failed)throw err;
  return r!;
 };
 c.advanceWaterTurnover=function(q){
  phase('turnover',q.agentId);check(lastLoss.get(q.agentId)!==w.tick&&lastBio.get(q.agentId)!==w.tick,'duplicate/out-of-order turnover');
  const before=survivalCapture(w),reg=survivalRegistry(w);
  let r:WaterTurnoverReceipt|null=null,failed=false,err:unknown;
  try{r=originals.advanceWaterTurnover.call(c,q);}catch(e){failed=true;err=e;}
  const result=auditTurnoverBoundary(before,survivalCapture(w),reg,q,r);
  error(result.energyErrorJ);counts[failed?'rejectedLoss':r!.massKg?'positiveLoss':'zeroLoss']++;
  if(failed)throw err;
  lastLoss.set(q.agentId,w.tick);return r!;
 };
 c.advanceIndividual=function(id,seconds,act,config){
  phase('biology',id);check(lastBio.get(id)!==w.tick&&(!w.waterTurnover||lastLoss.get(id)===w.tick)&&seconds===w.tickDurationSeconds&&eq(config,w.biology!.config),'biology order/duration/config');
  const a=w.agents.find(a=>a.id===id)!;
  if(w.adaptive){check(a.adaptiveState?.pending,'missing pending state before biology');planned.set(id,a.adaptiveState);}
  const before=survivalCapture(w);
  let r:ReturnType<typeof c.advanceIndividual>|undefined,failed=false,err:unknown;
  try{r=originals.advanceIndividual.call(c,id,seconds,act,config);}catch(e){failed=true;err=e;}
  const after=survivalCapture(w);
  check(eq(after.inventory,before.inventory),'biology changed inventory');
  const expected=failed?before.consumption:{...before.consumption,bodies:before.consumption.bodies.map(b=>b.agentId===id?{...b,physiology:advanceBiology(b.physiology,seconds,act,config)}:b)};
  check(eq(after.consumption,expected),'adjacent biology mismatch');
  counts[failed?'rejectedBiology':'biology']++;
  if(failed)throw err;
  lastBio.set(id,w.tick);calls.set(id,act);return r!;
 };
 return {counts,verifyTick(){
  for(const a of w.agents){
   const o=a.lastOutcome!;
   check(lastBio.get(a.id)===w.tick&&eq(calls.get(a.id),activity(o.kind,o.status,w)),'missing/wrong actual biology call');
   if(w.waterTurnover)check(lastLoss.get(a.id)===w.tick,'missing actual turnover call');
   if(w.adaptive){
    const p=planned.get(a.id);check(p&&a.adaptiveFeedback&&eq(a.adaptiveState,resolveAdaptiveFeedback(p,a.adaptiveFeedback)),'adaptive feedback transition mismatch');
   }
  }
 },detach(){delete (c as Partial<typeof c>).drink;delete (c as Partial<typeof c>).advanceWaterTurnover;delete (c as Partial<typeof c>).advanceIndividual;}};
}
type MoveClass='unknownWater'|'knownWater'|'unknownFood'|'explore'|'other';
const categories=()=>({unknownWater:{moves:0,noNewSight:0,revisits:0,newTiles:0},knownWater:{moves:0,noNewSight:0,revisits:0,newTiles:0},
 unknownFood:{moves:0,noNewSight:0,revisits:0,newTiles:0},explore:{moves:0,noNewSight:0,revisits:0,newTiles:0},other:{moves:0,noNewSight:0,revisits:0,newTiles:0}});
function tracker(id:number,x:number,y:number){
 return {id,sight:new Set<string>(),positions:new Set([x+':'+y]),firstSight:null as number|null,firstAvailable:null as number|null,
 firstDrink:null as number|null,firstPositiveRelief:null as number|null,drinks:0,relief:0,rejectedDrinks:0,lossKg:0,
 newSightTicks:0,repeatedSightTicks:0,observedTiles:0,repeatedTiles:0,fullTicks:0,fullRun:0,maxFull:0,capacityBlocked:0,
 capacityReopened:0,zeroConditionTicks:0,firstZeroCondition:null as number|null,moves:categories()};
}
export interface SurvivalAuditConfig extends Omit<WorldOptions,'agentMode'|'resourceMode'|'drinking'> {
 readonly seed:number;readonly ticks:number;readonly drinking:NonNullable<Exclude<WorldOptions['drinking'],false>>;
 readonly adjacent?:boolean;
}
/** Completed-tick replay is not an adjacent operation audit. Water-only lineage
 * permits unrelated resource allocations between commits, but no water thermal contacts. */
export function auditSurvivalWorld(w:World,ticks:number,adjacent=false){
 check(!w.digestiveSolvent,'excludes digestive solvent provisioning');
 check(w.wasteMaintenance===undefined,'excludes waste maintenance');
 check(!w.searchRecovery,'Survival audit excludes search-recovery arbitration; use actual nutrition/turnover boundaries');
 check(w.tick===0&&w.agentMode==='motivated'&&w.resourceMode==='physical'&&w.drinking&&w.consumption&&w.physicalInventory&&w.biology&&w.waterSources&&
  w.agents.length===AGENT_COUNT&&Number.isSafeInteger(ticks)&&ticks>=0,'expected fresh complete drinking World');
 const c=w.consumption,inv=w.physicalInventory,cfg=w.drinking,sources=w.waterSources;
 const agents=[...w.agents].sort((a,b)=>a.id-b.id),track=new Map(agents.map(a=>[a.id,tracker(a.id,a.x,a.y)]));
 const initialPositions=agents.map(a=>({id:a.id,x:a.x,y:a.y,energy:a.energy,resting:a.resting}));
 let before=survivalCapture(w),initial=inspect(w,before),final=initial;
 check(initial.bodyWaterKg===0&&initial.wasteWaterKg===0&&initial.potableWaterKg===sum(sources,s=>s.availableKg),'initial water projection');
 const initialIds=agents.map(a=>a.id);
 check(eq(before.consumption.bodies.map(b=>b.agentId),initialIds)&&before.consumption.bodies.every(b=>b.lastSequence===0),'initial registration');
 const allSight=new Set<string>(),moves=categories(),desired:Record<string,number>={},selected:Record<string,number>={},baseSelected:Record<string,number>={},
  actual:Record<string,number>={},requested:Record<string,number>={},rejections:Record<string,number>={};
 let drinks=0,rejectedDrinks=0,relief=0,zeroRelief=0,lossKg=0,positiveLoss=0,zeroLoss=0,delivered=0,harvested=0,lastDelivery:null|number=null,
  mandatoryRest=0,voluntaryRest=0,maxEnergyErrorJ=0,maxStepEnergyErrorJ=0,peakSamples=initial.samples,exhausted:null|number=null,
  nextTickAfterRelief=0,reconsidered=0,contestedRequests=0,contestedRejected=0,retryBlockedTicks=0;
 let pendingRelief=new Set<number>();
 const trace:unknown[]=[];
 const observer=adjacent?attachSurvivalObserver(w):undefined;
 try{
 for(let tick=1;tick<=ticks;tick++){
  const p=new Map(agents.map(a=>[a.id,{x:a.x,y:a.y,energy:a.energy,resting:a.resting,cargo:a.cargo.wood+a.cargo.stone,adaptive:a.adaptiveState}]));
  const sourceBefore=new Map(sources.map(s=>[s.id,s.availableKg]));
  const cursor=w.history.snapshot().nextEventId;
  stepWorld(w);observer?.verifyTick();
  check(w.tick===tick&&eq([...w.agents].sort((a,b)=>a.id-b.id).map(a=>a.id),initialIds),'population/tick mismatch');
  if(w.enhancedTick)check(w.enhancedTick.completedTick===tick&&w.enhancedTick.phase==='ready'&&w.enhancedTick.agentId===null,'uncompleted tick');
  const after=survivalCapture(w),previous=final;final=inspect(w,after);
  check(eq(initial.massByMaterialKg,final.massByMaterialKg)&&initial.totalMassKg===final.totalMassKg,'mass discrepancy');
  maxEnergyErrorJ=Math.max(maxEnergyErrorJ,Math.abs(final.sensibleEnergyJ-initial.sensibleEnergyJ));
  maxStepEnergyErrorJ=Math.max(maxStepEnergyErrorJ,Math.abs(final.sensibleEnergyJ-previous.sensibleEnergyJ));
  check(maxEnergyErrorJ<=Math.abs(initial.sensibleEnergyJ)*1e-12,'energy discrepancy');peakSamples=Math.max(peakSamples,final.samples);
  const live=new Map(after.inventory.samples.map(s=>[s.sampleId,s])),old=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
  check(after.inventory.nextSampleId-before.inventory.nextSampleId===after.inventory.samples.length-before.inventory.samples.length&&
    after.inventory.nextSampleId>=before.inventory.nextSampleId&&after.inventory.revision>=before.inventory.revision,'allocation/revision discrepancy');
  for(const s of old.values()){const n=live.get(s.sampleId);check(n&&n.materialId===s.materialId&&n.phase===s.phase&&n.massKg<=s.massKg,'retired or changed identity');}
  for(const s of live.values())if(!old.has(s.sampleId))check(s.sampleId>=before.inventory.nextSampleId,'reused sample ID');
  const water=new Map(before.inventory.samples.filter(s=>s.materialId==='water').map(s=>[s.sampleId,s]));
  let lastNew=before.inventory.nextSampleId-1,lastRevision=before.inventory.revision;
  const replay=(r:DrinkingReceipt|WaterTurnoverReceipt,from:string,to:string)=>{
   check(r.materialId==='water'&&r.phase==='liquid'&&Number.isSafeInteger(r.massKg*1024)&&r.massKg>=0,'invalid receipt material/mass');
   check(r.inventoryRevision<=after.inventory.revision&&r.inventoryRevision>=lastRevision+Number(r.massKg>0),'receipt revision order');
   lastRevision=r.inventoryRevision;
   let remaining=r.massKg,i=0;
   for(const s of [...water.values()].filter(s=>s.ownerId===from).sort((a,b)=>a.sampleId-b.sampleId)){
    if(!remaining)break;
    const m=r.movements[i++],take=Math.min(s.massKg,remaining);
    check(m&&m.sourceSampleId===s.sampleId&&m.massKg===take,'water movement order/mass');
    if(take===s.massKg)check(m.transferredSampleId===s.sampleId,'whole sample ID');
    else{check(m.transferredSampleId>lastNew&&m.transferredSampleId<after.inventory.nextSampleId&&!water.has(m.transferredSampleId),'split ID');
     lastNew=m.transferredSampleId;water.set(s.sampleId,{...s,massKg:s.massKg-take});}
    water.set(m.transferredSampleId,{...s,sampleId:m.transferredSampleId,ownerId:to,massKg:take});remaining-=take;
   }
   check(!remaining&&i===r.movements.length,'incomplete water movement');
  };
  check(w.history.snapshot().nextEventId-cursor<=w.history.capacity,'tick event eviction');
  const events=w.history.query({fromTick:tick,toTick:tick}),nextPending=new Set<number>(),requests=new Map<number,{n:number,failed:number}>();
  const expectedDrinkIds:number[]=[],expectedLossIds:number[]=[];
  for(const a of agents){
   const prior=p.get(a.id)!,t=track.get(a.id)!,b=before.consumption.bodies.find(b=>b.agentId===a.id)!,now=c.getBody(a.id);
   const o=a.lastOutcome!,r=o.drinking,l=o.waterTurnover,sel=a.adaptiveArbitration??a.motivation!,base=a.adaptiveArbitration?.base??a.motivation!,d=a.decision!.action,ob=a.observation!;
   check(o.tick===tick&&o.agentId===a.id&&o.requested===d.kind&&(!a.adaptiveArbitration||eq(a.adaptiveArbitration.decision.action,d))&&a.goalState?.lastTick===tick&&a.goalState.goal===sel.selectedGoal&&
     (o.status==='failed')===(o.kind==='rejected')&&(o.kind===d.kind||o.kind==='rejected'||o.kind==='rest'&&o.reason==='mandatory-rest'),'action/selection attribution');
   increment(desired,sel.desiredGoal);increment(selected,sel.selectedGoal??'none');increment(baseSelected,base.selectedGoal??'none');
   increment(actual,o.kind);increment(requested,o.requested);if(o.kind==='rejected')increment(rejections,o.reason??'unknown');
   check(ob.tick===tick&&ob.observer.id===a.id&&ob.observer.x===prior.x&&ob.observer.y===prior.y,'invalid observation boundary');
   const tiles=new Set(ob.terrain.map(v=>v.x+':'+v.y));check(tiles.size===ob.terrain.length,'duplicate observed tile');
   let novel=0;for(const v of tiles){if(!t.sight.has(v))novel++;t.sight.add(v);allSight.add(v);}
   t.observedTiles+=tiles.size;t.repeatedTiles+=tiles.size-novel;
   if(novel)t.newSightTicks++;else t.repeatedSightTicks++;
   const visible=ob.waterSources??[];
   check(eq(visible.map(s=>s.id).sort((a,b)=>a-b),sources.filter(s=>tiles.has(s.x+':'+s.y)).map(s=>s.id).sort((a,b)=>a-b)),'observation source membership');
   for(const v of visible){const s=sources.find(s=>s.id===v.id);check(s&&v.x===s.x&&v.y===s.y&&v.availableKg===sourceBefore.get(v.id),'not pre-action source stock');}
   if(visible.length)t.firstSight??=tick;
   if(visible.some(s=>s.availableKg>=cfg.doseKg))t.firstAvailable??=tick;
   const waterEval=base.evaluations.find(e=>e.goal==='obtain-water')!;
   if(waterEval.targetId!==null){
    const v=visible.find(s=>s.id===waterEval.targetId);
    const remembered=a.memory!.snapshot().entries.find(e=>e.status!=='absent'&&e.value.kind==='water-source'&&e.value.id===waterEval.targetId&&e.value.availableKg>=cfg.doseKg&&!tiles.has(e.value.x+':'+e.value.y));
    check(v?v.availableKg>=cfg.doseKg:remembered,'water target not locally evidenced');
   }
   const oldKg=kg(before.inventory.samples,b.reservoirOwnerId),free=b.config.capacityKg-oldKg;
   if(free<cfg.doseKg){t.capacityBlocked++;check(d.kind!=='drink'&&waterEval.feasibility==='blocked','blocked capacity requested drink');}
   if(pendingRelief.has(a.id)){nextTickAfterRelief++;if(sel.selectedGoal!=='obtain-water')reconsidered++;}
   const cargo=a.cargo.wood+a.cargo.stone,delta=cargo-prior.cargo,dist=Math.abs(a.x-prior.x)+Math.abs(a.y-prior.y);
   if(o.kind==='move'){
    check(dist===1&&delta===0,'move state mismatch');
    const cls:MoveClass=sel.selectedGoal==='obtain-water'?(waterEval.feasibility==='search-only'?'unknownWater':'knownWater'):
     sel.selectedGoal==='obtain-food'?'unknownFood':sel.selectedGoal==='explore'?'explore':'other';
    const endpoint=a.x+':'+a.y;
    for(const m of [moves[cls],t.moves[cls]]){m.moves++;m.newTiles+=novel;if(!novel)m.noNewSight++;if(t.positions.has(endpoint))m.revisits++;}
    t.positions.add(endpoint);
   }else if(o.kind==='harvest'){check(dist===0&&delta===1,'harvest mismatch');harvested+=delta;}
   else if(o.kind==='deliver'){check(dist===0&&delta<0&&cargo===0,'delivery mismatch');delivered-=delta;lastDelivery=tick;}
   else check(dist===0&&delta===0,'non-work action changed position/cargo');
   if(o.kind==='rest'){
    const mandatory=prior.resting||prior.energy<=12;
    check(o.reason===(mandatory?'mandatory-rest':'voluntary-rest')&&a.energy===Math.min(100,prior.energy+5),'rest mismatch');
    if(mandatory)mandatoryRest++;else voluntaryRest++;
   }
   if(d.kind==='drink'){
    check(d.sequence===b.lastSequence+1,'request sequence mismatch');
    const q=requests.get(d.targetId)??{n:0,failed:0};q.n++;
    if(o.kind==='rejected'){q.failed++;rejectedDrinks++;t.rejectedDrinks++;}
    requests.set(d.targetId,q);
   }
   let expected=b.physiology;
   check((o.kind==='drink')===!!r,'drink outcome/receipt mismatch');
   if(r){
    check(d.kind==='drink'&&r.kind==='drink'&&r.status==='succeeded'&&r.version===1&&r.agentId===a.id&&r.sequence===d.sequence&&
      r.sequence===b.lastSequence+1&&r.sourceOwnerId==='deposit:'+d.targetId&&r.reservoirOwnerId===b.reservoirOwnerId&&r.massKg===cfg.doseKg,'receipt attribution');
    const s=sources.find(s=>s.id===d.targetId);check(s&&prior.x===s.x&&prior.y===s.y,'drink proximity');
    const mapped=Math.min(1,r.massKg*b.config.thirstReliefPerKg);expected={...expected,thirst:Math.max(0,expected.thirst-mapped)};
    check(r.mappedRelief===mapped&&r.thirstRelief===b.physiology.thirst-expected.thirst&&eq(r.physiology,expected)&&r.reservoirMassKgAfter===oldKg+r.massKg,'drink relief/balance');
    replay(r,r.sourceOwnerId,r.reservoirOwnerId);drinks++;t.drinks++;relief+=r.thirstRelief;t.relief+=r.thirstRelief;t.firstDrink??=tick;
    if(r.thirstRelief>0){t.firstPositiveRelief??=tick;nextPending.add(a.id);}else zeroRelief++;
    const e=events.filter(e=>e.kind==='biology.drunk'&&e.actorId===a.id);
    check(e.length===1&&e[0]!.targetId===d.targetId&&e[0]!.details?.sequence===r.sequence&&e[0]!.details?.inventoryRevision===r.inventoryRevision&&
      e[0]!.details?.thirstRelief===r.thirstRelief&&e[0]!.details?.massKg===r.massKg&&eq(e[0]!.details?.movements,r.movements),'drink event mismatch');
    expectedDrinkIds.push(a.id);
   }
   check(now.lastSequence===b.lastSequence+Number(!!r)&&eq(now.config,b.config)&&now.reservoirOwnerId===b.reservoirOwnerId,'body authority sequence/config');
   if(w.waterTurnover){
    const oldT=before.consumption.waterTurnover!.individuals.find(x=>x.agentId===a.id)!;
    const newT=c.getWaterTurnover(a.id),ms=w.waterTurnover.tickDurationMs,available=BigInt((oldKg+(r?.massKg??0))*1024);
    const den=3600000000000n,demand=BigInt(oldT.carryNumerator)+BigInt(oldT.lossMilligramsPerHour)*BigInt(ms)*1024n;
    const bounded=demand>available*den?available*den:demand,units=bounded/den,carry=units===available?0:Number(demand-units*den);
    check(l&&l.kind==='water-turnover'&&l.version===1&&l.agentId===a.id&&l.bodyOwnerId===b.reservoirOwnerId&&l.wasteOwnerId==='waste-water:'+a.id&&
     oldT.wasteOwnerId===l.wasteOwnerId&&oldT.lossMilligramsPerHour===w.waterTurnover.lossMilligramsPerHour&&
     oldT.throughMs===(tick-1)*ms&&l.startMs===oldT.throughMs&&l.endMs===tick*ms&&l.massKg===Number(units)/1024&&
     l.carryNumerator===carry&&l.limitedByAvailableWater===(demand>available*den)&&eq(newT,{...oldT,throughMs:tick*ms,carryNumerator:carry}),'turnover demand/cursor');
    if(!l.massKg&&r)check(l.inventoryRevision===r.inventoryRevision,'zero loss revision after drink');
    replay(l,l.bodyOwnerId,l.wasteOwnerId);
    check(l.bodyMassKgAfter===Number(available-units)/1024&&l.wasteMassKgAfter===kg([...water.values()],l.wasteOwnerId),'loss balance');
    lossKg+=l.massKg;t.lossKg+=l.massKg;
    const e=events.filter(e=>e.kind==='biology.water_lost'&&e.actorId===a.id);
    if(l.massKg){positiveLoss++;expectedLossIds.push(a.id);check(e.length===1&&eq(e[0]!.details,l),'loss event mismatch');}
    else{zeroLoss++;check(e.length===0,'zero loss event');}
   }else check(!l&&!after.consumption.waterTurnover,'unexpected loss');
   const bodyKg=c.reservoirMassKg(a.id);
   check(bodyKg===oldKg+(r?.massKg??0)-(l?.massKg??0)&&bodyKg===kg(after.inventory.samples,b.reservoirOwnerId),'individual water balance');
   if(b.config.capacityKg-(oldKg+(r?.massKg??0))<cfg.doseKg&&b.config.capacityKg-bodyKg>=cfg.doseKg)t.capacityReopened++;
   check(a.biology===now.physiology&&eq(now.physiology,advanceBiology(expected,w.tickDurationSeconds,activity(o.kind,o.status,w),w.biology!.config)),'physiology authority/time');
   if(w.adaptive){
    const s=a.adaptiveState!,f=a.adaptiveFeedback!,prev=prior.adaptive!;
    check(s.observerId===a.id&&s.lastTick===tick&&s.pending===null&&a.goalState===s.commitment&&eq(s,restoreAdaptiveState(s))&&
     f.agentId===a.id&&f.tick===tick&&f.requested===o.requested&&f.actual===o.kind&&f.status===o.status&&
     eq(f.drink,r&&d.kind==='drink'?{targetId:d.targetId,sequence:r.sequence,relief:r.thirstRelief}:undefined),'feedback attribution');
    const ev=s.evidence.find(e=>e.goal==='obtain-water')!,oldEv=prev.evidence.find(e=>e.goal==='obtain-water')!;
    check(ev.successes===Math.min(65535,oldEv.successes+Number(!!r&&r.thirstRelief>0)),'water success counter');
    check(ev.rejected===Math.min(65535,oldEv.rejected+Number(sel.selectedGoal==='obtain-water'&&o.kind==='rejected')),'water rejection counter');
    if(a.adaptiveArbitration!.evaluations.some(e=>e.blockedUntil!==null))retryBlockedTicks++;
   }else check(!a.adaptiveState&&!a.adaptiveFeedback,'unexpected adaptive authority');
   t.fullRun=cargo===3?t.fullRun+1:0;if(cargo===3)t.fullTicks++;t.maxFull=Math.max(t.maxFull,t.fullRun);
   if(now.physiology.condition===0){t.zeroConditionTicks++;t.firstZeroCondition??=tick;}
   if(a.id===initialIds[0]&&(tick<=6||r))trace.push({tick,kind:o.kind,selected:sel.selectedGoal,sequence:now.lastSequence,drink:r?.massKg??0,
     loss:l?.massKg??0,relief:r?.thirstRelief??0,thirst:now.physiology.thirst,bodyKg,sourceKg:sum(sources,s=>s.availableKg)});
  }
  pendingRelief=nextPending;
  check(eq(events.filter(e=>e.kind==='biology.drunk').map(e=>e.actorId),expectedDrinkIds)&&eq(events.filter(e=>e.kind==='biology.water_lost').map(e=>e.actorId),expectedLossIds),'extra/misordered events');
  check(eq(after.inventory.samples.filter(s=>s.materialId==='water'),[...water.values()].sort((a,b)=>a.sampleId-b.sampleId)),'water lineage mismatch');
  for(const s of sources){
   check(s.availableKg===kg(after.inventory.samples,'deposit:'+s.id),'source projection');
   const q=requests.get(s.id);if(q&&q.n>1&&q.n*cfg.doseKg>sourceBefore.get(s.id)!){contestedRequests+=q.n;contestedRejected+=q.failed;}
  }
  check(final.potableWaterKg+final.bodyWaterKg+final.wasteWaterKg+final.unrelatedWaterKg===initial.massByMaterialKg.water&&
    initial.potableWaterKg-final.potableWaterKg===drinks*cfg.doseKg&&final.wasteWaterKg-initial.wasteWaterKg===lossKg,'water partition');
  if(!final.potableWaterKg)exhausted??=tick;
  before=after;
 }
 }finally{observer?.detach();}
 const individuals=agents.map(a=>{const {sight,positions,...t}=track.get(a.id)!;return {...t,uniqueSight:sight.size,uniquePositions:positions.size,
   finalSequence:c.getBody(a.id).lastSequence,finalBodyKg:c.reservoirMassKg(a.id),finalBiology:a.biology!};});
 check(sum(individuals,a=>a.finalSequence)===drinks,'sequence total');
 return {report:{config:{seed:w.seed,ticks,agentCount:agents.length,tickDurationSeconds:w.tickDurationSeconds,perceptionRange:w.perceptionRange,memoryCapacity:w.memoryCapacity,
  drinking:cfg,waterTurnover:w.waterTurnover??false,adaptive:!!w.adaptive,thermal:w.thermal?.config??false,biology:w.biology,motivations:w.motivationConfig,eventCapacity:w.history.capacity,initialPositions},
  initial,final,maxEnergyErrorJ,maxStepEnergyErrorJ,peakSamples,desired,selected,baseSelected,actual,requested,rejections,
  drinks,rejectedDrinks,relief,zeroRelief,lossKg,positiveLoss,zeroLoss,delivered,harvested,lastDelivery,mandatoryRest,voluntaryRest,exhausted,
  nextTickAfterRelief,reconsidered,contestedRequests,contestedRejected,retryBlockedTicks,
  discovered:individuals.filter(a=>a.firstAvailable!==null).length,drinkers:individuals.filter(a=>a.drinks>0).length,
  firstDrink:individuals.reduce<number|null>((n,a)=>a.firstDrink===null?n:n===null?a.firstDrink:Math.min(n,a.firstDrink),null),
  unionSight:allSight.size,individualSight:sum(individuals,a=>a.uniqueSight),observedTiles:sum(individuals,a=>a.observedTiles),repeatedTiles:sum(individuals,a=>a.repeatedTiles),
  newSightTicks:sum(individuals,a=>a.newSightTicks),repeatedSightTicks:sum(individuals,a=>a.repeatedSightTicks),moves,
  fullCargoTicks:sum(individuals,a=>a.fullTicks),maxFull:Math.max(...individuals.map(a=>a.maxFull)),capacityBlocked:sum(individuals,a=>a.capacityBlocked),
  capacityReopened:sum(individuals,a=>a.capacityReopened),zeroConditionTicks:sum(individuals,a=>a.zeroConditionTicks),
  finalZeroCondition:individuals.filter(a=>a.finalBiology.condition===0).length,meanCondition:sum(individuals,a=>a.finalBiology.condition)/agents.length,
  individuals,trace,adjacent:observer?.counts??null},finalSnapshot:snapshot(w)};
}
export function runSurvivalAudit(input:SurvivalAuditConfig){
 check(input.wasteMaintenance===undefined||input.wasteMaintenance===false,'excludes waste maintenance');
 const {seed,ticks,adjacent=false,...options}=input;
 check(Number.isSafeInteger(seed),'invalid seed');
 return auditSurvivalWorld(createWorld(seed,{...options,agentMode:'motivated',resourceMode:'physical',biology:options.biology??true,eventCapacity:options.eventCapacity??256}),ticks,adjacent);
}
