/** Read-only tick-boundary audit for the current retained-water, split-only World. */
import { createWorld, stepWorld, snapshot, AGENT_COUNT } from '../world.js';
import type { WorldOptions } from '../world.js';
import type { World } from '../model.js';
import type { PersistentSample } from '../inventory/index.js';
import type { DrinkingReceipt } from '../biology/consumption/index.js';
import type { WorldDrinkingOptions } from '../world-drinking.js';
import { advanceBiology } from '../biology/index.js';
import type { ActivityOutcome } from '../biology/index.js';
import { captureConsumption, inspectConsumptionBoundary } from './consumption-audit.js';
import type { ConsumptionOwnerRegistry } from './consumption-audit.js';

export interface DrinkingAuditConfig extends Omit<WorldOptions,'agentMode'|'resourceMode'|'drinking'> {
  readonly seed: number;
  readonly ticks: number;
  readonly drinking: WorldDrinkingOptions;
  readonly adaptive?:false;
  readonly waterTurnover?:false;
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function check(ok:unknown,message:string):asserts ok {if(!ok)throw new Error('Drinking audit: '+message);}
const goals=()=>({'obtain-water':0,'obtain-food':0,rest:0,gather:0,explore:0});
const actions=()=>({move:0,harvest:0,deliver:0,rest:0,idle:0,drink:0,rejected:0});
const count=(r:Record<string,number>,k:string)=>{r[k]=(r[k]??0)+1;};
const kg=(samples:readonly PersistentSample[],owner:string)=>samples.filter(s=>s.ownerId===owner&&s.materialId==='water').reduce((n,s)=>n+s.massKg,0);
export function drinkingOwnerRegistry(w:World):ConsumptionOwnerRegistry {
  return {owners:[{ownerId:'hub:'+w.hub.id,role:'other'},
    ...w.deposits.map(d=>({ownerId:'deposit:'+d.id,role:'other' as const})),
    ...w.structures.map(s=>({ownerId:'structure:'+s.id,role:'other' as const})),
    ...w.agents.map(a=>({ownerId:'agent:'+a.id,role:'other' as const})),
    ...(w.waterSources??[]).map(s=>({ownerId:'deposit:'+s.id,role:'source' as const})),
    ...w.agents.map(a=>({ownerId:'body-water:'+a.id,role:'body-water' as const}))]};
}
function sameSample(a:PersistentSample,b:PersistentSample) {
  return a.sampleId===b.sampleId&&a.ownerId===b.ownerId&&a.materialId===b.materialId&&
    a.phase===b.phase&&a.massKg===b.massKg&&a.temperatureC===b.temperatureC;
}
/** Reconstruct just the water ledger in receipt order, allowing intervening
 * wood/stone allocations and thermal revisions. No call to transfer planner. */
export function verifyWaterMovements(before:readonly PersistentSample[],after:readonly PersistentSample[],
  receipts:readonly DrinkingReceipt[],beforeCursor:number,afterCursor:number) {
  const expected=new Map(before.filter(s=>s.materialId==='water').map(s=>[s.sampleId,s]));
  let lastNew=beforeCursor-1;
  for(const r of receipts) {
    let remaining=r.massKg;
    const candidates=[...expected.values()].filter(s=>s.ownerId===r.sourceOwnerId).sort((a,b)=>a.sampleId-b.sampleId);
    let i=0;
    for(const s of candidates) {
      if(remaining===0)break;
      const m=r.movements[i++];
      const take=Math.min(s.massKg,remaining);
      check(m&&m.sourceSampleId===s.sampleId&&m.massKg===take,'ordered water movement mismatch');
      if(take===s.massKg)check(m.transferredSampleId===s.sampleId,'whole sample identity changed');
      else {
        check(m.transferredSampleId>lastNew&&m.transferredSampleId<afterCursor&&
          !expected.has(m.transferredSampleId),'invalid split allocation');
        lastNew=m.transferredSampleId;
        expected.set(s.sampleId,{...s,massKg:s.massKg-take});
      }
      expected.set(m.transferredSampleId,{...s,sampleId:m.transferredSampleId,ownerId:r.reservoirOwnerId,massKg:take});
      remaining-=take;
    }
    check(remaining===0&&i===r.movements.length,'unaccounted receipt mass');
  }
  const water=after.filter(s=>s.materialId==='water');
  check(water.length===expected.size&&water.every(s=>expected.has(s.sampleId)&&sameSample(s,expected.get(s.sampleId)!)),
    'water inventory differs from committed movements');
}
function tracker(id:number) {
  return {id,firstDiscoveryTick:null as number|null,firstAvailableDiscoveryTick:null as number|null,
    firstDrinkTick:null as number|null,firstSaturationTick:null as number|null,firstReconsiderationTick:null as number|null,
    drinks:0,rejectedDrinks:0,drinkRequests:0,relief:0,waterSearchMoves:0,knownWaterMoves:0,
    searchMovesSinceDrink:0,maxSearchMovesWithoutDrink:0,searchRun:0,maxSearchRun:0,
    blockedCapacityTicks:0,desiredWaterTicks:0,selectedWaterTicks:0,fullCargoTicks:0,fullRun:0,maxFullRun:0,
    zeroConditionTicks:0,firstZeroConditionTick:null as number|null};
}
/** Accepts only a fresh, complete drinking World. Controller fixtures may set
 * initial positions/energy before calling. No population removal or mutation. */
export function auditDrinkingWorld(w:World,ticks:number) {
  if(w.wasteMaintenance!==undefined)throw new RangeError('Drinking audit excludes waste maintenance');
  if(w.adaptive||w.waterTurnover) throw new RangeError('Retained-water audit excludes adaptive and turnover modes');
  if(!Number.isSafeInteger(ticks)||ticks<0||ticks>Math.floor(Number.MAX_SAFE_INTEGER/AGENT_COUNT)||
    w.tick!==0||w.agentMode!=='motivated'||!w.drinking||!w.consumption||!w.physicalInventory||
    !w.biology||!w.waterSources||w.agents.length!==AGENT_COUNT)
    throw new RangeError('Expected fresh complete drinking-enabled World and valid ticks');
  const inv=w.physicalInventory,cons=w.consumption,cfg=w.drinking,biology=w.biology,sources=w.waterSources;
  const ids=w.agents.map(a=>a.id).sort((a,b)=>a-b);
  const trackers=new Map(ids.map(id=>[id,tracker(id)]));
  const initialPositions=w.agents.map(a=>({id:a.id,x:a.x,y:a.y,energy:a.energy,resting:a.resting}));
  const sourceStats=sources.map(s=>({id:s.id,x:s.x,y:s.y,initialKg:s.availableKg,firstExhaustedTick:null as number|null,firstBelowDoseTick:s.availableKg<cfg.doseKg?0:null as number|null}));
  let state=captureConsumption(inv,cons);
  check(state.consumption.bodies.length===ids.length&&state.consumption.bodies.every((b,i)=>b.agentId===ids[i]&&b.lastSequence===0),'initial body registry/cursor');
  const initial=inspectConsumptionBoundary(state,drinkingOwnerRegistry(w));
  check(initial.retainedWaterKg===0&&initial.sourceWaterKg===cfg.sources.reduce((n,s)=>n+s.massKg,0)&&initial.massByMaterialKg.water===initial.sourceWaterKg,'initial water bootstrap mismatch');
  for(const s of sources)check(s.availableKg===kg(state.inventory.samples,'deposit:'+s.id),'initial source projection mismatch');
  for(const b of state.consumption.bodies)if(b.config.capacityKg<cfg.doseKg)trackers.get(b.agentId)!.firstSaturationTick=0;
  let final=initial,maxEnergyErrorJ=0,maxStepEnergyErrorJ=0,peakSamples=initial.samples;
  const desired=goals(),selected={...goals(),none:0},requested=actions(),actual=actions(),rejections:Record<string,number>={};
  let voluntaryRest=0,mandatoryRest=0,harvested=0,delivered=0,lastDeliveryTick:null|number=null,
    commits=0,relief=0,rejectedDrinks=0,zeroReliefDrinks=0,afterReliefReconsiderations=0,
    nextTickAfterDrink=0,contestedRequests=0,contestedRejected=0;
  const firstAgentTrace:unknown[]=[];
  let pending=new Set<number>();
  for(let tick=1;tick<=ticks;tick++) {
    const before=state;
    const oldBodies=new Map(before.consumption.bodies.map(b=>[b.agentId,b]));
    const prior=new Map(w.agents.map(a=>[a.id,{x:a.x,y:a.y,cargo:a.cargo.wood+a.cargo.stone,energy:a.energy,resting:a.resting}]));
    const sourceBefore=new Map(sources.map(s=>[s.id,s.availableKg]));
    const eventCursor=w.history.snapshot().nextEventId;
    stepWorld(w);
    check(w.tick===tick&&equal(w.agents.map(a=>a.id).sort((a,b)=>a-b),ids),'tick/population changed');
    state=captureConsumption(inv,cons);
    const prevEnergy=final.sensibleEnergyJ;
    final=inspectConsumptionBoundary(state,drinkingOwnerRegistry(w));
    check(state.consumption.bodies.length===ids.length&&equal(before.consumption.sourceOwners,state.consumption.sourceOwners),'authority registry changed');
    check(equal(final.massByMaterialKg,initial.massByMaterialKg)&&final.totalMassKg===initial.totalMassKg,'mass conservation');
    const error=Math.abs(final.sensibleEnergyJ-initial.sensibleEnergyJ);
    maxEnergyErrorJ=Math.max(maxEnergyErrorJ,error);
    maxStepEnergyErrorJ=Math.max(maxStepEnergyErrorJ,Math.abs(final.sensibleEnergyJ-prevEnergy));
    check(error<=Math.abs(initial.sensibleEnergyJ)*1e-12,'sensible energy conservation');
    peakSamples=Math.max(peakSamples,final.samples);
    const current=new Map(state.inventory.samples.map(s=>[s.sampleId,s]));
    const old=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
    check(state.inventory.nextSampleId>=before.inventory.nextSampleId&&state.inventory.revision>=before.inventory.revision&&
      state.inventory.nextSampleId-before.inventory.nextSampleId===state.inventory.samples.length-before.inventory.samples.length,'split-only cursor/count mismatch');
    for(const s of before.inventory.samples) {
      const n=current.get(s.sampleId);
      check(n&&n.materialId===s.materialId&&n.phase===s.phase&&n.massKg<=s.massKg,'retired or mutated identity');
    }
    for(const s of state.inventory.samples)if(!old.has(s.sampleId))check(s.sampleId>=before.inventory.nextSampleId,'reused sample ID');
    check(w.history.snapshot().nextEventId-eventCursor<=w.history.capacity,'current tick events may have been evicted');
    const events=w.history.query({kind:'biology.drunk',fromTick:tick,toTick:tick});
    const receipts:DrinkingReceipt[]=[];
    const nextPending=new Set<number>();
    const perSourceRequests=new Map<number,{requests:number,rejected:number}>();
    for(const a of [...w.agents].sort((a,b)=>a.id-b.id)) {
      const t=trackers.get(a.id)!,p=prior.get(a.id)!,oldBody=oldBodies.get(a.id)!,now=cons.getBody(a.id);
      const o=a.lastOutcome!,m=a.motivation!,ob=a.observation!,d=a.decision!.action;
      check(o.tick===tick&&o.agentId===a.id&&ob.tick===tick&&ob.observer.id===a.id&&
        ob.observer.x===p.x&&ob.observer.y===p.y&&a.goalState?.lastTick===tick&&a.goalState.goal===m.selectedGoal,'stale/incorrect individual evidence');
      check(o.requested===d.kind&&(o.status==='failed')===(o.kind==='rejected')&&
        (o.kind===d.kind||o.kind==='rejected'||(o.kind==='rest'&&o.reason==='mandatory-rest')),'receipt/request mismatch');
      count(desired,m.desiredGoal);count(selected,m.selectedGoal??'none');count(requested,d.kind);count(actual,o.kind);
      if(m.desiredGoal==='obtain-water')t.desiredWaterTicks++;
      if(m.selectedGoal==='obtain-water')t.selectedWaterTicks++;
      const visible=ob.waterSources??[];
      const visibleTiles=new Set(ob.terrain.map(v=>v.x+':'+v.y));
      const expectedVisible=sources.filter(s=>visibleTiles.has(s.x+':'+s.y)).map(s=>s.id).sort((x,y)=>x-y);
      check(equal(visible.map(v=>v.id).sort((x,y)=>x-y),expectedVisible),'water observation membership mismatch');
      for(const v of visible){const s=sources.find(s=>s.id===v.id);check(s&&s.x===v.x&&s.y===v.y&&v.availableKg===sourceBefore.get(v.id),'water observation not pre-action stock');}
      if(visible.length)t.firstDiscoveryTick??=tick;
      if(visible.some(v=>v.availableKg>=cfg.doseKg))t.firstAvailableDiscoveryTick??=tick;
      const water=m.evaluations.find(e=>e.goal==='obtain-water')!;
      const free=oldBody.config.capacityKg-kg(before.inventory.samples,oldBody.reservoirOwnerId);
      if(free<cfg.doseKg) {
        t.blockedCapacityTicks++;
        check(water.feasibility==='blocked'&&d.kind!=='drink','full body requested drinking');
      }
      if(water.targetId!==null) {
        const v=visible.find(v=>v.id===water.targetId);
        const remembered=a.memory.snapshot().entries.find(e=>e.status!=='absent'&&e.value.kind==='water-source'&&e.value.id===water.targetId&&e.value.availableKg>=cfg.doseKg&&!visibleTiles.has(e.value.x+':'+e.value.y));
        check(v?v.availableKg>=cfg.doseKg:remembered&&water.opportunity==='remembered','water target lacks local dose-sized evidence');
      }
      if(pending.has(a.id)) {nextTickAfterDrink++;if(m.selectedGoal!=='obtain-water')afterReliefReconsiderations++;}
      if(t.firstDrinkTick!==null&&tick>t.firstDrinkTick&&m.selectedGoal!=='obtain-water')t.firstReconsiderationTick??=tick;
      const distance=Math.abs(a.x-p.x)+Math.abs(a.y-p.y),cargo=a.cargo.wood+a.cargo.stone,delta=cargo-p.cargo;
      if(o.kind==='move') {
        check(distance===1&&delta===0,'move state mismatch');
        if(m.selectedGoal==='obtain-water') {
          if(water.feasibility==='search-only'){t.waterSearchMoves++;t.searchMovesSinceDrink++;t.searchRun++;}
          else {t.knownWaterMoves++;t.searchRun=0;}
        }else t.searchRun=0;
      }else {
        t.searchRun=0;
        if(o.kind==='harvest'){check(distance===0&&delta===1,'harvest mismatch');harvested+=delta;}
        else if(o.kind==='deliver'){check(distance===0&&delta<0&&cargo===0,'delivery mismatch');delivered-=delta;lastDeliveryTick=tick;}
        else check(distance===0&&delta===0,'non-work action changed position/cargo');
      }
      t.maxSearchRun=Math.max(t.maxSearchRun,t.searchRun);
      t.maxSearchMovesWithoutDrink=Math.max(t.maxSearchMovesWithoutDrink,t.searchMovesSinceDrink);
      if(o.kind==='rest'){
        const mandatory=p.resting||p.energy<=12;
        check(o.reason===(mandatory?'mandatory-rest':'voluntary-rest')&&a.energy===Math.min(100,p.energy+5),'rest mismatch');
        if(mandatory)mandatoryRest++;else voluntaryRest++;
      }
      if(o.kind==='rejected')count(rejections,o.reason??'unspecified');
      let expected=oldBody.physiology, transferred=0;
      const related=events.filter(e=>e.actorId===a.id);
      if(d.kind==='drink') {
        t.drinkRequests++;
        const r=perSourceRequests.get(d.targetId)??{requests:0,rejected:0};
        r.requests++;
        if(o.kind==='rejected'){r.rejected++;t.rejectedDrinks++;rejectedDrinks++;}
        perSourceRequests.set(d.targetId,r);
        check(d.sequence===oldBody.lastSequence+1,'requested stale sequence');
      }
      if(o.kind==='drink') {
        const r=o.drinking;
        check(r&&d.kind==='drink'&&o.status==='succeeded'&&r.status==='succeeded'&&r.kind==='drink'&&r.version===1&&
          r.agentId===a.id&&r.sequence===d.sequence&&r.sequence===oldBody.lastSequence+1&&
          r.sourceOwnerId==='deposit:'+d.targetId&&r.reservoirOwnerId===oldBody.reservoirOwnerId&&
          r.materialId==='water'&&r.phase==='liquid'&&r.massKg===cfg.doseKg,'drink receipt attribution');
        const s=sources.find(s=>s.id===d.targetId);
        check(s&&p.x===s.x&&p.y===s.y,'drink outside source');
        const mapped=Math.min(1,r.massKg*oldBody.config.thirstReliefPerKg);
        expected={...expected,thirst:Math.max(0,expected.thirst-mapped)};
        check(r.mappedRelief===mapped&&r.thirstRelief===oldBody.physiology.thirst-expected.thirst&&equal(r.physiology,expected),'relief mismatch');
        transferred=r.massKg;
        check(now.lastSequence===r.sequence&&r.reservoirMassKgAfter===kg(state.inventory.samples,r.reservoirOwnerId),'sequence/body receipt mismatch');
        check(r.inventoryRevision>before.inventory.revision&&r.inventoryRevision<=state.inventory.revision&&
          r.inventoryRevision>(receipts.at(-1)?.inventoryRevision??before.inventory.revision),'commit revision order');
        const e=related[0];
        check(related.length===1&&e?.targetId===d.targetId&&e.details?.sequence===r.sequence&&e.details.massKg===r.massKg&&
          e.details.inventoryRevision===r.inventoryRevision&&e.details.sourceOwnerId===r.sourceOwnerId&&e.details.reservoirOwnerId===r.reservoirOwnerId&&
          e.details.materialId===r.materialId&&e.details.phase===r.phase&&e.details.mappedRelief===r.mappedRelief&&
          e.details.thirstRelief===r.thirstRelief&&e.details.thirstAfterRelief===r.physiology.thirst&&
          e.details.reservoirMassKgAfter===r.reservoirMassKgAfter&&equal(e.details.movements,r.movements),'event/receipt mismatch');
        receipts.push(r);commits++;t.drinks++;t.relief+=r.thirstRelief;relief+=r.thirstRelief;
        if(r.thirstRelief===0)zeroReliefDrinks++;
        t.firstDrinkTick??=tick;t.searchMovesSinceDrink=0;
        if(r.thirstRelief>0)nextPending.add(a.id);
      }else check(!o.drinking&&related.length===0&&now.lastSequence===oldBody.lastSequence,'non-drink advanced sequence/receipt');
      check(equal(now.config,oldBody.config)&&now.reservoirOwnerId===oldBody.reservoirOwnerId,'body config changed');
      const bodyKg=kg(state.inventory.samples,now.reservoirOwnerId);
      check(bodyKg-kg(before.inventory.samples,oldBody.reservoirOwnerId)===transferred&&bodyKg===cons.reservoirMassKg(a.id),'body mass delta');
      if(now.config.capacityKg-bodyKg<cfg.doseKg)t.firstSaturationTick??=tick;
      const activity:ActivityOutcome=o.kind==='move'||o.kind==='harvest'||o.kind==='deliver'?
        {kind:'exertion',status:'succeeded',intensity:biology.exertion[o.kind]}:
        o.kind==='rest'?{kind:'rest',status:'succeeded'}:{kind:'idle',status:o.status};
      check(equal(now.physiology,advanceBiology(expected,w.tickDurationSeconds,activity,biology.config))&&a.biology===now.physiology,'physiology advancement mismatch');
      if(now.physiology.condition===0){t.zeroConditionTicks++;t.firstZeroConditionTick??=tick;}
      t.fullRun=cargo===3?t.fullRun+1:0;
      if(cargo===3)t.fullCargoTicks++;
      t.maxFullRun=Math.max(t.maxFullRun,t.fullRun);
      if(a.id===ids[0]&&firstAgentTrace.length<16&&(t.firstReconsiderationTick===null||t.firstReconsiderationTick===tick))
        firstAgentTrace.push({tick,visible:visible.map(v=>v.id),from:{x:p.x,y:p.y},to:{x:a.x,y:a.y},desired:m.desiredGoal,selected:m.selectedGoal,outcome:o.kind,
          thirstBefore:oldBody.physiology.thirst,thirstAfterRelief:o.drinking?.physiology.thirst??null,relief:o.drinking?.thirstRelief??0,thirstAfter:now.physiology.thirst,bodyKg,sequence:now.lastSequence});
    }
    pending=nextPending;
    check(events.length===receipts.length&&equal(events.map(e=>e.actorId),receipts.map(r=>r.agentId)),'event count/order');
    verifyWaterMovements(before.inventory.samples,state.inventory.samples,receipts,before.inventory.nextSampleId,state.inventory.nextSampleId);
    for(const [i,s] of sources.entries()) {
      const owner='deposit:'+s.id,now=kg(state.inventory.samples,owner);
      check(now===s.availableKg&&sourceBefore.get(s.id)!-now===receipts.filter(r=>r.sourceOwnerId===owner).reduce((n,r)=>n+r.massKg,0),'source depletion mismatch');
      if(now===0)sourceStats[i]!.firstExhaustedTick??=tick;
      if(now<cfg.doseKg)sourceStats[i]!.firstBelowDoseTick??=tick;
      const r=perSourceRequests.get(s.id);
      if(r&&r.requests>1&&r.requests*cfg.doseKg>sourceBefore.get(s.id)!){contestedRequests+=r.requests;contestedRejected+=r.rejected;}
    }
    check(final.sourceWaterKg+final.retainedWaterKg===initial.sourceWaterKg+initial.retainedWaterKg,'unaccounted water');
  }
  const agents=ids.map(id=>{
    const t=trackers.get(id)!,a=w.agents.find(a=>a.id===id)!,b=cons.getBody(id);
    return {...t,finalSequence:b.lastSequence,finalBodyKg:cons.reservoirMassKg(id),finalBiology:b.physiology,finalCargo:{...a.cargo}};
  });
  check(agents.reduce((n,a)=>n+a.finalSequence,0)===commits,'aggregate sequence/commit mismatch');
  const total=(fn:(a:typeof agents[number])=>number)=>agents.reduce((n,a)=>n+fn(a),0);
  return {report:{config:{seed:w.seed,ticks,agentCount:ids.length,tickDurationSeconds:w.tickDurationSeconds,perceptionRange:w.perceptionRange,memoryCapacity:w.memoryCapacity,
    eventCapacity:w.history.capacity,thermal:w.thermal?.config??false,drinking:cfg,biology,motivations:w.motivationConfig,physicalConfig:w.physicalConfig,initialPositions},
    initial,final,maxEnergyErrorJ,maxStepEnergyErrorJ,peakSamples,desired,selected,requested,actual,rejections,voluntaryRest,mandatoryRest,
    harvested,delivered,lastDeliveryTick,commits,rejectedDrinks,relief,zeroReliefDrinks,nextTickAfterDrink,afterReliefReconsiderations,contestedRequests,contestedRejected,
    discoveredAgents:agents.filter(a=>a.firstDiscoveryTick!==null).length,drinkingAgents:agents.filter(a=>a.drinks>0).length,
    saturatedAgents:agents.filter(a=>cfg.bodyCapacityKg-a.finalBodyKg<cfg.doseKg).length,
    waterSearchMoves:total(a=>a.waterSearchMoves),knownWaterMoves:total(a=>a.knownWaterMoves),
    maxSearchMovesWithoutDrink:Math.max(...agents.map(a=>a.maxSearchMovesWithoutDrink)),maxSearchRun:Math.max(...agents.map(a=>a.maxSearchRun)),
    fullCargoTicks:total(a=>a.fullCargoTicks),maxFullRun:Math.max(...agents.map(a=>a.maxFullRun)),capacityBlockedTicks:total(a=>a.blockedCapacityTicks),
    finalZeroCondition:agents.filter(a=>a.finalBiology.condition===0).length,finalMeanCondition:total(a=>a.finalBiology.condition)/ids.length,
    sources:sourceStats.map((s,i)=>({...s,finalKg:sources[i]!.availableKg})),agents,firstAgentTrace},finalSnapshot:snapshot(w)};
}
export function runDrinkingAudit(input:DrinkingAuditConfig) {
  if(input.wasteMaintenance!==undefined&&input.wasteMaintenance!==false)throw new RangeError('Drinking audit excludes waste maintenance');
  if((input.adaptive!==undefined&&input.adaptive!==false)||(input.waterTurnover!==undefined&&input.waterTurnover!==false))
    throw new RangeError('Retained-water audit excludes adaptive and turnover modes');
  const {seed,ticks,...options}=input;
  if(!Number.isSafeInteger(seed))throw new RangeError('Invalid seed');
  return auditDrinkingWorld(createWorld(seed,{...options,agentMode:'motivated',resourceMode:'physical',biology:options.biology??true,eventCapacity:options.eventCapacity??256}),ticks);
}
