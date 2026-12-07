/** World scheduling adapter; turnover and adaptive policy retain their own rules. */
import type { Agent, World } from './model.js';
import { wasteWaterOwnerId } from './biology/consumption/index.js';
import type { WaterTurnoverReceipt } from './biology/consumption/index.js';
import { createAdaptiveState, decideAdaptiveAgent, resolveAdaptiveFeedback, restoreAdaptiveState } from './agents/motivations/adaptive.js';
import type { AdaptiveDecision, AdaptiveFeedback } from './agents/motivations/adaptive.js';
import type { MotivationInput } from './agents/motivations/index.js';
import { selectSurvey } from './world-discovery.js';
import type { ResolvedAction } from './world-biology.js';

export interface WorldTurnoverOptions { readonly lossMilligramsPerHour: number }
export interface WorldTurnoverConfig extends WorldTurnoverOptions { readonly tickDurationMs: number }
export interface EnhancedTick {
  completedTick: number;
  phase: 'ready' | 'planning' | 'action' | 'turnover' | 'provisioning' | 'biology' | 'feedback' | 'environment' | 'maintenance' | 'failed';
  agentId: number | null;
  failure?: Readonly<{ tick: number; phase: string; agentId: number | null }>;
}
export type AdaptiveArbitration = Omit<AdaptiveDecision,'nextState'|'base'> & {
  readonly base: Omit<AdaptiveDecision['base'],'nextState'>;
};

export function createWorldTurnover(options: WorldTurnoverOptions, seconds: number): WorldTurnoverConfig {
  const ms = seconds * 1000;
  if (!options || !Number.isSafeInteger(options.lossMilligramsPerHour) || options.lossMilligramsPerHour < 0 ||
      !Number.isSafeInteger(ms) || ms <= 0 || ms / 1000 !== seconds)
    throw new RangeError('Turnover requires safe integer mg/hour and exact positive integer milliseconds');
  return Object.freeze({ lossMilligramsPerHour: options.lossMilligramsPerHour, tickDurationMs: ms });
}

/** One explicitly associated waste compartment per stable agent ID. It is
 * not a spatial source, nor a transport action to a remote container. */
export function turnoverRegistration(world: World) {
  if (!world.waterTurnover) return undefined;
  const individuals = world.agents.map(a => ({ agentId:a.id, wasteOwnerId:wasteWaterOwnerId(a.id),
    lossMilligramsPerHour:world.waterTurnover!.lossMilligramsPerHour }));
  return { wasteOwners:individuals.map(a=>a.wasteOwnerId), individuals };
}

export function initializeAdaptive(agent: Agent): void {
  agent.adaptiveState = createAdaptiveState(agent.id);
  Object.defineProperty(agent,'goalState',{get:()=>agent.adaptiveState!.commitment,enumerable:true,configurable:false});
}
export function planAdaptive(world: World, agent: Agent, input: MotivationInput): void {
  if (!agent.adaptiveState || !world.motivationConfig) throw new Error('Missing adaptive state');
  const result=decideAdaptiveAgent(input,agent.adaptiveState,world.motivationConfig);
  const pending=result.nextState.pending;
  // A selected unknown search has no resource target or drink sequence.
  // Survey substitutes a move for a move, so every pending feedback field
  // remains identical; the adaptive authority does not encode coordinates.
  const survey=world.discovery && pending?.kind==='move' && pending.search &&
    pending.targetId===null && pending.sequence===null && pending.goal===result.selectedGoal
    ? selectSurvey(agent,input,result.selectedGoal,result.base.evaluations,result.decision) : null;
  agent.adaptiveState=result.nextState;
  agent.decision=survey ?? result.decision;
  const {nextState: _state, base, ...actual}=result;
  const {nextState: _baseState,...baseEvidence}=base;
  // Keep explanations, not a second writable commitment.
  agent.adaptiveArbitration=Object.freeze({...actual,decision:agent.decision,base:Object.freeze(baseEvidence)});
}

export function actualAdaptiveFeedback(agent: Agent, outcome: ResolvedAction): AdaptiveFeedback {
  const action=agent.decision?.action;
  if (!action) throw new Error('Missing adaptive request');
  const drink=outcome.drinking,feed=outcome.feeding;
  if((outcome.kind==='feed')!==!!feed||(feed&&(action.kind!=='feed'||feed.agentId!==agent.id||
    feed.sourceOwnerId!=='deposit:'+action.targetId||feed.foodProfileId!==action.foodProfileId||feed.sequence!==action.sequence)))
    throw new Error('Invalid committed feed evidence');
  if ((outcome.kind==='drink') !== !!drink ||
      (drink && (action.kind!=='drink'||drink.agentId!==agent.id||drink.sourceOwnerId!=='deposit:'+action.targetId)))
    throw new Error('Invalid committed drink evidence');
  const feedback: AdaptiveFeedback=Object.freeze({agentId:agent.id,tick:outcome.tick,requested:outcome.requested,
    actual:outcome.kind,status:outcome.status,...(drink && action.kind==='drink'?
      {drink:Object.freeze({targetId:action.targetId,sequence:drink.sequence,relief:drink.thirstRelief})}:{}),
    ...(feed&&action.kind==='feed'?{feed:Object.freeze({targetId:action.targetId,sequence:feed.sequence,relief:feed.hungerRelief})}:{})});
  return feedback;
}
export function finishAdaptive(agent:Agent,outcome:ResolvedAction):void {
  const state=agent.adaptiveState;
  if(!state)throw new Error('Missing adaptive state');
  const feedback=actualAdaptiveFeedback(agent,outcome);
  agent.adaptiveState=restoreAdaptiveState(resolveAdaptiveFeedback(state,feedback));
  agent.adaptiveFeedback=feedback;
}

export function turnoverTick(world: World, agent: Agent): WaterTurnoverReceipt {
  const cfg=world.waterTurnover!, cons=world.consumption!, inv=world.physicalInventory!;
  const receipt=cons.advanceWaterTurnover({agentId:agent.id,startMs:(world.tick-1)*cfg.tickDurationMs,
    endMs:world.tick*cfg.tickDurationMs,expectedInventoryRevision:inv.revision});
  if(receipt.massKg>0) world.history.append({tick:world.tick,kind:'biology.water_lost',actorId:agent.id,
    details:{...receipt,movements:receipt.movements.map(m=>({...m}))}});
  return receipt;
}

/** Validate before mutation. A failed interval is not replayable at World level. */
export function preflightEnhancedTick(world: World): void {
  const p=world.enhancedTick!;
  if(p.phase!=='ready'||p.completedTick!==world.tick) throw new Error('Enhanced World is not at a completed tick boundary');
  if(!Number.isSafeInteger(world.tick+1)) throw new RangeError('World tick exhausted');
  if(world.waterTurnover){
    const ms=world.waterTurnover.tickDurationMs;
    if(!Number.isSafeInteger((world.tick+1)*ms)) throw new RangeError('Turnover time exhausted');
    const registered=world.consumption!.snapshot().bodies;
    if(registered.length!==world.agents.length||new Set(world.agents.map(a=>a.id)).size!==registered.length)
      throw new Error('Turnover population changed');
    for(const a of world.agents)
      if(world.consumption!.getWaterTurnover(a.id).throughMs!==world.tick*ms)
        throw new Error('Turnover cursor does not match completed World time');
  }
  if(world.feeding){
    const registered=world.consumption!.snapshot().nutrition!.individuals;
    if(registered.length!==world.agents.length||new Set(world.agents.map(a=>a.id)).size!==registered.length)
      throw new Error('Nutrition population changed');
    for(const a of world.agents) world.consumption!.getNutrition(a.id);
  }
  if(world.discovery) {
    const ids=new Set<number>();
    for(const a of world.agents) {
      const d=a.discoveryState;
      if(ids.has(a.id)||!d||d.observerId!==a.id||d.width!==world.width||d.height!==world.height||
        d.tick!==(world.tick===0?null:world.tick)) throw new Error('Discovery state does not match completed World time');
      ids.add(a.id);
    }
  }
  if(world.searchRecovery)for(const a of world.agents){
    const r=a.recoveryState;
    if(!r||r.pending||r.adaptive.observerId!==a.id||r.adaptive!==a.adaptiveState||r.adaptive.commitment!==a.goalState)
      throw new Error('Recovery state does not match completed World time');
  }
  if(world.adaptive) for(const a of world.agents)
    if(!a.adaptiveState||a.adaptiveState.pending||a.adaptiveState.lastTick!==world.tick)
      throw new Error('Adaptive state does not match completed World time');
}
